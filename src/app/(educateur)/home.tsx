import DashboardHome from "@/components/home/DashboardHome";
import { schoolStats } from "@/components/home/schoolStats";

const STATS = schoolStats("(educateur)");

/** Accueil de l'éducateur : les compteurs du tableau de bord du site */
export default function EducateurHome() {
  return <DashboardHome space="Espace Éducateur" stats={STATS} />;
}
