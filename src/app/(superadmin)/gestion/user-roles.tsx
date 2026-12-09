import { getUtilisateurs, Utilisateur, utilisateurKey } from "@/api/utilisateurs";
import PedagogyList from "@/components/gestion/PedagogyList";
import { useApiList } from "@/hooks/use-api-list";
import type { Tone } from "@/organisation/types";
import { initials } from "@/utils/text";

const plural = (n: number) => (n > 1 ? "s" : "");

/** Les rôles d'un utilisateur, d'après GET /utilisateurs */
function rolesOf(u: Utilisateur): { label: string; tone: Tone }[] {
  const roles: { label: string; tone: Tone }[] = [];
  if (u.roles?.super_admin) roles.push({ label: "Super admin", tone: "purple" });
  if (u.roles?.personnel) roles.push({ label: "Personnel", tone: "blue" });
  if (u.roles?.parent) roles.push({ label: "Parent", tone: "green" });
  return roles;
}

/** User-Roles : chaque utilisateur et ses rôles */
export default function UserRoles() {
  const { items: users, status, refreshing, error, retry, refresh } = useApiList(getUtilisateurs);

  const items = [...users]
    .sort((a, b) => (a.full_name || "").localeCompare(b.full_name || "", "fr"))
    .map((u) => {
      const roles = rolesOf(u);
      return {
        id: utilisateurKey(u),
        title: u.full_name || [u.name, u.firstname].filter(Boolean).join(" ") || "Utilisateur sans nom",
        initials: initials(u.full_name || `${u.firstname} ${u.name}`),
        highlight: roles.length > 0 ? roles.map((r) => r.label).join(" · ") : "Aucun rôle",
        lines: [u.etablissement?.name ?? "Aucun établissement", ...(u.phone ? [u.phone] : [])],
        tags: roles,
      };
    });

  return (
    <PedagogyList
      title="User-Roles"
      summary={
        status === "loading"
          ? "Chargement…"
          : `${items.length} utilisateur${plural(items.length)} affiché${plural(items.length)}`
      }
      items={items}
      icon="person-outline"
      searchPlaceholder="Rechercher un utilisateur, un rôle, un établissement"
      emptyLabel="Aucun utilisateur."
      status={status}
      onRetry={retry}
      errorMessage={error}
      refreshing={refreshing}
      onRefresh={refresh}
    />
  );
}
