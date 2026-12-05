import { useAcademic } from "@/context/AcademicContext";
import { useStudents } from "@/context/StudentsContext";
import { useOrganisation } from "@/organisation/OrganisationContext";

// École de l’enseignant : vide tant que ses classes ne viennent pas de l’API
export const TEACHER_SCHOOL = "";

/** Les classes de l'année active de l'école de l'enseignant */
export function useTeacherClasses() {
  const { records, refLabel } = useOrganisation();
  const { years } = useAcademic();
  const { students } = useStudents();

  const year = years.find((y) => y.school === TEACHER_SCHOOL && y.active);

  return records("classes")
    .filter((c) => c.annee === year?.id)
    .map((c) => ({
      id: c.id,
      name: String(c.libelle),
      level: refLabel("niveaux", String(c.niveau)),
      room: c.salle ? refLabel("salles", String(c.salle)) : "Sans salle",
      year: refLabel("annees", String(c.annee)),
      students: students.filter((s) => s.classe_id === c.id).length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
}
