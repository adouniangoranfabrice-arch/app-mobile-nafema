import { apiErrorMessage } from "@/api/client";
import { Creneau, deleteCreneau, getEmploiDuTemps } from "@/api/emploiDuTemps";
import PedagogyList, { PedagogyItem } from "@/components/gestion/PedagogyList";
import { showToast } from "@/components/ui/Toast";
import { useApiList } from "@/hooks/use-api-list";
import { useGestion } from "@/hooks/use-gestion";
import { fromISO } from "@/organisation/helpers";
import { confirmDelete } from "@/utils/confirm";
import { formatDate } from "@/utils/dates";
import { useRouter } from "expo-router";

const plural = (n: number) => (n > 1 ? "s" : "");

/** « 2026-12-14 » → « 14/12/2026 » ; "" sans date */
const creneauDate = (c: Creneau) => (c.date ? formatDate(fromISO(c.date)) : "");

/** Emploi du temps comme sur le site : GET /emploi-du-temps, avec Voir et Supprimer */
export default function EmploiDuTemps() {
  const router = useRouter();
  const { href } = useGestion();
  const { items: creneaux, status, error, refreshing, refresh, retry } = useApiList(getEmploiDuTemps, {
    reloadOnFocus: true,
  });

  const open = (c: Creneau) =>
    router.push(
      href("creneau-detail", {
        jour: c.jour,
        date: c.date,
        debut: c.debut,
        fin: c.fin,
        classe: c.classe,
        matiere: c.matiere,
        salle: c.salle,
        enseignant: c.enseignant,
        actif: c.actif ? "1" : "0",
        commentaire: c.commentaire,
      }),
    );

  const remove = (c: Creneau) =>
    confirmDelete(
      "Supprimer ce créneau ?",
      [c.matiere, c.classe, `${c.debut} – ${c.fin}`].filter(Boolean).join(" · "),
      async () => {
        try {
          showToast(await deleteCreneau(c.public_key));
          refresh();
        } catch (e) {
          showToast(apiErrorMessage(e), "error");
        }
      },
    );

  // Du plus ancien au plus récent, puis par heure de début
  const sorted = [...creneaux].sort(
    (a, b) => a.date.localeCompare(b.date) || a.debut.localeCompare(b.debut),
  );

  const items: PedagogyItem[] = sorted.map((c) => ({
    id: c.public_key,
    title: c.matiere || "Matière non renseignée",
    highlight: [c.jour, creneauDate(c)].filter(Boolean).join(" ") + ` · ${c.debut} – ${c.fin}`,
    lines: [
      [c.classe && `Classe ${c.classe}`, c.salle].filter(Boolean).join(" · ") || "Classe non renseignée",
      ...(c.commentaire ? [c.commentaire] : []),
    ],
    badge: c.actif ? undefined : { label: "Inactif", tone: "slate" },
    onPress: () => open(c),
    actions: [
      { icon: "eye-outline", label: "Voir", onPress: () => open(c) },
      { icon: "trash-outline", label: "Supprimer", tone: "danger", onPress: () => remove(c) },
    ],
  }));

  return (
    <PedagogyList
      title="Emploi du temps"
      summary={status === "loading" ? "Chargement…" : `${items.length} créneau${items.length > 1 ? "x" : ""} affiché${plural(items.length)}`}
      items={items}
      icon="calendar-outline"
      searchPlaceholder="Rechercher par matière, classe, jour…"
      emptyLabel="Aucun créneau trouvé."
      addLabel="Nouveau créneau"
      onAdd={() => router.push(href("nouveau-creneau"))}
      status={status}
      onRetry={retry}
      errorMessage={error}
      refreshing={refreshing}
      onRefresh={refresh}
    />
  );
}
