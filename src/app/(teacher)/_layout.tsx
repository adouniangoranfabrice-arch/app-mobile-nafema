import { GestionProviders } from "@/context/GestionProviders";
import { Ionicons } from "@expo/vector-icons";
import { PedagogyProviders } from "@/context/PedagogyProviders";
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

export default function TeacherLayout() {
  // Barre d’onglets aux couleurs du thème (clair / sombre)
  const { colors } = useTheme();
  return (
    <GestionProviders>
      <PedagogyProviders>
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
            padding: 20,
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
          name="classes"
          options={{
            popToTopOnBlur: true, // en revenant sur l'onglet : sa page principale
            title: "Classes",
            tabBarIcon: icon("people-outline", "people"),
          }}
        />
        {/* <Tabs.Screen
          name="travaux"
          options={{
            title: "Travaux",
            tabBarIcon: icon("clipboard-outline", "clipboard"),
          }}
        />
        <Tabs.Screen
          name="messages"
          options={{
            title: "Messages",
            tabBarIcon: icon("chatbubble-outline", "chatbubble"),
          }}
        /> */}
        <Tabs.Screen
          name="gestion"
          options={{
            popToTopOnBlur: true, // en revenant sur l'onglet : sa page principale
            title: "Gestion",
            tabBarIcon: icon("settings-outline", "settings"),
          }}
        />
      </Tabs>
      </PedagogyProviders>
    </GestionProviders>
  );
}
