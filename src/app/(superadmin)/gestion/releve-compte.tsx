import { apiErrorMessage } from "@/api/client";
import { getInscription, humanize, InscriptionDetail } from "@/api/inscriptions";
import FixedHeader from "@/components/ui/FixedHeader";
import { SkeletonInfo } from "@/components/ui/Skeleton";
import { useTheme } from "@/theme/theme";
import { formatDateTime } from "@/utils/dates";
import { fmt } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

const money = (n: number) => `${fmt(n)} F CFA`;
const when = (raw: string) => (raw ? formatDateTime(raw) || raw : "");

/** Relevé de compte d'une inscription : ses créances, ce qui est payé et ce qui reste (GET /inscriptions/{inscription}) */
export default function ReleveCompte() {
  const router = useRouter();
  const { colors } = useTheme();
  const { public_key, eleve_name, matricule } = useLocalSearchParams<{
    public_key: string;
    eleve_name?: string;
    matricule?: string;
  }>();
  const [data, setData] = useState<InscriptionDetail | null>(null);
  const [status, setStatus] = useState<"loading" | "refreshing" | "idle" | "failed">("loading");
  const [error, setError] = useState("");

  const load = useCallback(
    async (next: "loading" | "refreshing") => {
      setStatus(next);
      try {
        setData(await getInscription(public_key));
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

  const creances = data?.creances ?? [];
  const du = creances.reduce((n, c) => n + c.montant, 0);
  const paye = creances.reduce((n, c) => n + c.paye, 0);
  const reste = creances.reduce((n, c) => n + c.reste, 0);
  const name = data?.eleve_name || eleve_name || "Élève";
  const mat = data?.matricule || matricule;
  const sub = [mat && `Matricule : ${mat}`, data?.annee_name].filter(Boolean).join(" · ");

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
          <Text className="flex-1 font-inter-bold text-[20px] leading-8 text-ink">Relevé de compte</Text>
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
          {/* Élève et solde */}
          <View className="rounded-3xl bg-primary p-5">
            <View className="flex-row items-center gap-3.5">
              <View className="h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                <Ionicons name="receipt-outline" size={24} color="#FFE600" />
              </View>
              <View className="flex-1">
                <Text numberOfLines={2} className="font-inter-bold text-[20px] leading-7 text-white">
                  {name}
                </Text>
                {!!sub && <Text className="font-inter text-[13px] text-white/70">{sub}</Text>}
              </View>
            </View>
            <View className="mt-4 flex-row gap-2">
              <Amount label="Total dû" value={money(du)} />
              <Amount label="Payé" value={money(paye)} />
              <Amount label="Restant" value={money(reste)} strong={reste > 0} />
            </View>
          </View>

          {status === "loading" ? (
            <SkeletonInfo rows={4} />
          ) : status === "failed" && !data ? (
            <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
              <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">
                Impossible de charger le relevé
              </Text>
              {!!error && <Text className="text-center font-inter text-xs text-muted">{error}</Text>}
              <Pressable onPress={() => load("loading")} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <View className="gap-2">
              <Text className="px-1 font-inter-bold text-[12px] uppercase tracking-wider text-primary">
                Créances ({creances.length})
              </Text>
              <View className="rounded-3xl bg-white px-4 shadow-sm">
                {creances.length === 0 ? (
                  <View className="flex-row items-center gap-3 py-4">
                    <Ionicons name="alert-circle-outline" size={20} color="#9AA7B8" />
                    <Text className="flex-1 font-inter text-[14px] text-muted">
                      Aucune créance enregistrée pour cette inscription.
                    </Text>
                  </View>
                ) : (
                  creances.map((c, n) => (
                    <View key={c.key} className={`gap-2 py-3.5 ${n > 0 ? "border-t border-line" : ""}`}>
                      <View className="flex-row items-center gap-2">
                        <Text numberOfLines={1} className="flex-1 font-inter-semibold text-[15px] text-ink">
                          {c.name}
                        </Text>
                        {!!c.statut && <Text className="font-inter text-xs text-muted">{humanize(c.statut)}</Text>}
                      </View>
                      <View className="flex-row">
                        <Line label="Dû" value={money(c.montant)} className="text-ink" />
                        <Line label="Payé" value={money(c.paye)} className="text-green-700" />
                        <Line
                          label="Restant"
                          value={c.reste > 0 ? money(c.reste) : "Soldé"}
                          className={c.reste > 0 ? "text-red-600" : "text-green-700"}
                        />
                      </View>
                      {!!c.echeance && (
                        <Text className="font-inter text-xs text-muted">Échéance : {when(c.echeance)}</Text>
                      )}
                    </View>
                  ))
                )}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Amount({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-1 rounded-2xl bg-white/10 px-2 py-2.5">
      <Text className="font-inter text-[11px] text-white/70">{label}</Text>
      <Text numberOfLines={1} className={`font-inter-bold text-[13px] ${strong ? "text-[#FFE600]" : "text-white"}`}>
        {value}
      </Text>
    </View>
  );
}

function Line({ label, value, className }: { label: string; value: string; className: string }) {
  return (
    <View className="flex-1">
      <Text className="font-inter text-[11px] text-muted">{label}</Text>
      <Text numberOfLines={1} className={`font-inter-semibold text-[13px] ${className}`}>
        {value}
      </Text>
    </View>
  );
}
