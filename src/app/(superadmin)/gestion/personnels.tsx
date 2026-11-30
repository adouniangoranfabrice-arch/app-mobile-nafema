import { getMe } from "@/api/auth";
import { getPersonnels } from "@/api/personnels";
import PedagogyList from "@/components/gestion/PedagogyList";
import { useApiList } from "@/hooks/use-api-list";
import { useGestion } from "@/hooks/use-gestion";
import { ofSchool } from "@/utils/school";
import { initials } from "@/utils/text";
import { useRouter, useSegments } from "expo-router";

const plural = (n: number) => (n > 1 ? "s" : "");

/** Personnels : GET /personnels (matricule, nom, profession, grade, spécialité, téléphone, statut) */
export default function Personnels() {
  const router = useRouter();
  const { href } = useGestion();
  const adminSchool = useSegments()[0] === "(adminschool)";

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
      onPress: () => router.push(href("personnel-detail", { public_key: p.public_key, name: p.name })),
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
