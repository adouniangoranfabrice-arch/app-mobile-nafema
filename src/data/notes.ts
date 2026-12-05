export type Note = {
  id: string;
  evaluation_id: string;
  student_id: string;
  valeur: number; // sur le barème de l'évaluation
};

// Liste vide : à remplir par l’API (aucune donnée d’exemple)
export const NOTES: Note[] = [];
