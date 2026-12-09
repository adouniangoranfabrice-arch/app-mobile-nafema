import {
  Abonnement,
  createAbonnement,
  deleteAbonnement,
  getAbonnements,
  isActif,
  statutLabel,
  updateAbonnement,
} from "@/api/abonnements";
import { apiErrorMessage } from "@/api/client";
import AddAbonnementModal from "@/components/gestion/AddAbonnementModal";
import PedagogyList from "@/components/gestion/PedagogyList";
import { showToast } from "@/components/ui/Toast";
import { fcfa } from "@/data/finances";
import { useApiList } from "@/hooks/use-api-list";
import { useGestion } from "@/hooks/use-gestion";
import { confirmDelete } from "@/utils/confirm";
import { formatDate, ymd } from "@/utils/dates";
import { useLocalSearchParams, useRouter, useSegments } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

const plural = (n: number) => (n > 1 ? "s" : "");

/** « 2026-12-09 » → « 9 déc. 2026 » ; un format inattendu reste tel quel */
const day = (v: string) => {
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? formatDate(ymd(+m[1], +m[2], +m[3])) : v || "—";
};

/**
 * Abonnements des établissements (GET /abonnements).
 * Sans filtre (super admin) : tous ; filtre « actifs » ou « expires » (liens de l’admin école).
 */
export default function AbonnementsScreen() {
  const router = useRouter();
  const { href } = useGestion();
  const { filtre } = useLocalSearchParams<{ filtre?: string }>();
  // Seul le super admin crée un abonnement (pour n’importe quel établissement)
  const superAdmin = useSegments()[0] === "(superadmin)";
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Abonnement | null>(null);
  const expires = filtre === "expires";
  const actifsOnly = filtre === "actifs";
  const { items: abonnements, status, refreshing, error, retry, refresh } = useApiList(getAbonnements, {
    reloadOnFocus: true,
  });

  const open = (a: Abonnement) =>
    router.push(href("abonnement-detail", { public_key: a.public_key, name: a.etab_name }));

  const remove = (a: Abonnement) =>
    confirmDelete("Supprimer cet abonnement ?", `${a.etab_name} · ${a.plan_name}`, async () => {
      try {
        showToast(await deleteAbonnement(a.public_key));
        refresh();
      } catch (e) {
        showToast(apiErrorMessage(e), "error");
      }
    });

  const items = abonnements
    .filter((a) => (expires ? !isActif(a) : actifsOnly ? isActif(a) : true))
    // Les plus proches de leur fin d'abord
    .sort((a, b) => a.fin.localeCompare(b.fin))
    .map((a) => ({
      id: a.public_key,
      title: a.etab_name || "Établissement inconnu",
      highlight: `${a.plan_name || "Plan inconnu"} · ${a.montant > 0 ? fcfa(a.montant) : "0 FCFA"}`,
      lines: [
        `Du ${day(a.debut)} au ${day(a.fin)}`,
        ...(a.reference_paiement ? [`Paiement : ${a.reference_paiement}`] : []),
      ],
      badge: isActif(a)
        ? { label: "Actif", tone: "green" as const }
        : { label: statutLabel(a), tone: "slate" as const },
      onPress: () => open(a),
      actions: [
        { icon: "eye-outline" as const, label: "Voir", onPress: () => open(a) },
        ...(superAdmin
          ? [{ icon: "create-outline" as const, label: "Modifier", tone: "primary" as const, onPress: () => setEditing(a) }]
          : []),
        { icon: "trash-outline" as const, label: "Supprimer", tone: "danger" as const, onPress: () => remove(a) },
      ],
    }));

  return (
    <View className="flex-1">
    <PedagogyList
      title={expires ? "Abonnements expirés" : actifsOnly ? "Abonnements actifs" : "Abonnements"}
      summary={
        status === "loading"
          ? "Chargement…"
          : `${items.length} abonnement${plural(items.length)} affiché${plural(items.length)}`
      }
      items={items}
      icon="repeat-outline"
      searchPlaceholder="Rechercher un établissement, un plan"
      emptyLabel={expires ? "Aucun abonnement expiré." : actifsOnly ? "Aucun abonnement actif." : "Aucun abonnement enregistré."}
      status={status}
      onRetry={retry}
      errorMessage={error}
      refreshing={refreshing}
      onRefresh={refresh}
      addLabel={superAdmin ? "Nouvel abonnement" : undefined}
      onAdd={superAdmin ? () => setAdding(true) : undefined}
    />

    <AddAbonnementModal
      visible={adding || editing !== null}
      abonnement={editing}
      onClose={() => {
        setAdding(false);
        setEditing(null);
      }}
      onSave={async (input) => {
        const message = await createAbonnement(input);
        refresh();
        return message;
      }}
      onUpdate={async (publicKey, input) => {
        const message = await updateAbonnement(publicKey, input);
        refresh();
        return message;
      }}
    />
    </View>
  );
}
