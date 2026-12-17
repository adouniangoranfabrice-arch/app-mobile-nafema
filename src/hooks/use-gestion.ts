import { EntityKey } from "@/organisation/types";
import { Href, useSegments } from "expo-router";

type Access = {
  canEdit: boolean; // créer, modifier, supprimer
  screens: string[];
  entities: EntityKey[];
  school?: string; // limite les listes locales à cette école
};

// Ce que chaque espace affiche : c'est la navigation, l'API reste seule juge des droits
const ACCESS = {
  "(superadmin)": {
    canEdit: true,
    screens: [
      "drenas",
      "iepps",
      "classes-api",
      "finances",
      "echeances",
      "annees",
      "periodes",
      "inscriptions",
      "eleves",
      "evaluations",
      "absences",
      "familles",
      "suppression-periodes",
      "suppression-frais", // seul le super admin supprime un frais
      "suppression-echeances", // seul le super admin supprime une échéance
      "attribution",
    ],
    entities: [
      "etablissements",
      "niveaux",
      "cycles",
      "series",
      "etablissementsCycles",
      "salles",
      "classes",
      "matieres",
      "utilisateurs",
      "personnels",
      "permissions",
      "roles",
    ],
  },
  "(adminschool)": {
    canEdit: true,
    // Pas d’école fixe : les listes viennent de l’API, déjà limitées à l’établissement du compte
    screens: [
      "annees",
      "periodes",
      "inscriptions",
      "eleves",
      "familles",
      "classes-api", // la rubrique Classes ouvre l'écran branché sur /classes
      "iepps",
      "drenas",
      "finances",
      "echeances",
    ],
    entities: [
      "niveaux",
      "cycles",
      "series",
      "salles",
      "classes",
      "matieres",
      "personnels",
    ],
  },
  "(teacher)": {
    canEdit: false,
    // Comme son menu sur le site : années, périodes, inscriptions, élèves, organisation scolaire (en lecture)
    screens: ["annees", "periodes", "inscriptions", "eleves", "evaluations", "absences"],
    entities: [],
  },
  // Éducateur : suivi des élèves de son établissement, en lecture
  "(educateur)": {
    canEdit: false,
    screens: ["eleves", "absences"],
    entities: [],
  },
  // Secrétaire : élèves, bulletins et absences de son établissement, en lecture
  "(secretaire)": {
    canEdit: false,
    screens: ["eleves", "bulletins", "absences"],
    entities: [],
  },
  // Censeur : suivi pédagogique de son établissement (classes, enseignements, évaluations, discipline), en lecture
  "(censeur)": {
    canEdit: false,
    screens: ["annees", "periodes", "inscriptions", "eleves", "evaluations", "echeances", "absences", "personnels"],
    entities: [],
  },
  // Nounou : élèves et absences de son établissement (préscolaire), en lecture
  "(nounou)": {
    canEdit: false,
    screens: ["eleves", "absences"],
    entities: [],
  },
  // Économe : la gestion financière de son établissement, en lecture (pas de formulaire de frais)
  "(econome)": {
    canEdit: false,
    screens: ["finances", "frais", "paiements", "creances"],
    entities: [],
  },
} satisfies Record<string, Access>;

type Space = keyof typeof ACCESS;

/** Les droits de l'espace courant, et les liens qui restent dans cet espace */
export function useGestion() {
  const first = useSegments()[0] as string;
  const space = (first in ACCESS ? first : "(teacher)") as Space;
  const access: Access = ACCESS[space];

  return {
    canEdit: access.canEdit,
    school: access.school,
    canOpen: (screen: string) => access.screens.includes(screen),
    canUse: (entity: EntityKey) => access.entities.includes(entity),
    href: (screen: string, params?: Record<string, string>) =>
      ({ pathname: `/${space}/gestion/${screen}`, params }) as Href,
  };
}
