import { api } from "@/api/client";
import { fetchAllPages } from "@/api/pages";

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
};

/** Champs de la fiche vides : pour construire un élève à partir de quelques champs (élèves fictifs) */
export const ELEVE_VIDE: Omit<Eleve, "public_key" | "nom" | "prenoms"> = {
  matricule: "",
  classe_name: "",
  niveau_name: "",
  gender: "",
  etab_name: "",
  etab_key: "",
  national_mat: "",
  birth_day: "",
  birth_of: "",
  nationality: "",
  numero_extrait: "",
  residence: "",
  city: "",
  phone: "",
  groupe_sang: "",
  observat_medic: "",
  ancien_ecole: "",
  photo: "",
  active: true,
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
};

const txt = (v: Text) => (v === null || v === undefined ? "" : String(v).trim());

function toEleve(e: RawEleve): Eleve {
  // « KOUASSI Aya » : on sépare nom et prénoms si seul le nom complet est donné
  const [first, ...rest] = (e.full_name ?? "").trim().split(/\s+/);
  const etab = typeof e.etablissement === "object" && e.etablissement ? e.etablissement : null;
  return {
    public_key: e.public_key ?? e.pubkey ?? String(e.id ?? ""),
    nom: txt(e.name ?? e.nom ?? first),
    prenoms: txt(e.firstname ?? e.prenoms ?? rest.join(" ")),
    matricule: txt(e.numero_matricule ?? e.matricule ?? e.matricule_national),
    classe_name: txt(e.classe_name),
    niveau_name: txt(e.niveau_name),
    gender: txt(e.gender ?? e.sexe).toUpperCase().slice(0, 1),
    etab_name: e.etab_name || (typeof e.etablissement === "string" ? e.etablissement : (etab?.name ?? "")),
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
  };
}

// Dernière liste chargée : la fiche d'un élève s'ouvre sans tout recharger
let last: Eleve[] = [];

/** Tous les élèves, page après page : la recherche se fait dans l'application */
export async function getAllEleves() {
  const raw = await fetchAllPages<RawEleve>("/eleves", (e) => toEleve(e).public_key);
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

/** « KOUASSI Aya Marie · 07055027R · 5e A » */
export const eleveLabel = (e: Eleve) =>
  [`${e.nom} ${e.prenoms}`.trim(), e.matricule, e.classe_name]
    .filter(Boolean)
    .join(" · ");

/** « M » → « Masculin » */
export const genderLabel = (g: string) => (g === "M" ? "Masculin" : g === "F" ? "Féminin" : "—");
