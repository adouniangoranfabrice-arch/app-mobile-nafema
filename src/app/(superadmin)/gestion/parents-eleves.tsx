import { apiErrorMessage } from "@/api/client";
import { deleteParentEleve, getParentsEleves, lienLabel, ParentEleve } from "@/api/parents";
import PedagogyList from "@/components/gestion/PedagogyList";
import { getMe } from "@/api/auth";
import { useApiList } from "@/hooks/use-api-list";
import { showToast } from "@/components/ui/Toast";
import { useGestion } from "@/hooks/use-gestion";
import { confirmDelete } from "@/utils/confirm";
import { useRouter, useSegments } from "expo-router";
import { initials } from "@/utils/text";

const plural = (n: number) => (n > 1 ? "s" : "");

/** Parents - Élèves : GET /parents-eleves (parent, élève, lien de parenté, responsable financier, contact d'urgence) */
export default function ParentsEleves() {
  const router = useRouter();
  const { href, canEdit } = useGestion();
  const adminSchool = useSegments()[0] === "(adminschool)";
  const { items: links, status, refreshing, error, retry, refresh } = useApiList(async () => {
    // Admin école : la liste est ramenée à l'établissement du compte
    const school = adminSchool ? ((await getMe().catch(() => null))?.etablissement ?? null) : null;
    return getParentsEleves(school);
  }, { reloadOnFocus: true });

  const open = (l: ParentEleve) =>
    router.push(href("parent-eleve-detail", { public_key: l.public_key, name: l.parent_name }));

  const remove = (l: ParentEleve) =>
    confirmDelete(
      "Supprimer cette association ?",
      `${l.parent_name || "Parent"} · ${lienLabel(l.lien)} de ${l.eleve_name || "élève"}`,
      async () => {
        try {
          showToast(await deleteParentEleve(l.public_key));
          refresh();
        } catch (e) {
          showToast(apiErrorMessage(e), "error");
        }
      },
    );

  const items = [...links]
    .sort((a, b) => a.parent_name.localeCompare(b.parent_name, "fr"))
    .map((l) => ({
      id: l.public_key || `${l.parent_name}-${l.eleve_name}`,
      title: l.parent_name || "Parent sans nom",
      initials: initials(l.parent_name),
      highlight: `${lienLabel(l.lien)} de ${l.eleve_name || "élève sans nom"}`,
      lines: [
        ...(l.matricule ? [`Matricule : ${l.matricule}`] : []),
        ...(l.profession ? [l.profession] : []),
      ],
      badge: { label: lienLabel(l.lien), tone: "blue" as const },
      tags: [
        {
          label: `Resp. financier : ${l.payeur ? "Oui" : "Non"}`,
          tone: l.payeur ? ("green" as const) : ("slate" as const),
        },
        {
          label: `Contact urgence : ${l.contact_urgent ? "Oui" : "Non"}`,
          tone: l.contact_urgent ? ("amber" as const) : ("slate" as const),
        },
      ],
      onPress: () => open(l),
      // Comme sur le site : voir, supprimer
      actions: [
        { icon: "eye-outline" as const, label: "Voir", onPress: () => open(l) },
        ...(canEdit
          ? [{ icon: "trash-outline" as const, label: "Supprimer", tone: "danger" as const, onPress: () => remove(l) }]
          : []),
      ],
    }));

  return (
    <PedagogyList
      title="Parents - Élèves"
      summary={
        status === "loading"
          ? "Chargement…"
          : `${items.length} association${plural(items.length)} affichée${plural(items.length)}`
      }
      items={items}
      icon="people-outline"
      searchPlaceholder="Rechercher par nom ou lien…"
      emptyLabel="Aucune association parent - élève."
      status={status}
      onRetry={retry}
      errorMessage={error}
      refreshing={refreshing}
      onRefresh={refresh}
    />
  );
}
