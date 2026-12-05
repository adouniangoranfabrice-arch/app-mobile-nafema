import CheckboxRow from "@/components/ui/CheckboxRow";
import FixedHeader from "@/components/ui/FixedHeader";
import { loadThemePref, setThemePref, ThemePref, useTheme } from "@/theme/theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, { useAnimatedStyle, withTiming } from "react-native-reanimated";

const TRACK_WIDTH = 56;
const KNOB = 26;
const PADDING = 3;

/** Apparence : un interrupteur clair / sombre, appliqué à toute l'application (mémorisé sur l'appareil) */
export default function Apparence() {
  const router = useRouter();
  const { scheme } = useTheme();
  const [pref, setPref] = useState<ThemePref | null>(null);

  useEffect(() => {
    loadThemePref().then(setPref);
  }, []);

  const dark = scheme === "dark";
  const followSystem = pref === "system";

  const apply = async (next: ThemePref) => {
    setPref(next);
    await setThemePref(next);
  };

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
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">Apparence</Text>
            <Text className="font-inter text-[13px] text-muted">Thème de l&apos;application</Text>
          </View>
        </View>
      </FixedHeader>

      <ScrollView contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px] gap-3 self-center px-5">
          <View className="gap-4 rounded-3xl bg-white p-5 shadow-sm">
            <View>
              <Text className="font-inter-bold text-[17px] text-ink">Paramètre d&apos;apparence</Text>
              <Text className="mt-1 font-inter text-[13px] text-muted">
                Modifier l&apos;apparence de l&apos;application sur votre compte
              </Text>
            </View>

            {/* Interrupteur : soleil = clair, lune = sombre */}
            <View className="flex-row items-center gap-3">
              <ThemeSwitch dark={dark} onToggle={() => apply(dark ? "light" : "dark")} />
              <Text className="font-inter-semibold text-[14px] text-ink">
                {dark ? "Mode sombre" : "Mode clair"}
              </Text>
            </View>

            <CheckboxRow
              checked={followSystem}
              onToggle={() => apply(followSystem ? scheme : "system")}
              title="Suivre le réglage du téléphone"
              description="Le thème change en même temps que celui du téléphone"
            />
          </View>

          <Text className="px-1 font-inter text-xs text-muted">
            Le choix est enregistré sur cet appareil et s&apos;applique à tous les écrans, barre du bas comprise.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

/** L'interrupteur de la capture : un rond qui glisse, avec un soleil (clair) ou une lune (sombre) */
function ThemeSwitch({ dark, onToggle }: { dark: boolean; onToggle: () => void }) {
  const knobStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: withTiming(dark ? TRACK_WIDTH - KNOB - PADDING * 2 : 0, { duration: 180 }) }],
  }));

  return (
    <Pressable
      onPress={onToggle}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: dark }}
      accessibilityLabel="Mode sombre"
      className={`justify-center rounded-full ${dark ? "bg-primary" : "bg-line"}`}
      style={{ width: TRACK_WIDTH, height: KNOB + PADDING * 2, padding: PADDING }}
    >
      <Animated.View
        style={[
          {
            width: KNOB,
            height: KNOB,
            borderRadius: KNOB / 2,
            backgroundColor: "#FFFFFF",
            alignItems: "center",
            justifyContent: "center",
          },
          knobStyle,
        ]}
      >
        <Ionicons name={dark ? "moon" : "sunny"} size={15} color={dark ? "#2B5EA8" : "#F59E0B"} />
      </Animated.View>
    </Pressable>
  );
}
