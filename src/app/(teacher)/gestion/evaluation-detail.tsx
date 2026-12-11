import { apiErrorMessage } from "@/api/client";
import { deleteEvaluation, getEvaluation, updateEvaluation } from "@/api/evaluations";
import EditEvaluationModal from "@/components/gestion/EditEvaluationModal";
import ActionButton from "@/components/ui/ActionButton";
import FixedHeader from "@/components/ui/FixedHeader";
import { SkeletonInfo } from "@/components/ui/Skeleton";
import { showToast } from "@/components/ui/Toast";
import { useEvaluations } from "@/context/EvaluationsContext";
import { Evaluation, isUpcoming } from "@/data/evaluations";
import { useTheme } from "@/theme/theme";
import { confirmDelete } from "@/utils/confirm";
import { formatDate } from "@/utils/dates";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

/** 20 → « 20 », 1.5 → « 1,5 » */
const num = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

/** Fiche d'une évaluation : GET /evaluations/{evaluation} (sinon la liste), avec modifier et supprimer */
export default function EvaluationDetail() {
  const router = useRouter();
  const { colors } = useTheme();
  const { evaluations, refresh } = useEvaluations();
  const { public_key } = useLocalSearchParams<{ public_key: string }>();
  // Affichage immédiat depuis la liste, puis la version du serveur
  const [e, setE] = useState<Evaluation | null>(evaluations.find((x) => x.id === public_key) ?? null);
  const [status, setStatus] = useState<"loading" | "refreshing" | "idle" | "failed">(e ? "refreshing" : "loading");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  const load = useCallback(
    async (next: "loading" | "refreshing") => {
      setStatus(next);
      try {
        const fresh = await getEvaluation(public_key);
        if (fresh.titre || fresh.matiere) setE(fresh);
        setStatus("idle");
      } catch (err) {
        setError(apiErrorMessage(err));
        setStatus("failed");
      }
    },
    [public_key],
  );

  useEffect(() => {
    load(e ? "refreshing" : "loading");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chargé une fois, à l'ouverture
  }, [load]);

  const remove = () =>
    e &&
    confirmDelete("Supprimer cette évaluation ?", [e.titre, e.classe_name].filter(Boolean).join(" · "), async () => {
      try {
        showToast(await deleteEvaluation(e.id));
        refresh();
        router.back();
      } catch (err) {
        showToast(apiErrorMessage(err), "error");
      }
    });

  const validDate = e && !Number.isNaN(e.date.getTime());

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
          <Text className="flex-1 font-inter-bold text-[20px] leading-8 text-ink">Fiche de l'évaluation</Text>
        </View>
      </FixedHeader>

      <ScrollView
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={status === "refreshing" && !!e}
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
                <Ionicons name="checkmark-done-outline" size={26} color="#FFE600" />
              </View>
              <View className="flex-1">
                <Text numberOfLines={2} className="font-inter-bold text-[20px] leading-6 text-white">
                  {e?.titre || "Évaluation"}
                </Text>
                <Text numberOfLines={1} className="font-inter text-[13px] text-white/70">
                  {e ? [e.classe_name, e.matiere].filter(Boolean).join(" · ") || "—" : "Chargement…"}
                </Text>
              </View>
            </View>
          </View>

          {status === "loading" && !e ? (
            <SkeletonInfo rows={6} />
          ) : !e ? (
            <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
              <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">
                Impossible de charger cette évaluation
              </Text>
              {!!error && <Text className="text-center font-inter text-xs text-muted">{error}</Text>}
              <Pressable onPress={() => load("loading")} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Group title="Évaluation">
                <InfoRow icon="text-outline" label="Titre" value={e.titre || "—"} />
                <InfoRow icon="layers-outline" label="Type" value={e.type || "—"} bordered />
                <InfoRow
                  icon="calendar-outline"
                  label="Date"
                  value={validDate ? formatDate(e.date) : "—"}
                  bordered
                />
                <InfoRow icon="time-outline" label="Période" value={e.periode || "—"} bordered />
                <InfoRow
                  icon="flag-outline"
                  label="Statut"
                  value={`${validDate ? (isUpcoming(e) ? "À venir" : "Passée") : "—"}${e.locked ? " · Verrouillée" : ""}`}
                  bordered
                />
              </Group>

              <Group title="Enseignement">
                <InfoRow icon="people-outline" label="Classe" value={e.classe_name || "—"} />
                <InfoRow icon="book-outline" label="Matière" value={e.matiere || "—"} bordered />
                <InfoRow icon="ribbon-outline" label="Note sur" value={num(e.bareme)} bordered />
                <InfoRow icon="calculator-outline" label="Coefficient" value={num(e.coefficient)} bordered />
              </Group>

              {/* Une évaluation verrouillée ne se modifie plus */}
              {!e.locked && (
                <View className="flex-row gap-3">
                  <ActionButton
                    icon="create-outline"
                    label="Modifier"
                    variant="primary"
                    className="flex-1"
                    onPress={() => setEditing(true)}
                  />
                  <ActionButton icon="trash-outline" label="Supprimer" variant="danger" className="flex-1" onPress={remove} />
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      <EditEvaluationModal
        visible={editing}
        evaluation={e}
        onClose={() => setEditing(false)}
        onSave={async (key, input) => {
          const message = await updateEvaluation(key, input);
          refresh();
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
