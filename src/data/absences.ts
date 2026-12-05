
export type Absence = {
  id: string;
  student_id: string;
  date: Date;
  debut: string;
  fin: string;
  matiere: string;
  justified: boolean;
  motif: string; // vide si non justifiée
};

// Liste vide : à remplir par l’API (aucune donnée d’exemple)
export const ABSENCES: Absence[] = [];
