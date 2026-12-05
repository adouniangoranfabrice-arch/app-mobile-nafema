import { api, okMessage } from "@/api/client";
import { fetchAllPages } from "@/api/pages";
import { Platform } from "react-native";
import { normalize } from "@/utils/text";

/**
 * Corps de POST /inscriptions, identique au formulaire du site.
 * eleve, niveau_precedant, niveau_actuel et serie sont des public_key ; birth_day est au format « 2015-03-12 ».
 * Un champ non rempli part vide ("") : le serveur le traite comme absent.
 */
export type InscriptionInput = {
  type_ins: string; // nouvelle | reinscription
  eleve: string; // public_key de l'élève déjà inscrit (réinscription)
  // Identité
  name: string;
  firstname: string;
  birth_day: string;
  birth_of: string;
  gender: string; // M | F
  nationality: string;
  national_mat: string;
  numero_extrait: string;
  photo: string | null;
  residence: string; // Résidence (ville / commune)
  city: string; // Quartier
  phone: string;
  groupe_sang: string;
  observat_medic: string;
  ancien_ecole: string;
  // Parent ou tuteur
  nom_parent: string;
  prenoms_parent: string;
  phone_parent: string;
  lien_parent: string;
  job_parent: string;
  // Scolarité
  niveau_precedant: string;
  niveau_actuel: string;
  serie: string;
  affectation: string; // affecte | non_affecte
  regime_eleve: string; // boursier | non_boursier
  type_paiement: string; // total | tranche
  lang_v1: string;
  lang_v2: string;
  redoublant: boolean;
  decision_finale: string;
  sortie_le: string;
  motif_sort: string;
  frais_optionnels: string[]; // public_key des frais facultatifs choisis
};

/** Valeurs proposées dans le formulaire (valeurs exactes du site) */
export const TYPES_INSCRIPTION = [
  { value: "nouvelle", label: "Nouvelle" },
  { value: "reinscription", label: "Réinscription" },
];
export const AFFECTATIONS = [
  { value: "affecte", label: "Affecté" },
  { value: "non_affecte", label: "Non affecté" },
];
export const REGIMES = [
  { value: "non_boursier", label: "Non boursier" },
  { value: "boursier", label: "Boursier" },
];
export const TYPES_PAIEMENT = [
  { value: "total", label: "Total" },
  { value: "tranche", label: "Par tranches" },
];
export const LIENS_PARENT = [
  { value: "PERE", label: "Père" },
  { value: "MERE", label: "Mère" },
  { value: "ONCLE", label: "Oncle" },
  { value: "TANTE", label: "Tante" },
  { value: "GRAND-PERE", label: "Grand-père" },
  { value: "GRANDE-MERE", label: "Grande-mère" },
  { value: "FRERE", label: "Frère" },
  { value: "Soeur", label: "Soeur" },
  { value: "TUTEUR/TUTRICE", label: "Tuteur/Tutrice" },
];

/** Nationalités proposées (la liste reste ouverte : « Autre ») */
export const NATIONALITES = [
  "Ivoirienne",
  "Burkinabè",
  "Malienne",
  "Guinéenne",
  "Sénégalaise",
  "Ghanéenne",
  "Nigériane",
  "Nigérienne",
  "Béninoise",
  "Togolaise",
  "Libérienne",
  "Camerounaise",
  "Mauritanienne",
  "Libanaise",
  "Française",
  "Autre",
];

export const GROUPES_SANGUINS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

/** Photo de l'élève choisie sur le téléphone (facultative) */
export type PhotoFile = { uri: string; name: string; type: string };

/** Corps multipart : booléens en 1/0, liste en champ[] , photo en fichier */
async function toFormData(inscription: InscriptionInput, photo: PhotoFile) {
  const form = new FormData();
  for (const [key, value] of Object.entries(inscription)) {
    if (key === "photo" || value === null || value === undefined) continue;
    if (Array.isArray(value)) value.forEach((v) => form.append(`${key}[]`, String(v)));
    else if (typeof value === "boolean") form.append(key, value ? "1" : "0");
    else form.append(key, String(value));
  }
  if (Platform.OS === "web") {
    // Sur le web, l'image choisie est une URL locale : on envoie son contenu
    const blob = await (await fetch(photo.uri)).blob();
    form.append("photo", blob, photo.name);
  } else {
    // Sur Android / iOS, React Native lit le fichier à partir de son uri
    form.append("photo", photo as unknown as Blob);
  }
  return form;
}

/** Inscrit un élève et renvoie le message de confirmation */
export async function createInscription(inscription: InscriptionInput, photo?: PhotoFile | null) {
  if (__DEV__)
    console.log("Inscription : envoi", JSON.stringify(inscription), photo ? `+ photo ${photo.name}` : "sans photo");
  try {
    // Avec une photo, le corps part en multipart (comme le formulaire du site) ; sinon en JSON
    const body = photo ? await toFormData(inscription, photo) : inscription;
    const { data } = await api.post("/inscriptions", body, {
      ...(photo ? { headers: { "Content-Type": "multipart/form-data" }, timeout: 60000 } : {}),
    });
    if (__DEV__) console.log("Inscription : réponse", JSON.stringify(data));
    return okMessage(data, "Inscription enregistrée avec succès.");
  } catch (error) {
    if (__DEV__) {
      const e = error as { response?: { status?: number; data?: unknown } };
      console.log(
        "Inscription : échec",
        e.response?.status,
        JSON.stringify(e.response?.data ?? String(error)),
      );
    }
    throw error;
  }
}

/* ---------- Lecture : liste (GET /inscriptions) et détail (GET /inscriptions/{inscription}) ---------- */

/** Une inscription telle que l'application l'affiche */
export type Inscription = {
  public_key: string;
  eleve_name: string; // « KOUASSI Aya Marie »
  matricule: string;
  classe_name: string;
  niveau_name: string;
  annee_name: string;
  type: string; // NOUVELLE | REINSCRIPTION
  statut: string;
  date: string; // date d'inscription brute de l'API ("" tant que l'élève est préinscrit)
  cree_le: string; // date de création, pour trier
  eleve_key: string; // public_key de l'élève
  est_redoublant: boolean;
  affectation: string;
  regime: string;
  decision_fin_annee: string;
  modifie_le: string;
};

/** Un lien vers une autre table : objet imbriqué { name } ou simple texte */
type Ref =
  | {
      public_key?: string;
      name?: string;
      libelle?: string;
      firstname?: string;
      prenoms?: string;
      matricule?: string;
    }
  | string
  | null;

type RawInscription = {
  id?: number;
  public_key?: string;
  pubkey?: string;
  eleve?: Ref;
  eleve_name?: string;
  eleve_firstname?: string;
  eleve_fullname?: string;
  eleve_matricule?: string;
  eleve_nom?: string | null;
  eleve_prenoms?: string | null;
  eleve_public_key?: string | null;
  annee_libelle?: string | null;
  annee_public_key?: string | null;
  classe_public_key?: string | null;
  type_inscrip?: string | null;
  inscrit_le?: string | null;
  redouble?: boolean | number | string | null;
  affecte?: string | null;
  eleve_regim?: string | null;
  decision_annuelle?: string | null;
  niveau_actuel_libelle?: string | null;
  sortie_le?: string | null;
  name?: string;
  firstname?: string;
  matricule?: string;
  classe?: Ref;
  classe_name?: string;
  niveau?: Ref;
  niveau_name?: string;
  niveau_actuel_name?: string;
  annee?: Ref;
  annee_name?: string;
  type?: string;
  type_inscription?: string;
  type_ins?: string;
  statut?: string;
  status?: string;
  date?: string;
  date_inscription?: string;
  cree_le?: string;
  created_at?: string;
  modifie_le?: string;
  modifiee_le?: string;
  updated_at?: string;
  est_redoublant?: boolean | number | string | null;
  affectation?: string;
  regime?: string;
  regime_eleve?: string;
  redoublant?: boolean | number | string | null;
  decision_fin_annee?: string;
  decision_finale?: string;
};

const refName = (r: Ref | undefined) =>
  !r ? "" : typeof r === "string" ? r : (r.name ?? r.libelle ?? "");
const yes = (v: unknown) => v === true || v === 1 || v === "1" || v === "true";

function toInscription(i: RawInscription): Inscription {
  const eleve = i.eleve && typeof i.eleve === "object" ? i.eleve : null;
  const eleveName =
    i.eleve_fullname ??
    ([
      i.eleve_nom ?? i.eleve_name ?? i.name ?? eleve?.name,
      i.eleve_prenoms ?? i.eleve_firstname ?? i.firstname ?? eleve?.firstname ?? eleve?.prenoms,
    ]
      .filter(Boolean)
      .join(" ") ||
      (typeof i.eleve === "string" ? i.eleve : ""));
  return {
    public_key: i.public_key ?? i.pubkey ?? String(i.id ?? ""),
    eleve_name: eleveName,
    matricule: i.eleve_matricule ?? i.matricule ?? eleve?.matricule ?? "",
    classe_name: i.classe_name ?? refName(i.classe),
    niveau_name: i.niveau_actuel_libelle ?? i.niveau_name ?? i.niveau_actuel_name ?? refName(i.niveau),
    annee_name: i.annee_libelle ?? i.annee_name ?? refName(i.annee),
    // « nouvelle » / « reinscription » → NOUVELLE / REINSCRIPTION, comme les filtres de la liste
    type: (i.type_inscrip ?? i.type_ins ?? i.type ?? i.type_inscription ?? "").toUpperCase(),
    statut: i.statut ?? i.status ?? "",
    // Comme sur le site : la date d'inscription reste vide (« — ») tant que l'inscription n'est pas validée
    date: i.inscrit_le ?? i.date_inscription ?? i.date ?? "",
    cree_le: i.cree_le ?? i.created_at ?? "",
    eleve_key: i.eleve_public_key ?? eleve?.public_key ?? "",
    est_redoublant: yes(i.redouble ?? i.est_redoublant ?? i.redoublant),
    affectation: i.affecte ?? i.affectation ?? "",
    regime: i.eleve_regim ?? i.regime_eleve ?? i.regime ?? "",
    decision_fin_annee: i.decision_annuelle ?? i.decision_finale ?? i.decision_fin_annee ?? "",
    modifie_le: i.modifie_le ?? i.modifiee_le ?? i.updated_at ?? "",
  };
}

// Une inscription créée : la liste se recharge à son retour
let stale = false;
export const markInscriptionsStale = () => {
  stale = true;
};

/** Indique si la liste doit se recharger, une seule fois */
export const takeInscriptionsStale = () => {
  const was = stale;
  stale = false;
  return was;
};

/** Toutes les inscriptions, page après page : la recherche et le filtre se font dans l'application */
export async function getInscriptions() {
  const raw = await fetchAllPages<RawInscription>(
    "/inscriptions",
    (i) => toInscription(i).public_key,
  );
  if (__DEV__ && raw[0]) console.log("Inscription reçue (exemple) :", raw[0]); // pour caler les champs
  return raw.map(toInscription);
}

/** Une créance de l'élève (frais dû) : le format exact n'est pas encore connu, on lit les noms habituels */
export type Creance = { key: string; name: string; montant: number; paye: number; reste: number; statut: string; echeance: string };

type RawCreance = Record<string, unknown>;

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

function toCreance(c: RawCreance, index: number): Creance {
  const montant = num(c.montant ?? c.montant_du ?? c.montant_frais ?? c.total);
  const paye = num(c.paye ?? c.montant_paye ?? c.verse ?? c.montant_verse);
  const reste = c.reste ?? c.solde ?? c.reste_a_payer ?? c.montant_restant;
  return {
    key: str(c.public_key) || String(index),
    name: str(c.frais_name ?? c.frais_libelle ?? c.libelle ?? c.name) || "Frais",
    montant,
    paye,
    reste: reste === undefined || reste === null ? Math.max(0, montant - paye) : num(reste),
    statut: str(c.status ?? c.statut),
    echeance: str(c.echeance ?? c.date_echeance ?? c.date_limite),
  };
}

/** Détail d'une inscription (GET /inscriptions/{inscription}) : plus complet que la liste */
export type InscriptionDetail = Inscription & {
  type_paiement: string; // total | tranche
  niveau_precedent: string;
  sortie_le: string;
  motif_sortie: string;
  eleve_sexe: string; // M | F
  eleve_birth_day: string; // « 2016-01-01 »
  eleve_birth_of: string;
  eleve_phone: string;
  creances: Creance[];
};

type RawInscriptionDetail = RawInscription & {
  mode_paie?: string | null;
  type_paiement?: string | null;
  niveau_precedant_libelle?: string | null;
  motif_sort?: string | null;
  eleve_sexe?: string | null;
  eleve_birth_day?: string | null;
  eleve_birth_of?: string | null;
  eleve_phone?: string | null;
  creances?: RawCreance[] | null;
};

/** Une inscription. La réponse peut être enveloppée dans { data } ou non */
export async function getInscription(publicKey: string): Promise<InscriptionDetail> {
  const { data } = await api.get<{ data?: RawInscriptionDetail } & RawInscriptionDetail>(
    `/inscriptions/${encodeURIComponent(publicKey)}`,
  );
  const raw = (data?.data ?? data) as RawInscriptionDetail;
  if (__DEV__) console.log("Inscription reçue (détail) :", JSON.stringify(raw)); // pour caler les champs
  return {
    ...toInscription({ ...raw, public_key: raw?.public_key ?? publicKey }),
    type_paiement: raw.mode_paie ?? raw.type_paiement ?? "",
    niveau_precedent: raw.niveau_precedant_libelle ?? "",
    sortie_le: raw.sortie_le ?? "",
    motif_sortie: raw.motif_sort ?? "",
    eleve_sexe: (raw.eleve_sexe ?? "").trim().toUpperCase().slice(0, 1),
    eleve_birth_day: raw.eleve_birth_day ?? "",
    eleve_birth_of: raw.eleve_birth_of ?? "",
    eleve_phone: raw.eleve_phone ?? "",
    creances: (raw.creances ?? []).map(toCreance),
  };
}

/** Supprime une inscription (DELETE /inscriptions/{inscription}) */
export async function deleteInscription(publicKey: string) {
  const { data } = await api.delete(`/inscriptions/${encodeURIComponent(publicKey)}`);
  return okMessage(data, "Inscription supprimée avec succès.");
}

/* ---------- Libellés ---------- */

const label = (list: { value: string; label: string }[], v: string) =>
  list.find((x) => x.value.toLowerCase() === v.toLowerCase())?.label ??
  humanize(v);

/** « EN_ATTENTE » → « En attente » */
export const humanize = (v: string) => {
  // Statuts courants : avec leurs accents
  const known: Record<string, string> = {
    VALIDEE: "Validée",
    VALIDE: "Validé",
    ANNULEE: "Annulée",
    REJETEE: "Rejetée",
    TERMINEE: "Terminée",
    ACTIVE: "Active",
    PREINSCRIT: "Préinscrit",
    PREINSCRITE: "Préinscrite",
    INSCRIT: "Inscrit",
    INSCRITE: "Inscrite",
    ANNULE: "Annulé",
  };
  const k = normalize(v).toUpperCase();
  if (known[k]) return known[k];
  const w = v.toLowerCase().replace(/_/g, " ").trim();
  return w ? w[0].toUpperCase() + w.slice(1) : "";
};

export const typeLabel = (v: string) => label(TYPES_INSCRIPTION, v);
export const affectationLabel = (v: string) => label(AFFECTATIONS, v);
export const regimeLabel = (v: string) => label(REGIMES, v);
