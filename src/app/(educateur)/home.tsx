import { getClasses } from "@/api/classes";
import { getAllEleves } from "@/api/eleves";
import { getAbonnements } from "@/api/abonnements";
import { getEvaluations } from "@/api/evaluations";
import { getInscriptions } from "@/api/inscriptions";
import { getParents } from "@/api/parents";
import { getPersonnels } from "@/api/personnels";
import { ofSchool } from "@/utils/school";
import { Href } from "expo-router";
import DashboardHome, { Stat } from "@/components/home/DashboardHome";

// Les dix cartes du tableau de bord du site, dans le même ordre
const STATS: Stat[] = [
  {
    id: "eleves",
    label: "Élèves",
    icon: "school-outline",
    names: ["eleves", "eleve", "students"],
    fallback: async (school) => ofSchool(await getAllEleves(), school).length,
    to: "/(educateur)/gestion/eleves" as Href,
  },
  {
    id: "classes",
    label: "Classes",
    icon: "business-outline",
    names: ["classes", "classe"],
    fallback: async (school) => ofSchool(await getClasses(), school).length,
    to: "/(educateur)/classes" as Href,
  },
  {
    id: "personnels",
    label: "Personnels",
    icon: "id-card-outline",
    names: ["personnels", "personnel"],
    fallback: async (school) => ofSchool(await getPersonnels(), school).length,
  },
  {
    id: "parents",
    label: "Parents",
    icon: "people-outline",
    names: ["parents", "parent", "tuteurs"],
    fallback: async (school) => (await getParents(school)).length,
  },
  {
    id: "inscriptions",
    label: "Inscriptions",
    icon: "create-outline",
    names: ["inscriptions", "inscription"],
    fallback: async () => (await getInscriptions()).length,
  },
  { id: "paiements", label: "Paiements", icon: "card-outline", names: ["paiements", "paiement", "payments"] },
  { id: "creances", label: "Créances", icon: "wallet-outline", names: ["creances", "creance"] },
  {
    id: "absences",
    label: "Absences",
    icon: "calendar-outline",
    names: ["absences", "absence"],
    to: "/(educateur)/gestion/absences" as Href,
  },
  {
    id: "abonnements",
    label: "Abonnements",
    icon: "ribbon-outline",
    names: ["abonnements", "abonnement"],
    fallback: async () => (await getAbonnements()).length,
  },
  {
    id: "evaluations",
    label: "Évaluations",
    icon: "document-text-outline",
    names: ["evaluations", "evaluation"],
    fallback: async () => (await getEvaluations()).length,
  },
];

/** Accueil de l'éducateur : les compteurs du tableau de bord du site */
export default function EducateurHome() {
  return <DashboardHome space="Espace Éducateur" stats={STATS} />;
}
