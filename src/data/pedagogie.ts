import { Tone } from "@/organisation/types";

// Liste vide : à remplir par l’API (aucune donnée d’exemple)

export const PERIODES = ["1er trimestre", "2e trimestre", "3e trimestre"];

/* ----- Évaluations de compétences ----- */

export const COMPETENCE_LEVELS: { value: string; tone: Tone }[] = [
  { value: "Acquis", tone: "green" },
  { value: "En cours", tone: "amber" },
  { value: "Non acquis", tone: "slate" },
];

export type EvaluationCompetence = {
  id: string;
  student_id: string;
  competence_id: string;
  niveau: string;
  date: Date;
};

export const INITIAL_EVALUATIONS_COMPETENCES: EvaluationCompetence[] = [];

/* ----- Appréciations par matière ----- */

export type Appreciation = {
  id: string;
  student_id: string;
  matiere: string;
  periode: string;
  texte: string;
};

export const INITIAL_APPRECIATIONS: Appreciation[] = [];

/* ----- Bulletins ----- */

export type Bulletin = {
  id: string;
  student_id: string;
  periode: string;
  moyenne: number; // sur 20
};

export const BULLETINS: Bulletin[] = [];

export const mention = (moyenne: number): { label: string; tone: Tone } => {
  if (moyenne >= 16) return { label: "Très bien", tone: "green" };
  if (moyenne >= 14) return { label: "Bien", tone: "green" };
  if (moyenne >= 12) return { label: "Assez bien", tone: "blue" };
  if (moyenne >= 10) return { label: "Passable", tone: "amber" };
  return { label: "Insuffisant", tone: "slate" };
};

/* ----- Examens ----- */

export type Examen = {
  id: string;
  titre: string;
  classe_id: string;
  matiere: string;
  date: Date;
  duree: string;
};

export const INITIAL_EXAMENS: Examen[] = [];
