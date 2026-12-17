import { getEnseignements } from "@/api/enseignements";
import DashboardHome, { Stat } from "@/components/home/DashboardHome";
import { schoolStats } from "@/components/home/schoolStats";
import { Href } from "expo-router";

const SCHOOL = schoolStats("(censeur)");
const from = (id: string) => SCHOOL.find((s) => s.id === id)!;

// Les sept cartes du tableau de bord du censeur sur le site, dans le même ordre
const STATS: Stat[] = [
  from("classes"),
  {
    id: "enseignements",
    label: "Enseignements",
    icon: "library-outline",
    names: ["enseignements", "enseignement"],
    fallback: async () => (await getEnseignements()).length,
    to: "/(censeur)/gestion/enseignements" as Href,
  },
  { ...from("evaluations"), to: "/(censeur)/gestion/evaluations" as Href },
  // Notes : seulement le chiffre de GET /dashboard (pas encore de liste de l'API)
  { id: "notes", label: "Notes", icon: "keypad-outline", names: ["notes", "note"] },
  from("eleves"),
  { ...from("personnels"), to: "/(censeur)/gestion/personnels" as Href },
  from("absences"),
];

/** Accueil du censeur : suivi pédagogique, avec les compteurs du tableau de bord du site */
export default function CenseurHome() {
  return (
    <DashboardHome
      space="Espace Censeur"
      stats={STATS}
      subtitle="Suivi pédagogique : classes, enseignements, évaluations, notes et discipline"
    />
  );
}
