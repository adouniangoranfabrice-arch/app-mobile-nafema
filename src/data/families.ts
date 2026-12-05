export type Parent = {
  id: string;
  school: string; // Établissement
  lastName: string;
  firstNames: string;
  sex: string;
  phone: string;
  phone2: string; // Tél. secondaire
  email: string;
  profession: string;
  address: string;
  district: string; // Quartier
  active: boolean;
};

export type ParentLink = {
  id: string;
  parentId: string;
  studentId: string;
  relation: string; // Lien parenté
  financialResponsible: boolean; // Resp. financier
  emergencyContact: boolean; // Contact urgence
};

export const RELATIONS = [
  "Père",
  "Mère",
  "Tuteur",
  "Tutrice",
  "Grand-parent",
  "Oncle / Tante",
  "Autre",
];

/** DIALLO Ibrahima */
export const parentName = (p: Parent) =>
  `${p.lastName.toUpperCase()} ${p.firstNames}`;

// Liste vide : à remplir par l’API (aucune donnée d’exemple)
export const INITIAL_PARENTS: Parent[] = [];

export const INITIAL_LINKS: ParentLink[] = [];
