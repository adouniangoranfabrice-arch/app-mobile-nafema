import { Abonnement, deleteAbonnement, getAbonnement, isActif, statutLabel, updateAbonnement } from "@/api/abonnements";
import { apiErrorMessage } from "@/api/client";
import AddAbonnementModal from "@/components/gestion/AddAbonnementModal";
import ActionButton from "@/components/ui/ActionButton";
import FixedHeader from "@/components/ui/FixedHeader";
import { SkeletonInfo } from "@/components/ui/Skeleton";
import { showToast } from "@/components/ui/Toast";
import { fcfa } from "@/data/finances";
import { useTheme } from "@/theme/theme";
import { confirmDelete } from "@/utils/confirm";
import { formatDate, ymd } from "@/utils/dates";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

const day = (v: string) => {
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? formatDate(ymd(+m[1], +m[2], +m[3])) : v || "—";
};

/** Jours restants avant la fin (négatif : terminé depuis) */
const daysLeft = (fin: string) => {
  const m = fin.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const end = ymd(+m[1], +m[2], +m[3]).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((end - today) / 86400000);
};

/** Fiche d'un abonnement */
export default function AbonnementDetail() {
  const router = useRouter();
  const { colors } = useTheme();
  const { public_key, name } = useLocalSearchParams<{ public_key: string; name?: string }>();
  const [a, setA] = useState<Abonnement | null>(null);
  const [status, setStatus] = useState<"loading" | "refreshing" | "idle" | "failed">("loading");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  // Seul le super admin modifie un abonnement
  const superAdmin = useSegments()[0] === "(superadmin)";

  const load = useCallback(
    async (next: "loading" | "refreshing") => {
      setStatus(next);
      try {
        setA(await getAbonnement(public_key));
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
    a &&
    confirmDelete("Supprimer cet abonnement ?", `${a.etab_name} · ${a.plan_name}`, async () => {
      try {
        showToast(await deleteAbonnement(a.public_key));
        router.back();
      } catch (e) {
        showToast(apiErrorMessage(e), "error");
      }
    });

  const left = a ? daysLeft(a.fin) : null;
  const actif = a ? isActif(a) : false;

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
          <Text className="flex-1 font-inter-bold text-[20px] leading-8 text-ink">Fiche de l&apos;abonnement</Text>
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
          <View className="rounded-3xl bg-primary p-5">
            <View className="flex-row items-center gap-3.5">
              <View className="h-14 w-14 items-center justify-center rounded-2xl bg-white/15">
                <Ionicons name="repeat-outline" size={26} color="#FFE600" />
              </View>
              <View className="flex-1">
                <Text numberOfLines={2} className="font-inter-bold text-[20px] leading-6 text-white">
                  {a?.etab_name || name || "Abonnement"}
                </Text>
                <Text numberOfLines={1} className="font-inter text-[13px] text-white/70">
                  {a ? [a.plan_name, a.plan_code].filter(Boolean).join(" · ") : "Chargement…"}
                </Text>
              </View>
              {a && (
                <View className={`rounded-full px-3 py-1 ${actif ? "bg-green-100" : "bg-white/20"}`}>
                  <Text className={`font-inter-semibold text-xs ${actif ? "text-green-700" : "text-white"}`}>
                    {statutLabel(a)}
                  </Text>
                </View>
              )}
            </View>
            {a && left !== null && (
              <Text className="mt-3 font-inter text-[13px] text-white">
                {left > 0
                  ? `Se termine dans ${left} jour${left > 1 ? "s" : ""}`
                  : left === 0
                    ? "Se termine aujourd'hui"
                    : `Terminé depuis ${-left} jour${-left > 1 ? "s" : ""}`}
              </Text>
            )}
          </View>

          {status === "loading" ? (
            <SkeletonInfo rows={5} />
          ) : !a ? (
            <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
              <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">
                Impossible de charger cet abonnement
              </Text>
              {!!error && <Text className="text-center font-inter text-xs text-muted">{error}</Text>}
              <Pressable onPress={() => load("loading")} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Group title="Abonnement">
                <InfoRow icon="business-outline" label="Établissement" value={a.etab_name || "—"} />
                <InfoRow icon="clipboard-outline" label="Plan" value={a.plan_name || "—"} bordered />
                <InfoRow icon="calendar-outline" label="Début" value={day(a.debut)} bordered />
                <InfoRow icon="calendar-number-outline" label="Fin" value={day(a.fin)} bordered />
                <InfoRow icon="cash-outline" label="Montant" value={fcfa(a.montant)} bordered />
                <InfoRow icon="pulse-outline" label="Statut" value={statutLabel(a)} bordered />
              </Group>

              <Group title="Paiement">
                <InfoRow icon="document-text-outline" label="Référence" value={a.reference || "—"} />
                <InfoRow icon="card-outline" label="Référence de paiement" value={a.reference_paiement || "—"} bordered />
              </Group>

              {superAdmin && (
                <ActionButton
                  icon="create-outline"
                  label="Modifier cet abonnement"
                  variant="primary"
                  className="w-full"
                  onPress={() => setEditing(true)}
                />
              )}
              <ActionButton
                icon="trash-outline"
                label="Supprimer cet abonnement"
                variant="danger"
                className="w-full"
                onPress={remove}
              />
            </>
          )}
        </View>
      </ScrollView>

      <AddAbonnementModal
        visible={editing && !!a}
        abonnement={a}
        onClose={() => setEditing(false)}
        onUpdate={async (publicKey, input) => {
          const message = await updateAbonnement(publicKey, input);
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
