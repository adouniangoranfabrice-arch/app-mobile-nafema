import { api, okMessage } from "@/api/client";
import { fetchAllPages } from "@/api/pages";

/** Un créneau de l'emploi du temps (GET /emploi-du-temps) */
export type Creneau = {
  public_key: string;
  /** « Lundi »… ("" si inconnu) */
  jour: string;
  /** « 2026-12-14 » ("" si le créneau n'a pas de date) */
  date: string;
  /** « 07:30 » */
  debut: string;
  fin: string;
  classe: string;
  matiere: string;
  salle: string;
  enseignant: string;
  actif: boolean;
  commentaire: string;
};

type Raw = Record<string, unknown>;

/** Jours de l'emploi du temps : jour_semaine 1 à 5 */
const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"];
/** Jour d'une date (getDay : 0 = dimanche) */
const DAYS_OF_DATE = ["Dimanche", ...JOURS, "Samedi"];

const txt = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Raw) : null);

/** Le premier texte trouvé : à plat (classe_name…) ou dans un objet lié ({ classe: { name } }) */
function pick(raw: Raw, keys: string[], nested: string[] = []): string {
  for (const k of keys) {
    const v = raw[k];
    if (typeof v === "string" || typeof v === "number") {
      const t = txt(v);
      if (t) return t;
    }
    const o = obj(v);
    if (o) {
      const t = txt(o.name ?? o.libelle ?? o.full_name ?? o.nom);
      if (t) return t;
    }
  }
  // Champs portés par l'enseignement lié
  const ens = obj(raw.enseignement);
  return ens && nested.length ? pick(ens, nested) : "";
}

/** « 07:30:00 » → « 07:30 » */
const hhmm = (v: unknown) => txt(v).slice(0, 5);

function toCreneau(raw: Raw): Creneau {
  const date = txt(raw.date_jour).slice(0, 10);
  // jour_semaine : 1 = lundi … 5 = vendredi (pas de cours le week-end) ; sinon, le jour de la date
  const n = Number(raw.jour_semaine);
  const parsed = date ? new Date(`${date}T12:00:00`) : null;
  const jour =
    Number.isInteger(n) && n >= 1 && n <= 5
      ? JOURS[n - 1]
      : parsed && !Number.isNaN(parsed.getTime())
        ? (DAYS_OF_DATE[parsed.getDay()] ?? "")
        : "";
  return {
    public_key: txt(raw.pubkey ?? raw.public_key),
    jour,
    date,
    debut: hhmm(raw.heure_debut),
    fin: hhmm(raw.heure_fin),
    classe: pick(raw, ["classe_name", "classe_nom", "classe"], ["classe_name", "classe"]),
    matiere: pick(raw, ["matiere_name", "matiere_nom", "matiere"], ["matiere_name", "matiere"]),
    salle: pick(raw, ["salle_name", "salle_nom", "salle"], ["salle_name", "salle"]),
    enseignant: pick(raw, ["enseignant_name", "enseignant_nom", "enseignant"], ["enseignant_name", "enseignant"]),
    actif: raw.actif === undefined ? true : [true, 1, "1", "true"].includes(raw.actif as never),
    commentaire: txt(raw.commentaire),
  };
}

/** Tous les créneaux de l'emploi du temps, page après page */
export async function getEmploiDuTemps() {
  const raw = await fetchAllPages<Raw>("/emploi-du-temps", (c) => txt(c.pubkey ?? c.public_key) || JSON.stringify(c));
  if (__DEV__ && raw[0]) console.log("Créneau reçu (exemple) :", JSON.stringify(raw[0])); // pour caler les champs
  return raw.map(toCreneau);
}

/** Supprime un créneau et renvoie le message du serveur */
export async function deleteCreneau(publicKey: string) {
  const { data } = await api.delete(`/emploi-du-temps/${encodeURIComponent(publicKey)}`);
  return okMessage(data, "Créneau supprimé avec succès.");
}

/** Ce qu'on envoie pour créer un créneau (POST /emploi-du-temps) */
export type CreneauInput = {
  enseignement: string;
  /** public_key de la salle ; absente si « Aucune » */
  salle?: string;
  /** 1 = lundi … 5 = vendredi */
  jour_semaine: number;
  /** « 2026-12-14 » */
  date_jour: string;
  /** « 07:30 » */
  heure_debut: string;
  heure_fin: string;
  actif: boolean;
  commentaire?: string;
};

/** Crée un créneau et renvoie le message du serveur */
export async function createCreneau(input: CreneauInput) {
  const { data } = await api.post("/emploi-du-temps", input);
  return okMessage(data, "Créneau créé avec succès.");
}

/** Les jours proposés dans le formulaire (valeur : jour_semaine) */
export const JOUR_OPTIONS = JOURS.map((label, i) => ({ value: String(i + 1), label }));
