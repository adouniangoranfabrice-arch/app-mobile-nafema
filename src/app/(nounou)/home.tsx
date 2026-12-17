import DashboardHome from "@/components/home/DashboardHome";

// Comme sur le site : pas encore d'indicateur pour cet espace
const STATS: never[] = [];

/** Accueil de la nounou : le suivi du quotidien préscolaire */
export default function NounouHome() {
  return (
    <DashboardHome
      space="Espace Nounou"
      stats={STATS}
      subtitle="Suivi du quotidien préscolaire : accueil, hygiène, repas, sieste et liaison"
    />
  );
}
