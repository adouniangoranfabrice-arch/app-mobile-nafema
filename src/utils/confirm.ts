import { Annee } from "@/api/annees";
import { Cycle } from "@/api/cycles";
import { Periode } from "@/api/periodes";
import { showDeleteConfirm } from "@/components/ui/ConfirmDialog";
import { Drena } from "@/data/drenas";
import { Student, fullName } from "@/data/students";
import { Alert } from "react-native";

/** Action lancée après confirmation : si elle renvoie une promesse, la fenêtre attend sa fin */
type OnConfirm = () => void | Promise<unknown>;

/** Toutes les suppressions : la fenêtre du site, avec un bouton Supprimer rouge */
function askDelete(title: string, label: string, onConfirm: OnConfirm) {
  showDeleteConfirm(
    title.replace(/\s*\?$/, ""),
    `Confirmer la suppression de « ${label} » ? Cette action est irréversible.`,
    onConfirm,
  );
}

export function confirmDeleteYear(annee: Annee, onConfirm: OnConfirm) {
  askDelete(
    "Supprimer l'année scolaire",
    annee.etab_name ? `${annee.name} · ${annee.etab_name}` : annee.name,
    onConfirm,
  );
}

export function confirmDeleteStudent(student: Student, onConfirm: OnConfirm) {
  askDelete(
    "Supprimer l'élève",
    `${fullName(student)} · ${student.school}`,
    onConfirm,
  );
}

export function confirmDeletePeriode(
  periode: Pick<Periode, "name" | "cycle_name" | "is_locked">,
  onConfirm: OnConfirm,
) {
  // Une période verrouillée ne peut pas être supprimée
  if (periode.is_locked) {
    Alert.alert(
      "Période verrouillée",
      "Déverrouillez cette période (en la modifiant) avant de pouvoir la supprimer.",
    );
    return;
  }

  askDelete(
    "Supprimer la période",
    periode.cycle_name ? `${periode.name} · ${periode.cycle_name}` : periode.name,
    onConfirm,
  );
}

export function confirmDeleteCycle(cycle: Cycle, onConfirm: OnConfirm) {
  askDelete(
    "Supprimer le cycle",
    `${cycle.abbreviation} · ${cycle.name}`,
    onConfirm,
  );
}

export function confirmDeleteDrena(drena: Drena, onConfirm: OnConfirm) {
  askDelete("Supprimer la DRENA", `${drena.slug} · ${drena.name}`, onConfirm);
}

export function confirmDeleteIepp(
  iepp: { slug: string; name: string },
  onConfirm: OnConfirm,
) {
  askDelete(
    "Supprimer l'IEPP",
    `${iepp.slug ? `${iepp.slug} · ` : ""}${iepp.name}`,
    onConfirm,
  );
}

/** Confirmation de suppression générique : titre, élément concerné, puis action */
export function confirmDelete(
  title: string,
  label: string,
  onConfirm: OnConfirm,
) {
  askDelete(title, label, onConfirm);
}
