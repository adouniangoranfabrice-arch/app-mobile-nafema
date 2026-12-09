import { api, okMessage } from "@/api/client";
import { fetchAllPages } from "@/api/pages";

/** Un tuteur / parent de l'élève (fiche élève) */
export type Tuteur = {
  public_key: string;
  name: string;
  /** PERE | MERE | TUTEUR… */
  lien: string;
  phone: string;
  profession: string;
  payeur: boolean;
  contact_urgent: boolean;
};

/** Un élève tel que l'application l'utilise */
export type Eleve = {
  public_key: string;
  nom: string;
  prenoms: string;
  /** Matricule de l'école (numero_matricule) : « MAT-6B0CC98D6AF5B » */
  matricule: string;
  classe_name: string;
  niveau_name: string;
  /** « M », « F » ou "" si l'API ne le donne pas */
  gender: string;
  /** Établissement de l'élève, "" si la réponse ne le donne pas */
  etab_name: string;
  etab_key: string;
  /** Champs de la fiche ("" si absents) */
  national_mat: string;
  birth_day: string;
  birth_of: string;
  nationality: string;
  numero_extrait: string;
  residence: string;
  city: string;
  phone: string;
  groupe_sang: string;
  observat_medic: string;
  ancien_ecole: string;
  photo: string;
  active: boolean;
  /* Inscription de l'élève (GET /eleves renvoie une ligne par inscription) ; "" si absente */
  inscription_key: string;
  annee_name: string;
  annee_key: string;
  /** nouvelle | reinscription */
  type: string;
  /** en_attente_paiement, inscrit… */
  statut: string;
  /** AAAA-MM-JJ */
  inscrit_le: string;
  redoublant: boolean;
  /** Fiche détaillée (GET /eleves/{eleve}) ; vide dans la liste */
  tuteurs: Tuteur[];
};

type Text = string | number | null | undefined;

/** Format de GET /eleves (et quelques variantes) */
type RawEleve = {
  id?: number;
  public_key?: string;
  pubkey?: string;
  name?: string;
  nom?: string;
  firstname?: string;
  prenoms?: string;
  full_name?: string;
  numero_matricule?: string | null;
  matricule?: string | null;
  matricule_national?: string | null;
  national_mat?: Text;
  classe_name?: string | null;
  niveau_name?: string | null;
  gender?: string | null;
  sexe?: string | null;
  birth_day?: string | null;
  birth_of?: string | null;
  nationality?: string | null;
  numero_extrait?: Text;
  residence?: string | null;
  city?: string | null;
  phone?: Text;
  groupe_sang?: string | null;
  observat_medic?: string | null;
  ancien_ecole?: string | null;
  photo?: string | null;
  is_active?: boolean | number | string | null;
  etab_name?: string;
  etablissement?: { public_key?: string; name?: string } | string | null;
  etablissement_public_key?: string;
  /* Format actuel : une ligne par inscription */
  eleve_public_key?: string | null;
  eleve_matricule?: string | null;
  eleve_nom?: string | null;
  eleve_prenoms?: string | null;
  annee_public_key?: string | null;
  annee_libelle?: string | null;
  classe_public_key?: string | null;
  inscrit_le?: string | null;
  type_inscrip?: string | null;
  status?: string | null;
  redouble?: boolean | number | string | null;
  etablissement_name?: string | null;
  tuteurs?: unknown[] | null;
};

const txt = (v: Text) => (v === null || v === undefined ? "" : String(v).trim());
const yes = (v: unknown) => v === true || v === 1 || v === "1" || v === "true";

/** Un tuteur, quel que soit le nom des champs (à plat, ou dans un objet tuteur / pivot) */
function toTuteur(t: unknown): Tuteur | null {
  if (!t || typeof t !== "object") return null;
  const r = t as Record<string, unknown>;
  const inner = (r.tuteur && typeof r.tuteur === "object" ? r.tuteur : {}) as Record<string, unknown>;
  const pivot = (r.pivot && typeof r.pivot === "object" ? r.pivot : {}) as Record<string, unknown>;
  const get = (...keys: string[]) => {
    for (const k of keys) for (const o of [r, inner, pivot]) if (o[k] !== undefined && o[k] !== null) return o[k];
    return undefined;
  };
  const name = [txt(get("name", "nom", "tuteur_nom") as Text), txt(get("firstname", "prenoms", "tuteur_prenoms") as Text)]
    .filter(Boolean)
    .join(" ");
  return {
    public_key: txt(get("public_key", "tuteur_public_key", "pubkey") as Text),
    name: name || txt(get("full_name", "nom_complet") as Text),
    lien: txt(get("type_parent", "lien", "lien_parente", "relation") as Text).toUpperCase(),
    phone: txt(get("phone", "telephone", "phone1", "contact") as Text),
    profession: txt(get("profession", "tuteur_profession") as Text),
    payeur: yes(get("payeur", "resp_financier", "responsable_financier")),
    contact_urgent: yes(get("contact_urgent", "contact_urgence")),
  };
}

function toEleve(e: RawEleve): Eleve {
  // « KOUASSI Aya » : on sépare nom et prénoms si seul le nom complet est donné
  const [first, ...rest] = (e.full_name ?? "").trim().split(/\s+/);
  const etab = typeof e.etablissement === "object" && e.etablissement ? e.etablissement : null;
  // Ligne d'inscription : la clé de l'élève est eleve_public_key, public_key est celle de l'inscription
  const row = !!e.eleve_public_key;
  return {
    public_key: (row ? e.eleve_public_key : null) ?? e.public_key ?? e.pubkey ?? String(e.id ?? ""),
    nom: txt(e.eleve_nom ?? e.name ?? e.nom ?? first),
    prenoms: txt(e.eleve_prenoms ?? e.firstname ?? e.prenoms ?? rest.join(" ")),
    matricule: txt(e.eleve_matricule ?? e.numero_matricule ?? e.matricule ?? e.matricule_national),
    classe_name: txt(e.classe_name),
    niveau_name: txt(e.niveau_name),
    gender: txt(e.gender ?? e.sexe).toUpperCase().slice(0, 1),
    etab_name:
      e.etab_name || e.etablissement_name || (typeof e.etablissement === "string" ? e.etablissement : (etab?.name ?? "")),
    etab_key: e.etablissement_public_key ?? etab?.public_key ?? "",
    national_mat: txt(e.national_mat ?? e.matricule_national),
    birth_day: txt(e.birth_day),
    birth_of: txt(e.birth_of),
    nationality: txt(e.nationality),
    numero_extrait: txt(e.numero_extrait),
    residence: txt(e.residence),
    city: txt(e.city),
    phone: txt(e.phone),
    groupe_sang: txt(e.groupe_sang),
    observat_medic: txt(e.observat_medic),
    ancien_ecole: txt(e.ancien_ecole),
    photo: txt(e.photo),
    // Absent : actif par défaut
    active: e.is_active === undefined || e.is_active === null ? true : [true, 1, "1", "true"].includes(e.is_active),
    inscription_key: row ? txt(e.public_key) : "",
    annee_name: txt(e.annee_libelle),
    annee_key: txt(e.annee_public_key),
    type: txt(e.type_inscrip),
    statut: txt(e.status),
    inscrit_le: txt(e.inscrit_le),
    redoublant: [true, 1, "1", "true"].includes(e.redouble ?? 0),
    tuteurs: (Array.isArray(e.tuteurs) ? e.tuteurs : []).map(toTuteur).filter((t): t is Tuteur => !!t && !!t.name),
  };
}

// Dernière liste chargée : la fiche d'un élève s'ouvre sans tout recharger
let last: Eleve[] = [];

/** Tous les élèves, page après page : la recherche se fait dans l'application */
export async function getAllEleves() {
  // Une ligne par inscription : la clé de l'inscription évite de fusionner deux années du même élève
  const raw = await fetchAllPages<RawEleve>("/eleves", (e) => {
    const x = toEleve(e);
    return x.inscription_key || x.public_key;
  });
  if (__DEV__ && raw[0]) console.log("Élève reçu (exemple) :", raw[0]); // pour caler les champs
  last = raw.map(toEleve);
  return last;
}

/** Un élève : GET /eleves/{eleve}, sinon la dernière liste chargée, sinon la liste complète */
export async function getEleve(publicKey: string): Promise<Eleve> {
  try {
    const { data } = await api.get<{ data?: RawEleve } & RawEleve>(`/eleves/${encodeURIComponent(publicKey)}`);
    const raw = (data?.data ?? data) as RawEleve;
    if (raw && (raw.name || raw.nom || raw.firstname || raw.full_name)) {
      return toEleve({ ...raw, public_key: raw.public_key ?? publicKey });
    }
  } catch {
    // Route de détail absente ou refusée : on se rabat sur la liste
  }
  const known = last.find((e) => e.public_key === publicKey) ?? (await getAllEleves()).find((e) => e.public_key === publicKey);
  if (!known) throw new Error("Élève introuvable");
  return known;
}

/** Corps de PUT /eleves/{eleve} (mêmes noms que la fiche) */
export type EleveUpdate = {
  name: string;
  firstname: string;
  gender: string; // M | F
  birth_day: string; // AAAA-MM-JJ
  birth_of: string;
  nationality: string;
  national_mat: string;
  numero_extrait: string;
  phone: string;
  residence: string;
  city: string;
  groupe_sang: string;
  ancien_ecole: string;
  observat_medic: string;
};

/** Modifier un élève : PUT /eleves/{eleve} (champs vides envoyés à null) */
export async function updateEleve(publicKey: string, input: EleveUpdate) {
  const body = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, v === "" ? null : v]));
  const { data } = await api.put<{ success?: boolean; message?: string }>(
    `/eleves/${encodeURIComponent(publicKey)}`,
    body,
  );
  // La liste en mémoire n'est plus à jour : elle sera relue
  last = [];
  return okMessage(data, "Élève modifié avec succès.");
}

/** Les inscriptions d'un élève (lignes de GET /eleves), la plus récente d'abord */
export async function inscriptionsOf(publicKey: string) {
  const rows = (last.length ? last : await getAllEleves()).filter((e) => e.public_key === publicKey && e.inscription_key);
  return rows.sort((a, b) => b.annee_name.localeCompare(a.annee_name) || b.inscrit_le.localeCompare(a.inscrit_le));
}

/** « KOUASSI Aya Marie · 07055027R · 5e A » */
export const eleveLabel = (e: Eleve) =>
  [`${e.nom} ${e.prenoms}`.trim(), e.matricule, e.classe_name]
    .filter(Boolean)
    .join(" · ");

/** « M » → « Masculin » */
export const genderLabel = (g: string) => (g === "M" ? "Masculin" : g === "F" ? "Féminin" : "—");
