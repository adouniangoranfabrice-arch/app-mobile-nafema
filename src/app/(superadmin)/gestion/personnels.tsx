import { getMe } from "@/api/auth";
import { apiErrorMessage } from "@/api/client";
import { deletePersonnel, getPersonnels, Personnel } from "@/api/personnels";
import PedagogyList from "@/components/gestion/PedagogyList";
import { showToast } from "@/components/ui/Toast";
import { useApiList } from "@/hooks/use-api-list";
import { useGestion } from "@/hooks/use-gestion";
import { confirmDelete } from "@/utils/confirm";
import { ofSchool } from "@/utils/school";
import { initials } from "@/utils/text";
import { useRouter, useSegments } from "expo-router";

const plural = (n: number) => (n > 1 ? "s" : "");

/** Personnels : GET /personnels (matricule, nom, profession, grade, spécialité, téléphone, statut) */
export default function Personnels() {
  const router = useRouter();
  const { href, canEdit } = useGestion();
  // Admin école et censeur : les personnels de leur établissement
  const adminSchool = ["(adminschool)", "(censeur)"].includes(useSegments()[0]);

  // Retour du formulaire « Nouveau personnel » : la liste se recharge discrètement
  const { items: personnels, status, refreshing, error, retry, refresh } = useApiList(
    async () => {
      const list = await getPersonnels();
      if (!adminSchool) return list;
      const me = await getMe().catch(() => null);
      return ofSchool(list, me?.etablissement ?? null);
    },
    { reloadOnFocus: true },
  );

  const open = (p: Personnel) => router.push(href("personnel-detail", { public_key: p.public_key, name: p.name }));

  const remove = (p: Personnel) =>
    confirmDelete("Supprimer ce membre du personnel ?", [p.name, p.profession].filter(Boolean).join(" · "), async () => {
      try {
        showToast(await deletePersonnel(p.public_key));
        refresh();
      } catch (e) {
        showToast(apiErrorMessage(e), "error");
      }
    });

  const items = [...personnels]
    .sort((a, b) => a.name.localeCompare(b.name, "fr"))
    .map((p) => ({
      id: p.public_key || p.name,
      title: p.name || "Personnel sans nom",
      initials: initials(p.name),
      highlight: p.profession || "Profession non renseignée",
      // Les colonnes du site, « — » si vide
      lines: [
        `Matricule : ${p.matricule || "—"}`,
        `Grade : ${p.grade || "—"} · Spécialité : ${p.speciality || "—"}`,
        `Téléphone : ${p.phone || "—"}`,
      ],
      onPress: () => open(p),
      // Comme sur le site : voir, supprimer
      actions: [
        { icon: "eye-outline" as const, label: "Voir", onPress: () => open(p) },
        ...(canEdit
          ? [{ icon: "trash-outline" as const, label: "Supprimer", tone: "danger" as const, onPress: () => remove(p) }]
          : []),
      ],
      badge: p.active
        ? { label: "Actif", tone: "green" as const }
        : { label: "Inactif", tone: "slate" as const },
    }));

  return (
    <PedagogyList
      title="Personnels"
      summary={
        status === "loading"
          ? "Chargement…"
          : `${items.length} personnel${plural(items.length)} affiché${plural(items.length)}`
      }
      items={items}
      icon="briefcase-outline"
      searchPlaceholder="Rechercher par nom, matricule ou profession…"
      emptyLabel="Aucun personnel enregistré."
      addLabel="Nouveau personnel"
      onAdd={() => router.push(href("nouveau-personnel"))}
      status={status}
      onRetry={retry}
      errorMessage={error}
      refreshing={refreshing}
      onRefresh={refresh}
    />
  );
}
