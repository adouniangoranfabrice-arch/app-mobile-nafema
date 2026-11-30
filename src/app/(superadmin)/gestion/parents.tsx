import { getParents } from "@/api/parents";
import PedagogyList from "@/components/gestion/PedagogyList";
import { getMe } from "@/api/auth";
import { useApiList } from "@/hooks/use-api-list";
import { useSegments } from "expo-router";
import { initials } from "@/utils/text";

const plural = (n: number) => (n > 1 ? "s" : "");

/** Parents : GET /parents (nom, e-mail, profession, téléphone secondaire, établissement) */
export default function Parents() {
  const adminSchool = useSegments()[0] === "(adminschool)";
  const { items: parents, status, refreshing, error, retry, refresh } = useApiList(async () => {
    // Admin école : la liste est ramenée à l'établissement du compte
    const school = adminSchool ? ((await getMe().catch(() => null))?.etablissement ?? null) : null;
    return getParents(school);
  });

  const items = [...parents]
    .sort((a, b) => a.name.localeCompare(b.name, "fr"))
    .map((p) => ({
      id: p.public_key || p.name,
      title: p.name || "Parent sans nom",
      initials: initials(p.name),
      highlight: p.profession || "Profession non renseignée",
      // Comme les colonnes du site : Email, Tél. secondaire (« — » si vide), puis les enfants
      lines: [
        `E-mail : ${p.email || "—"}`,
        `Tél. secondaire : ${p.phone2 || "—"}`,
        ...(p.phone ? [`Téléphone : ${p.phone}`] : []),
        ...(p.eleves.length
          ? [`${p.eleves.length > 1 ? "Enfants" : "Enfant"} : ${p.eleves.join(", ")}`]
          : []),
      ],
      tags: p.etab_name ? [{ label: p.etab_name, tone: "slate" as const }] : [],
    }));

  return (
    <PedagogyList
      title="Parents"
      summary={
        status === "loading"
          ? "Chargement…"
          : `${items.length} parent${plural(items.length)} affiché${plural(items.length)}`
      }
      items={items}
      icon="person-outline"
      searchPlaceholder="Rechercher un parent, un enfant, une profession…"
      emptyLabel="Aucun parent enregistré."
      status={status}
      onRetry={retry}
      errorMessage={error}
      refreshing={refreshing}
      onRefresh={refresh}
    />
  );
}
