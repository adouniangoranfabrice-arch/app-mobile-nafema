import { api, okMessage } from "@/api/client";
import { fetchAllPages } from "@/api/pages";
import { Evaluation } from "@/data/evaluations";
import { fromISO } from "@/organisation/helpers";

/** Évaluation telle que renvoyée par GET /evaluations */
type Raw = {
  public_key?: string;
  titre?: string | null;
  type?: string | null;
  date_evaluation?: string | null;
  note_sur?: string | number | null;
  coefficient?: string | number | null;
  locked?: boolean | number | null;
  enseignement?: {
    public_key?: string;
    name?: string | null;
    classe_name?: string | null;
    matiere_name?: string | null;
  } | null;
  periode?: { public_key?: string; name?: string | null } | null;
};

const num = (v: string | number | null | undefined, fallback: number) => {
  const n = Number(v);
  return v !== null && v !== undefined && v !== "" && Number.isFinite(n) ? n : fallback;
};

const toEvaluation = (r: Raw): Evaluation => {
  const date = (r.date_evaluation ?? "").slice(0, 10);
  return {
    id: r.public_key ?? "",
    titre: (r.titre ?? "").trim(),
    classe_id: "",
    classe_name: (r.enseignement?.classe_name ?? "").trim(),
    matiere: (r.enseignement?.matiere_name ?? "").trim(),
    enseignement_key: r.enseignement?.public_key ?? "",
    type: (r.type ?? "").trim(),
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? fromISO(date) : new Date(NaN),
    bareme: num(r.note_sur, 20),
    coefficient: num(r.coefficient, 1),
    periode: (r.periode?.name ?? "").trim(),
    periode_key: r.periode?.public_key ?? "",
    locked: !!Number(r.locked ?? 0),
  };
};

/** Toutes les évaluations (GET /evaluations, page après page) */
export async function getEvaluations() {
  const raw = await fetchAllPages<Raw>("/evaluations", (e) => e.public_key ?? JSON.stringify(e));
  return raw.map(toEvaluation);
}

/** Une évaluation : GET /evaluations/{evaluation} (réponse enveloppée dans { data } ou non) */
export async function getEvaluation(publicKey: string) {
  const { data } = await api.get<{ data?: Raw } & Raw>(`/evaluations/${encodeURIComponent(publicKey)}`);
  const raw = (data?.data ?? data) as Raw;
  return toEvaluation({ ...raw, public_key: raw?.public_key ?? publicKey });
}

/** Corps de la modification : mêmes noms de champs que la réponse de GET /evaluations (à confirmer) */
export type EvaluationInput = {
  titre: string;
  type: string;
  date_evaluation: string;
  note_sur: number;
  coefficient: number;
  enseignement?: string;
  periode?: string;
};

/** Modifie une évaluation (PUT /evaluations/{evaluation}) et renvoie le message du serveur */
export async function updateEvaluation(publicKey: string, input: EvaluationInput) {
  const { data } = await api.put(`/evaluations/${encodeURIComponent(publicKey)}`, input);
  return okMessage(data, "Évaluation modifiée avec succès.");
}

/** Supprime une évaluation (DELETE /evaluations/{evaluation}) et renvoie le message du serveur */
export async function deleteEvaluation(publicKey: string) {
  const { data } = await api.delete(`/evaluations/${encodeURIComponent(publicKey)}`);
  return okMessage(data, "Évaluation supprimée avec succès.");
}

/** Corps de POST /evaluations : public_key de l'enseignement et de la période */
export type NewEvaluationInput = {
  enseignement: string;
  periode: string;
  titre: string;
  type: string;
  /** « 2026-12-14 » */
  date_evaluation: string;
  note_sur: number;
  coefficient: number;
  locked: boolean;
};

/** Crée une évaluation et renvoie le message du serveur */
export async function createEvaluation(input: NewEvaluationInput) {
  const { data } = await api.post("/evaluations", input);
  return okMessage(data, "Évaluation créée avec succès.");
}
