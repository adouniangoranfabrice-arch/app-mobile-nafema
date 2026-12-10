import { apiErrorMessage } from "@/api/client";
import { deleteProgramme, getProgramme, Programme, updateProgramme } from "@/api/programmes";
import EditProgrammeModal from "@/components/gestion/EditProgrammeModal";
import ActionButton from "@/components/ui/ActionButton";
import FixedHeader from "@/components/ui/FixedHeader";
import { SkeletonInfo } from "@/components/ui/Skeleton";
import { showToast } from "@/components/ui/Toast";
import { useGestion } from "@/hooks/use-gestion";
import { useTheme } from "@/theme/theme";
import { confirmDelete } from "@/utils/confirm";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

/** 1 → « 1 », 1.5 → « 1,5 » */
const num = (n: number | null) => (n === null ? "—" : n.toLocaleString("fr-FR", { maximumFractionDigits: 2 }));

/** Fiche d'un programme : matière, niveau, série, coefficient, volume horaire ; modifier, supprimer */
export default function ProgrammeDetail() {
  const router = useRouter();
  const { colors } = useTheme();
  const { canEdit } = useGestion();
  const { public_key, name } = useLocalSearchParams<{ public_key: string; name?: string }>();
  const [a, setA] = useState<Programme | null>(null);
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<"loading" | "refreshing" | "idle" | "failed">("loading");
  const [error, setError] = useState("");

  const load = useCallback(
    async (next: "loading" | "refreshing") => {
      setStatus(next);
      try {
        setA(await getProgramme(public_key));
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
    confirmDelete("Supprimer ce programme ?", [a.matiere, a.niveau, a.serie].filter(Boolean).join(" · "), async () => {
      try {
        showToast(await deleteProgramme(a.public_key));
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
          <Text className="flex-1 font-inter-bold text-[20px] leading-8 text-ink">Fiche du programme</Text>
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
                <Ionicons name="reader-outline" size={26} color="#FFE600" />
              </View>
              <View className="flex-1">
                <Text numberOfLines={2} className="font-inter-bold text-[20px] leading-6 text-white">
                  {a?.matiere || name || "Programme"}
                </Text>
                <Text numberOfLines={1} className="font-inter text-[13px] text-white/70">
                  {a ? [a.niveau, a.serie ? `Série ${a.serie}` : ""].filter(Boolean).join(" · ") || "—" : "Chargement…"}
                </Text>
              </View>
            </View>
          </View>

          {status === "loading" ? (
            <SkeletonInfo rows={5} />
          ) : !a ? (
            <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
              <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">
                Impossible de charger ce programme
              </Text>
              {!!error && <Text className="text-center font-inter text-xs text-muted">{error}</Text>}
              <Pressable onPress={() => load("loading")} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Group title="Programme">
                <InfoRow icon="book-outline" label="Matière" value={a.matiere || "—"} />
                <InfoRow icon="barcode-outline" label="Code de la matière" value={a.matiere_code || "—"} bordered />
                <InfoRow icon="layers-outline" label="Niveau" value={a.niveau || "—"} bordered />
                <InfoRow icon="git-branch-outline" label="Série" value={a.serie || "—"} bordered />
              </Group>

              <Group title="Enseignement">
                <InfoRow icon="calculator-outline" label="Coefficient" value={num(a.coefficient)} />
                <InfoRow
                  icon="time-outline"
                  label="Volume horaire"
                  value={a.volume_horaire !== null ? `${num(a.volume_horaire)} h / semaine` : "—"}
                  bordered
                />
              </Group>

              {canEdit && (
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

      <EditProgrammeModal
        visible={editing && !!a}
        programme={a}
        onClose={() => setEditing(false)}
        onSave={async (publicKey, input) => {
          if (!publicKey) return "";
          const message = await updateProgramme(publicKey, input);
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
