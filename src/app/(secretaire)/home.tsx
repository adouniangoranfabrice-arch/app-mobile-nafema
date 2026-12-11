import DashboardHome from "@/components/home/DashboardHome";
import { schoolStats } from "@/components/home/schoolStats";

const STATS = schoolStats("(secretaire)");

/** Accueil du secrétaire : les compteurs du tableau de bord du site */
export default function SecretaireHome() {
  return <DashboardHome space="Espace Secrétaire" stats={STATS} />;
}
