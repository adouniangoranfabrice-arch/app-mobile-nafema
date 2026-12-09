import { apiErrorMessage } from "@/api/client";
import { deleteParentEleve, getParentEleve, lienLabel, ParentEleve } from "@/api/parents";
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

const yesNo = (v: boolean) => (v ? "Oui" : "Non");

/** Fiche d'une association parent - élève */
export default function ParentEleveDetail() {
  const router = useRouter();
  const { colors } = useTheme();
  const { canEdit } = useGestion();
  const { public_key, name } = useLocalSearchParams<{ public_key: string; name?: string }>();
  const [a, setA] = useState<ParentEleve | null>(null);
  const [status, setStatus] = useState<"loading" | "refreshing" | "idle" | "failed">("loading");
  const [error, setError] = useState("");

  const load = useCallback(
    async (next: "loading" | "refreshing") => {
      setStatus(next);
      try {
        setA(await getParentEleve(public_key));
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
    confirmDelete("Supprimer cette association ?", `${a.parent_name} · ${a.eleve_name}`, async () => {
      try {
        showToast(await deleteParentEleve(a.public_key));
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
          <Text className="flex-1 font-inter-bold text-[20px] leading-8 text-ink">Fiche parent - élève</Text>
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
                <Ionicons name="people-outline" size={26} color="#FFE600" />
              </View>
              <View className="flex-1">
                <Text numberOfLines={2} className="font-inter-bold text-[20px] leading-6 text-white">
                  {a?.parent_name || name || "Parent"}
                </Text>
                <Text numberOfLines={1} className="font-inter text-[13px] text-white/70">
                  {a ? `${lienLabel(a.lien)} de ${a.eleve_name || "élève sans nom"}` : "Chargement…"}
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
                Impossible de charger cette association
              </Text>
              {!!error && <Text className="text-center font-inter text-xs text-muted">{error}</Text>}
              <Pressable onPress={() => load("loading")} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Group title="Parent">
                <InfoRow icon="person-outline" label="Nom" value={a.parent_name || "—"} />
                <InfoRow icon="briefcase-outline" label="Profession" value={a.profession || "—"} bordered />
              </Group>

              <Group title="Élève">
                <InfoRow icon="school-outline" label="Nom" value={a.eleve_name || "—"} />
                <InfoRow icon="id-card-outline" label="Matricule" value={a.matricule || "—"} bordered />
              </Group>

              <Group title="Lien">
                <InfoRow icon="git-network-outline" label="Lien de parenté" value={lienLabel(a.lien)} />
                <InfoRow icon="cash-outline" label="Responsable financier" value={yesNo(a.payeur)} bordered />
                <InfoRow icon="call-outline" label="Contact d'urgence" value={yesNo(a.contact_urgent)} bordered />
              </Group>

              {canEdit && (
                <ActionButton
                  icon="trash-outline"
                  label="Supprimer cette association"
                  variant="danger"
                  className="w-full"
                  onPress={remove}
                />
              )}
            </>
          )}
        </View>
      </ScrollView>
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
