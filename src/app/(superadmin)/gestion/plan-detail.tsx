import { apiErrorMessage } from "@/api/client";
import { deletePlan, getPlan, getPlans, moduleLabel, Plan, updatePlan } from "@/api/plans";
import EditPlanModal from "@/components/gestion/EditPlanModal";
import ActionButton from "@/components/ui/ActionButton";
import FixedHeader from "@/components/ui/FixedHeader";
import { SkeletonInfo } from "@/components/ui/Skeleton";
import { showToast } from "@/components/ui/Toast";
import { fcfa } from "@/data/finances";
import { useTheme } from "@/theme/theme";
import { confirmDelete } from "@/utils/confirm";
import { fmt } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

const plural = (n: number) => (n > 1 ? "s" : "");

/** Un plan : GET /plans/{plan}, sinon la liste des plans */
async function loadPlan(publicKey: string) {
  try {
    return await getPlan(publicKey);
  } catch (error) {
    const found = (await getPlans()).find((p) => p.public_key === publicKey);
    if (found) return found;
    throw error;
  }
}

/** Fiche d'un plan d'abonnement : voir, modifier, supprimer */
export default function PlanDetail() {
  const router = useRouter();
  const { colors } = useTheme();
  const { public_key, name } = useLocalSearchParams<{ public_key: string; name?: string }>();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [status, setStatus] = useState<"loading" | "refreshing" | "idle" | "failed">("loading");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  const load = useCallback(
    async (next: "loading" | "refreshing") => {
      setStatus(next);
      try {
        setPlan(await loadPlan(public_key));
        setStatus("idle");
      } catch (e) {
        setError(apiErrorMessage(e));
        setStatus("failed");
      }
    },
    [public_key],
  );

  useEffect(() => {
    load("loading");
  }, [load]);

  const remove = () =>
    plan &&
    confirmDelete("Supprimer ce plan ?", `${plan.name} (${plan.code})`, async () => {
      try {
        showToast(await deletePlan(plan.public_key));
        router.back();
      } catch (e) {
        showToast(apiErrorMessage(e), "error");
      }
    });

  return (
    <View className="flex-1 bg-page">
      <StatusBar style="auto" />

      <FixedHeader>
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Retour"
            className="h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm active:opacity-80"
          >
            <Ionicons name="chevron-back" size={22} color={colors.icon} />
          </Pressable>
          <Text className="flex-1 font-inter-bold text-[20px] leading-8 text-ink">Fiche du plan</Text>
        </View>
      </FixedHeader>

      <ScrollView
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={status === "refreshing"}
            onRefresh={() => load("refreshing")}
            tintColor="#2B5EA8"
            colors={["#2B5EA8"]}
          />
        }
      >
        <View className="w-full max-w-[640px] gap-4 self-center px-5">
          {/* Carte principale */}
          <View className="rounded-3xl bg-primary p-5">
            <View className="flex-row items-center gap-3.5">
              <View className="h-14 w-14 items-center justify-center rounded-2xl bg-white/15">
                <Ionicons name="clipboard-outline" size={26} color="#FFE600" />
              </View>
              <View className="flex-1">
                <Text numberOfLines={2} className="font-inter-bold text-[20px] leading-6 text-white">
                  {plan?.name || name || "Plan"}
                </Text>
                <Text numberOfLines={1} className="font-inter text-[13px] text-white/70">
                  {plan ? [plan.code, plan.prix > 0 ? fcfa(plan.prix) : "Gratuit"].filter(Boolean).join(" · ") : "Chargement…"}
                </Text>
              </View>
              {plan && (
                <View className={`rounded-full px-3 py-1 ${plan.actif ? "bg-green-100" : "bg-white/20"}`}>
                  <Text className={`font-inter-semibold text-xs ${plan.actif ? "text-green-700" : "text-white"}`}>
                    {plan.actif ? "Actif" : "Inactif"}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {status === "loading" ? (
            <SkeletonInfo rows={5} />
          ) : !plan ? (
            <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
              <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">Impossible de charger ce plan</Text>
              {!!error && <Text className="text-center font-inter text-xs text-muted">{error}</Text>}
              <Pressable onPress={() => load("loading")} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Group title="Tarif">
                <InfoRow icon="barcode-outline" label="Code" value={plan.code || "—"} />
                <InfoRow icon="pricetag-outline" label="Nom" value={plan.name || "—"} bordered />
                <InfoRow icon="cash-outline" label="Prix" value={plan.prix > 0 ? fcfa(plan.prix) : "Gratuit"} bordered />
                <InfoRow
                  icon="calendar-outline"
                  label="Validité"
                  value={plan.validite ? `${plan.validite} jour${plural(plan.validite)}` : "—"}
                  bordered
                />
                <InfoRow
                  icon="people-outline"
                  label="Max. élèves"
                  value={plan.max_eleves ? fmt(plan.max_eleves) : "Illimité"}
                  bordered
                />
                <InfoRow
                  icon="git-commit-outline"
                  label="Version"
                  value={plan.version !== null ? String(plan.version) : "—"}
                  bordered
                />
              </Group>

              <Group title={`Modules (${plan.modules.length})`}>
                {plan.modules.length === 0 ? (
                  <Text className="py-4 font-inter text-[13px] text-muted">Aucun module.</Text>
                ) : (
                  <View className="flex-row flex-wrap gap-2 py-4">
                    {plan.modules.map((m) => (
                      <View key={m} className="flex-row items-center gap-1.5 rounded-full bg-soft px-3 py-1.5">
                        <Ionicons name="checkmark-circle" size={14} color={colors.icon} />
                        <Text className="font-inter-semibold text-[13px] text-primary">{moduleLabel(m)}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </Group>

              <View className="gap-3">
                <ActionButton
                  icon="create-outline"
                  label="Modifier ce plan"
                  variant="primary"
                  className="w-full"
                  onPress={() => setEditing(true)}
                />
                <ActionButton
                  icon="trash-outline"
                  label="Supprimer ce plan"
                  variant="danger"
                  className="w-full"
                  onPress={remove}
                />
              </View>
            </>
          )}
        </View>
      </ScrollView>

      <EditPlanModal
        visible={editing && !!plan}
        plan={plan}
        onClose={() => setEditing(false)}
        onSave={async (publicKey, input) => {
          const message = await updatePlan(publicKey ?? public_key, input);
          load("refreshing");
          return message;
        }}
      />
    </View>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="font-inter-bold text-[12px] uppercase tracking-wider text-primary">{title}</Text>
      <View className="rounded-3xl bg-white px-4 shadow-sm">{children}</View>
    </View>
  );
}

function InfoRow({ icon, label, value, bordered }: { icon: IconName; label: string; value: string; bordered?: boolean }) {
  return (
    <View className={`flex-row items-center gap-3 py-3.5 ${bordered ? "border-t border-line" : ""}`}>
      <View className="h-9 w-9 items-center justify-center rounded-xl bg-soft">
        <Ionicons name={icon} size={18} color="#2B5EA8" />
      </View>
      <Text className="flex-1 font-inter text-[13px] text-muted">{label}</Text>
      <Text className="max-w-[55%] text-right font-inter-semibold text-[15px] text-ink">{value}</Text>
    </View>
  );
}
