import { getAllEleves } from "@/api/eleves";
import { getFrais } from "@/api/frais";
import { getInscriptions } from "@/api/inscriptions";
import DashboardHome, { Stat } from "@/components/home/DashboardHome";
import { ofSchool } from "@/utils/school";
import { Href } from "expo-router";

// Les cinq cartes du tableau de bord financier du site, dans le même ordre
const STATS: Stat[] = [
  {
    id: "paiements",
    label: "Paiements",
    icon: "card-outline",
    names: ["paiements", "paiement", "payments"],
    to: "/(econome)/gestion/paiements" as Href,
  },
  {
    id: "creances",
    label: "Créances",
    icon: "wallet-outline",
    names: ["creances", "creance"],
    to: "/(econome)/gestion/creances" as Href,
  },
  {
    id: "frais",
    label: "Frais",
    icon: "cash-outline",
    names: ["frais"],
    fallback: async () => (await getFrais()).length,
    to: "/(econome)/gestion/frais" as Href,
  },
  {
    id: "eleves",
    label: "Élèves",
    icon: "school-outline",
    names: ["eleves", "eleve", "students"],
    fallback: async (school) => ofSchool(await getAllEleves(), school).length,
  },
  {
    id: "inscriptions",
    label: "Inscriptions",
    icon: "create-outline",
    names: ["inscriptions", "inscription"],
    fallback: async () => (await getInscriptions()).length,
  },
];

/** Accueil de l'économe : « Tableau de bord · Gestion financière », comme sur le site */
export default function EconomeHome() {
  return (
    <DashboardHome
      space="Espace Économe"
      title="Tableau de bord"
      subtitle="Gestion financière"
      stats={STATS}
    />
  );
}
