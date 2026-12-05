
export type Student = {
  id: string;
  school: string; // Établissement
  classe_id: string; // vide si l'élève n'a pas encore de classe
  matricule: string;
  lastName: string; // Nom
  firstNames: string; // Prénoms
  sex: string; // Masculin | Féminin
  birthDate: Date | null;
  birthPlace: string;
  nationality: string;
  nationalId: string; // Matricule national
  extractNumber: string; // Numéro extrait
  address: string;
  district: string; // Quartier
  phone: string;
  bloodGroup: string;
  medicalNotes: string;
  previousSchool: string;
  photo: string; // Photo (chemin)
  active: boolean;
};

export const SEX_OPTIONS = ["Masculin", "Féminin"];
export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

/** DIALLO Amadou */
export const fullName = (s: Student) =>
  `${s.lastName.toUpperCase()} ${s.firstNames}`;

// Liste vide : à remplir par l’API (aucune donnée d’exemple)
export const INITIAL_STUDENTS: Student[] = [];
