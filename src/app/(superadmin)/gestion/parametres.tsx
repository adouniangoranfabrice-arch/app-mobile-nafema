import FixedHeader from "@/components/ui/FixedHeader";
import { useGestion } from "@/hooks/use-gestion";
import { THEME_OPTIONS, loadThemePref, ThemePref } from "@/theme/theme";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

/** Paramètres : Profil, Sécurité, Apparence */
export default function Parametres() {
  const router = useRouter();
  const { href } = useGestion();

  // Le thème choisi, rappelé sous « Apparence » (relu au retour sur l'écran)
  const [theme, setTheme] = useState<ThemePref | null>(null);
  useFocusEffect(
    useCallback(() => {
      loadThemePref().then(setTheme);
    }, []),
  );
  const themeLabel = THEME_OPTIONS.find((o) => o.value === theme)?.label ?? "";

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
            <Ionicons name="chevron-back" size={22} color="#2B5EA8" />
          </Pressable>
          <View className="flex-1">
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">Paramètres</Text>
            <Text className="font-inter text-[13px] text-muted">Profil, sécurité et apparence</Text>
          </View>
        </View>
      </FixedHeader>

      <ScrollView contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px] gap-3 self-center px-5">
          <SettingRow
            icon="person-outline"
            title="Profil"
            summary="Mes informations personnelles et mon compte"
            onPress={() => router.push(href("informations"))}
          />
          <SettingRow
            icon="lock-closed-outline"
            title="Sécurité"
            summary="Changer mon mot de passe"
            onPress={() => router.push(href("securite"))}
          />
          <SettingRow
            icon="color-palette-outline"
            title="Apparence"
            summary={themeLabel ? `Thème : ${themeLabel}` : "Thème clair, sombre ou système"}
            onPress={() => router.push(href("apparence"))}
          />
        </View>
      </ScrollView>
    </View>
  );
}

function SettingRow({
  icon,
  title,
  summary,
  onPress,
}: {
  icon: IconName;
  title: string;
  summary: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      className="flex-row items-center gap-3.5 rounded-3xl bg-white p-4 shadow-sm active:opacity-80"
    >
      <View className="h-12 w-12 items-center justify-center rounded-xl bg-soft">
        <Ionicons name={icon} size={22} color="#2B5EA8" />
      </View>
      <View className="flex-1">
        <Text className="font-inter-bold text-[16px] text-ink">{title}</Text>
        <Text numberOfLines={1} className="font-inter text-xs text-muted">
          {summary}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#6B7A90" />
    </Pressable>
  );
}
