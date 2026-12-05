import { AcademicProvider } from "@/context/AcademicContext";
import { DrenasProvider } from "@/context/DrenasContext";
import { PedagogyProviders } from "@/context/PedagogyProviders";
import { StudentsProvider } from "@/context/StudentsContext";
import { OrganisationProvider } from "@/organisation/OrganisationContext";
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

export default function PlatformLayout() {
  // Barre d’onglets aux couleurs du thème (clair / sombre)
  const { colors } = useTheme();
  return (
    <AcademicProvider>
      <StudentsProvider>
        <DrenasProvider>
          <OrganisationProvider>
            <PedagogyProviders>
            <Tabs
              screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.tabActive,
                tabBarInactiveTintColor: colors.tabInactive,
                tabBarActiveBackgroundColor: colors.tabActiveBackground,
                tabBarLabelStyle: {
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 10,
                },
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
                name="ecoles"
                options={{
                  popToTopOnBlur: true, // en revenant sur l'onglet : la liste
                  title: "Établissements",
                  tabBarIcon: icon("business-outline", "business"),
                }}
              />
              <Tabs.Screen
                name="eleves"
                // Onglet retiré de la barre (la liste des élèves reste dans Gestion)
                options={{ href: null }}
              />
              {/* <Tabs.Screen
                name="utilisateurs"
                options={{
                  title: "Utilisateurs",
                  tabBarIcon: icon("people-outline", "people"),
                }}
              /> */}
              <Tabs.Screen
                name="gestion"
                options={{
                  popToTopOnBlur: true, // en revenant sur l'onglet : sa page principale
                  title: "Gestion",
                  tabBarIcon: icon("menu-outline", "menu"),
                }}
              />
            </Tabs>
            </PedagogyProviders>
          </OrganisationProvider>
        </DrenasProvider>
      </StudentsProvider>
    </AcademicProvider>
  );
}
