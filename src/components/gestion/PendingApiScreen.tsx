import FixedHeader from "@/components/ui/FixedHeader";
import { useTheme } from "@/theme/theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

/** Rubrique du menu dont la route API n'est pas encore connue : écran d'attente, sans données fictives */
export default function PendingApiScreen({ title, icon }: { title: string; icon: IconName }) {
  const router = useRouter();
  const { colors } = useTheme();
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
          <Text className="flex-1 font-inter-bold text-[20px] leading-8 text-ink">{title}</Text>
        </View>
      </FixedHeader>
      <View className="w-full max-w-[640px] self-center px-5 pt-3">
        <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
          <View className="h-14 w-14 items-center justify-center rounded-2xl bg-soft">
            <Ionicons name={icon} size={26} color="#2B5EA8" />
          </View>
          <Text className="text-center font-inter-semibold text-[15px] text-ink">Bientôt disponible</Text>
          <Text className="text-center font-inter text-[13px] text-muted">
            Cette rubrique sera branchée dès que sa route API sera disponible.
          </Text>
        </View>
      </View>
    </View>
  );
}
