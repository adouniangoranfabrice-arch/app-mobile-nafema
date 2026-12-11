
export type Evaluation = {
  id: string;
  titre: string;
  classe_id: string;
  matiere: string;
  type: string;
  date: Date;
  bareme: number; // note maximale
  coefficient: number;
  /** Champs de GET /evaluations (absents pour une évaluation créée sur l'appareil) */
  classe_name?: string;
  enseignement_key?: string;
  periode?: string;
  periode_key?: string;
  locked?: boolean;
};

export const EVALUATION_TYPES = ["Devoir", "Interrogation", "Composition"];

// Liste vide : à remplir par l’API (aucune donnée d’exemple)
export const INITIAL_EVALUATIONS: Evaluation[] = [];

/** Une évaluation du jour reste « à venir » jusqu'à la fin de la journée */
export const isUpcoming = (e: Pick<Evaluation, "date">, now = new Date()) =>
  !Number.isNaN(e.date.getTime()) &&
  new Date(e.date.getFullYear(), e.date.getMonth(), e.date.getDate() + 1) > now;
