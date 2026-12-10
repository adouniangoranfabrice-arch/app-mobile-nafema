import { apiErrorMessage } from "@/api/client";
import { Enseignement, getEnseignement } from "@/api/enseignements";
import FixedHeader from "@/components/ui/FixedHeader";
import { SkeletonInfo } from "@/components/ui/Skeleton";
import { useTheme } from "@/theme/theme";
import { fromISO } from "@/organisation/helpers";
import { formatDate } from "@/utils/dates";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

/** 1 → « 1 », 1.5 → « 1,5 » */
const num = (n: number | null) => (n === null ? "—" : n.toLocaleString("fr-FR", { maximumFractionDigits: 2 }));

/** Fiche d'un enseignement : classe, matière, enseignant, coefficient, volume horaire */
export default function EnseignementDetail() {
  const router = useRouter();
  const { colors } = useTheme();
  const { public_key, name } = useLocalSearchParams<{ public_key: string; name?: string }>();
  const [e, setE] = useState<Enseignement | null>(null);
  const [status, setStatus] = useState<"loading" | "refreshing" | "idle" | "failed">("loading");
  const [error, setError] = useState("");

  const load = useCallback(
    async (next: "loading" | "refreshing") => {
      setStatus(next);
      try {
        setE(await getEnseignement(public_key));
        setStatus("idle");
      } catch (err) {
        setError(apiErrorMessage(err));
        setStatus("failed");
      }
    },
    [public_key],
  );

  useEffect(() => {
    load("loading");
  }, [load]);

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
          <Text className="flex-1 font-inter-bold text-[20px] leading-8 text-ink">Fiche de l'enseignement</Text>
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
                <Ionicons name="library-outline" size={26} color="#FFE600" />
              </View>
              <View className="flex-1">
                <Text numberOfLines={2} className="font-inter-bold text-[20px] leading-6 text-white">
                  {e?.matiere || name || "Enseignement"}
                </Text>
                <Text numberOfLines={1} className="font-inter text-[13px] text-white/70">
                  {e ? [e.classe && `Classe ${e.classe}`, e.annee].filter(Boolean).join(" · ") || "—" : "Chargement…"}
                </Text>
              </View>
            </View>
          </View>

          {status === "loading" ? (
            <SkeletonInfo rows={6} />
          ) : !e ? (
            <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
              <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">
                Impossible de charger cet enseignement
              </Text>
              {!!error && <Text className="text-center font-inter text-xs text-muted">{error}</Text>}
              <Pressable onPress={() => load("loading")} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Group title="Classe">
                <InfoRow icon="people-outline" label="Classe" value={e.classe || "—"} />
                <InfoRow
                  icon="layers-outline"
                  label="Niveau"
                  value={e.niveau ? (e.niveau_code ? `${e.niveau} (${e.niveau_code})` : e.niveau) : "—"}
                  bordered
                />
                <InfoRow icon="calendar-outline" label="Année scolaire" value={e.annee || "—"} bordered />
              </Group>

              <Group title="Matière">
                <InfoRow icon="book-outline" label="Matière" value={e.matiere || "—"} />
                <InfoRow icon="barcode-outline" label="Code" value={e.matiere_code || "—"} bordered />
                <InfoRow icon="text-outline" label="Abréviation" value={e.matiere_abreviation || "—"} bordered />
                <InfoRow
                  icon="calculator-outline"
                  label="Coefficient"
                  value={e.coefficient !== null ? e.coefficient.toFixed(2) : "—"}
                  bordered
                />
                <InfoRow
                  icon="time-outline"
                  label="Volume horaire"
                  value={e.volume_horaire !== null ? `${num(e.volume_horaire)} h / semaine` : "—"}
                  bordered
                />
              </Group>

              <Group title="Enseignant">
                <InfoRow icon="person-outline" label="Enseignant" value={e.enseignant || "—"} />
                <InfoRow
                  icon="ribbon-outline"
                  label="Professeur principal"
                  value={e.is_pp ? "Oui" : "Non"}
                  bordered
                />
                <InfoRow
                  icon="time-outline"
                  label="Créé le"
                  value={e.cree_le ? formatDate(fromISO(e.cree_le.slice(0, 10))) : "—"}
                  bordered
                />
              </Group>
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
