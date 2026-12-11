import { api, okMessage } from "@/api/client";
import { fetchAllPages } from "@/api/pages";

/** Un enseignement : une matière donnée dans une classe par un enseignant */
export type Enseignement = {
  public_key: string;
  classe: string;
  classe_key: string;
  annee: string;
  /** public_key de l'année scolaire (propre à l'établissement) */
  annee_key: string;
  niveau: string;
  niveau_code: string;
  matiere: string;
  matiere_code: string;
  matiere_abreviation: string;
  /** « YAPO Jean Jacques » ("" si aucun enseignant) */
  enseignant: string;
  enseignant_key: string;
  /** « 1.00 » → 1 */
  coefficient: number | null;
  /** Heures par semaine */
  volume_horaire: number | null;
  /** Professeur principal de la classe */
  is_pp: boolean;
  /** Date brute de l'API ("" si absente) */
  cree_le: string;
};

/** Enseignement tel que renvoyé par GET /enseignements */
type Raw = {
  public_key?: string;
  coefficient?: string | number | null;
  is_pp?: number | boolean | null;
  volume_horaire?: string | number | null;
  cree_le?: string | null;
  classe_public_key?: string | null;
  classe_name?: string | null;
  annee_name?: string | null;
  annee_public_key?: string | null;
  niveau_code?: string | null;
  niveau_name?: string | null;
  matiere_code?: string | null;
  matiere_name?: string | null;
  matiere_abreviation?: string | null;
  enseignant_public_key?: string | null;
  enseignant_nom?: string | null;
  enseignant_prenoms?: string | null;
};

const numOf = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const toEnseignement = (r: Raw): Enseignement => ({
  public_key: r.public_key ?? "",
  classe: (r.classe_name ?? "").trim(),
  classe_key: r.classe_public_key ?? "",
  annee: (r.annee_name ?? "").trim(),
  annee_key: r.annee_public_key ?? "",
  niveau: (r.niveau_name ?? "").trim(),
  niveau_code: (r.niveau_code ?? "").trim(),
  matiere: (r.matiere_name ?? "").trim(),
  matiere_code: (r.matiere_code ?? "").trim(),
  matiere_abreviation: (r.matiere_abreviation ?? "").trim(),
  enseignant: [r.enseignant_nom, r.enseignant_prenoms]
    .map((s) => (s ?? "").trim())
    .filter(Boolean)
    .join(" "),
  enseignant_key: r.enseignant_public_key ?? "",
  coefficient: numOf(r.coefficient),
  volume_horaire: numOf(r.volume_horaire),
  is_pp: !!Number(r.is_pp ?? 0),
  cree_le: r.cree_le ?? "",
});

// Dernière liste lue : la fiche s'ouvre sans tout recharger
let last: Enseignement[] = [];

/** Tous les enseignements (GET /enseignements, page après page) */
export async function getEnseignements() {
  const raw = await fetchAllPages<Raw>(
    "/enseignements",
    (e) => e.public_key ?? JSON.stringify(e),
  );
  last = raw.map(toEnseignement);
  return last;
}

/** Un enseignement : GET /enseignements/{enseignement}, sinon la liste */
export async function getEnseignement(publicKey: string): Promise<Enseignement> {
  try {
    const { data } = await api.get<{ data?: Raw } & Raw>(
      `/enseignements/${encodeURIComponent(publicKey)}`,
    );
    const raw = (data?.data ?? data) as Raw;
    if (raw && (raw.matiere_name || raw.classe_name))
      return toEnseignement({ ...raw, public_key: raw.public_key ?? publicKey });
  } catch {
    // route de détail absente : on se rabat sur la liste
  }
  const known =
    last.find((e) => e.public_key === publicKey) ??
    (await getEnseignements()).find((e) => e.public_key === publicKey);
  if (!known) throw new Error("Enseignement introuvable");
  return known;
}

/** Corps de POST /enseignements : public_key de la classe, de la matière et de l'enseignant (noms des champs du serveur) */
export type EnseignementInput = {
  classe: string;
  matiere: string;
  /** Facultatif, comme sur le site */
  enseignant?: string;
  is_pp: boolean;
  coef: number;
  volum_horai?: number;
};

/** Crée un enseignement et renvoie le message du serveur */
export async function createEnseignement(input: EnseignementInput) {
  const { data } = await api.post("/enseignements", input);
  return okMessage(data, "Enseignement créé avec succès.");
}
