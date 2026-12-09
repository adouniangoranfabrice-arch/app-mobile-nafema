import { apiErrorMessage } from "@/api/client";
import { createPlan, deletePlan, getPlans, moduleLabel, Plan, updatePlan } from "@/api/plans";
import EditPlanModal from "@/components/gestion/EditPlanModal";
import PedagogyList from "@/components/gestion/PedagogyList";
import { showToast } from "@/components/ui/Toast";
import { fcfa } from "@/data/finances";
import { useApiList } from "@/hooks/use-api-list";
import { useGestion } from "@/hooks/use-gestion";
import { confirmDelete } from "@/utils/confirm";
import { fmt } from "@/utils/text";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

const plural = (n: number) => (n > 1 ? "s" : "");

/** Plans d'abonnement à NAFEMA : GET /plans, avec voir / modifier / supprimer */
export default function PlansScreen() {
  const router = useRouter();
  const { href } = useGestion();
  // Retour de la fiche (plan modifié ou supprimé) : la liste se recharge discrètement
  const { items: plans, status, refreshing, error, retry, refresh } = useApiList(getPlans, { reloadOnFocus: true });
  // Formulaire : null fermé, "new" nouveau plan, sinon le plan à modifier
  const [form, setForm] = useState<Plan | "new" | null>(null);

  const open = (p: Plan) => router.push(href("plan-detail", { public_key: p.public_key, name: p.name }));

  const remove = (p: Plan) =>
    confirmDelete("Supprimer ce plan ?", `${p.name} (${p.code})`, async () => {
      try {
        showToast(await deletePlan(p.public_key));
        refresh();
      } catch (e) {
        showToast(apiErrorMessage(e), "error");
      }
    });

  const items = plans.map((p) => ({
    id: p.public_key || p.code,
    title: p.name || p.code || "Plan sans nom",
    // « 45 000 FCFA / 30 jours » ; gratuit : « Gratuit / 30 jours »
    highlight: [p.prix > 0 ? fcfa(p.prix) : "Gratuit", p.validite ? `${p.validite} jour${plural(p.validite)}` : ""]
      .filter(Boolean)
      .join(" / "),
    lines: [
      p.max_eleves ? `Jusqu'à ${fmt(p.max_eleves)} élèves` : "Élèves illimités",
      [p.code && `Code : ${p.code}`, p.version !== null && `Version ${p.version}`].filter(Boolean).join(" · "),
    ].filter(Boolean),
    tags: p.modules.map((m) => ({ label: moduleLabel(m), tone: "blue" as const })),
    badge: p.actif ? { label: "Actif", tone: "green" as const } : { label: "Inactif", tone: "slate" as const },
    onPress: () => open(p),
    // Comme sur le site : voir, modifier, supprimer
    actions: [
      { icon: "eye-outline" as const, label: "Voir", onPress: () => open(p) },
      { icon: "create-outline" as const, label: "Modifier", tone: "primary" as const, onPress: () => setForm(p) },
      { icon: "trash-outline" as const, label: "Supprimer", tone: "danger" as const, onPress: () => remove(p) },
    ],
  }));

  return (
    <View className="flex-1">
      <PedagogyList
        title="Plans"
        summary={
          status === "loading" ? "Chargement…" : `${items.length} plan${plural(items.length)} affiché${plural(items.length)}`
        }
        items={items}
        icon="clipboard-outline"
        searchPlaceholder="Rechercher un plan, un code, un module"
        emptyLabel="Aucun plan enregistré."
        status={status}
        onRetry={retry}
        errorMessage={error}
        refreshing={refreshing}
        onRefresh={refresh}
        addLabel="Nouveau plan"
        onAdd={() => setForm("new")}
      />

      <EditPlanModal
        visible={form !== null}
        plan={form === "new" ? null : form}
        onClose={() => setForm(null)}
        onSave={async (publicKey, input) => {
          const message = publicKey ? await updatePlan(publicKey, input) : await createPlan(input);
          refresh();
          return message;
        }}
      />
    </View>
  );
}
