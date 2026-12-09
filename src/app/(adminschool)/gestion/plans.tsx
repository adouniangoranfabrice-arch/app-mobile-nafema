import { getPlans, Plan } from "@/api/plans";
import FixedHeader from "@/components/ui/FixedHeader";
import { SkeletonList } from "@/components/ui/Skeleton";
import { showToast } from "@/components/ui/Toast";
import { fcfa } from "@/data/finances";
import { useApiList } from "@/hooks/use-api-list";
import { useTheme } from "@/theme/theme";
import { fmt } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

const plural = (n: number) => (n > 1 ? "s" : "");

/** Admin école : choisir le plan d'abonnement de son établissement (les plans actifs de GET /plans) */
export default function ChoisirPlan() {
  const router = useRouter();
  const { colors } = useTheme();
  const { items, status, refreshing, error, retry, refresh } = useApiList(getPlans);
  // Seuls les plans actifs peuvent être choisis
  const plans = items.filter((p) => p.actif);

  const choose = (p: Plan) =>
    Alert.alert(
      `Choisir le plan ${p.name} ?`,
      `${p.prix > 0 ? fcfa(p.prix) : "Gratuit"} · ${p.validite ?? 30} jours.\n\nL'abonnement sera activé après le paiement.`,
      [
        { text: "Retour", style: "cancel" },
        {
          text: "Continuer",
          // Le paiement de l'abonnement n'a pas encore de route dans l'API
          onPress: () => showToast("Le paiement de l'abonnement sera bientôt disponible dans l'application."),
        },
      ],
    );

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
          <View className="flex-1">
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">Choisissez votre plan</Text>
            <Text className="font-inter text-[13px] text-muted">
              Sélectionnez le plan adapté à votre établissement, puis procédez au paiement de l&apos;abonnement.
            </Text>
          </View>
        </View>
      </FixedHeader>

      <ScrollView
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#2B5EA8" colors={["#2B5EA8"]} />
        }
      >
        <View className="w-full max-w-[640px] gap-4 self-center px-5">
          {status === "loading" ? (
            <SkeletonList count={3} />
          ) : status === "failed" ? (
            <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
              <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">Impossible de charger les plans</Text>
              {!!error && <Text className="text-center font-inter text-xs text-muted">{error}</Text>}
              <Pressable onPress={retry} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
              </Pressable>
            </View>
          ) : plans.length === 0 ? (
            <View className="items-center gap-2 rounded-3xl bg-white px-6 py-12">
              <Ionicons name="clipboard-outline" size={28} color="#9AA7B8" />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">Aucun plan disponible</Text>
            </View>
          ) : (
            plans.map((p) => <PlanCard key={p.public_key || p.code} plan={p} onChoose={() => choose(p)} />)
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** Une carte de plan, comme sur le site : code, nom, prix, validité, avantages, « Choisir ce plan » */
function PlanCard({ plan: p, onChoose }: { plan: Plan; onChoose: () => void }) {
  const days = p.validite ?? 30;
  const perks = [
    p.max_eleves ? `Jusqu'à ${fmt(p.max_eleves)} élèves` : "Nombre d'élèves selon configuration",
    `Abonnement valable ${days} jour${plural(days)}`,
    "Activation de l'abonnement après paiement",
  ];

  return (
    <View className="gap-4 rounded-3xl border border-line bg-white p-5 shadow-sm">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="font-inter-semibold text-[13px] text-primary">{p.code}</Text>
          <Text className="mt-0.5 font-inter-bold text-[20px] text-ink">{p.name}</Text>
        </View>
        <View className="rounded-full bg-ink px-2.5 py-1">
          <Text className="font-inter-semibold text-[11px] text-page">Actif</Text>
        </View>
      </View>

      <View>
        <Text className="font-inter-bold text-[30px] leading-9 text-ink">
          {p.prix > 0 ? fcfa(p.prix) : "Gratuit"}
        </Text>
        <Text className="font-inter text-[13px] text-muted">Validité : {days} jours</Text>
      </View>

      <View className="gap-2.5">
        {perks.map((perk) => (
          <View key={perk} className="flex-row items-center gap-2.5">
            <Ionicons name="checkmark" size={18} color="#15803D" />
            <Text className="flex-1 font-inter text-[14px] text-ink">{perk}</Text>
          </View>
        ))}
      </View>

      <Pressable
        onPress={onChoose}
        accessibilityRole="button"
        accessibilityLabel={`Choisir le plan ${p.name}`}
        className="h-12 flex-row items-center justify-center gap-2 rounded-xl bg-primary active:opacity-80"
      >
        <Ionicons name="card-outline" size={18} color="#FFFFFF" />
        <Text className="font-inter-semibold text-[15px] text-white">Choisir ce plan</Text>
      </Pressable>
    </View>
  );
}
