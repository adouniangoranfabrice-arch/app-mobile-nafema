import { GestionProviders } from "@/context/GestionProviders";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useTheme } from "@/theme/theme";
import { ColorValue } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

const icon =
  (outline: IconName, filled: IconName) =>
  ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Ionicons
      name={focused ? filled : outline}
      size={22}
      color={color as string}
    />
  );

export default function AdminLayout() {
  // Barre d’onglets aux couleurs du thème (clair / sombre)
  const { colors } = useTheme();
  return (
    <GestionProviders>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.tabActive,
          tabBarInactiveTintColor: colors.tabInactive,
          tabBarActiveBackgroundColor: colors.tabActiveBackground,
          tabBarLabelStyle: { fontFamily: "Inter_600SemiBold", fontSize: 10 },
          tabBarItemStyle: {
            borderRadius: 16,
            marginHorizontal: 4,
            marginVertical: 6,
            bottom: 5,
          },
          tabBarStyle: {
            backgroundColor: colors.tabBar,
            borderTopColor: colors.tabBorder,
          },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: "Accueil",
            tabBarIcon: icon("home-outline", "home"),
          }}
        />
        <Tabs.Screen
          name="effectifs"
          options={{
            popToTopOnBlur: true, // en revenant sur l'onglet : les effectifs, pas la dernière classe ouverte
            title: "Effectifs",
            tabBarIcon: icon("people-outline", "people"),
          }}
        />
        <Tabs.Screen
          name="classes"
          options={{
            popToTopOnBlur: true, // en revenant sur l'onglet : sa page d'accueil
            title: "Classes",
            tabBarIcon: icon("business-outline", "business"),
          }}
        />
        <Tabs.Screen
          name="gestion"
          options={{
            popToTopOnBlur: true, // en revenant sur l'onglet : sa page d'accueil
            title: "Gestion",
            tabBarIcon: icon("settings-outline", "settings"),
          }}
        />
      </Tabs>
    </GestionProviders>
  );
}
