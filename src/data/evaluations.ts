
export type Evaluation = {
  id: string;
  titre: string;
  classe_id: string;
  matiere: string;
  type: string;
  date: Date;
  bareme: number; // note maximale
  coefficient: number;
};

export const EVALUATION_TYPES = ["Devoir", "Interrogation", "Composition"];

// Liste vide : à remplir par l’API (aucune donnée d’exemple)
export const INITIAL_EVALUATIONS: Evaluation[] = [];

/** Une évaluation du jour reste « à venir » jusqu'à la fin de la journée */
export const isUpcoming = (e: Pick<Evaluation, "date">, now = new Date()) =>
  new Date(e.date.getFullYear(), e.date.getMonth(), e.date.getDate() + 1) > now;
