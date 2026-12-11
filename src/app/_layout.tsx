// import {
//   Inter_400Regular,
//   Inter_600SemiBold,
//   Inter_700Bold,
//   useFonts,
// } from "@expo-google-fonts/inter";
import AnimatedSplash from "@/components/AnimatedSplash";
import { ConfirmHost } from "@/components/ui/ConfirmDialog";
import { ToastHost } from "@/components/ui/Toast";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { loadThemePref, PAGE_BACKGROUND, THEME_VARS } from "@/theme/theme";
import { colorScheme as nativeWindScheme, useColorScheme } from "nativewind";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import "../../global.css";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [splashDone, setSplashDone] = useState(false);

  // Thème choisi dans Paramètres → Apparence (clair, sombre ou système), appliqué dès le lancement
  const { colorScheme } = useColorScheme();
  const scheme = colorScheme === "dark" ? "dark" : "light";
  useEffect(() => {
    loadThemePref().then((pref) => nativeWindScheme.set(pref));
  }, []);

  const hideNativeSplash = useCallback(() => {
    SplashScreen.hideAsync();
  }, []);
  const finishSplash = useCallback(() => setSplashDone(true), []);

  if (!loaded) return null;

  // Les écrans ne sont montés qu'après le logo, sinon leur animation se jouerait derrière lui
  if (!splashDone)
    return (
      // Couleurs du thème aussi pendant le logo d’ouverture
      <View style={[{ flex: 1 }, THEME_VARS[scheme]]}>
        <AnimatedSplash onReady={hideNativeSplash} onDone={finishSplash} />
      </View>
    );

  // Thème de navigation : toutes les piles (Gestion, Classes…) et les onglets prennent le fond de l'application.
  // Sans lui, le fond par défaut (gris-blanc, toujours clair) apparaît une fraction de seconde au retour : le « flash ».
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: PAGE_BACKGROUND[scheme], card: PAGE_BACKGROUND[scheme] },
  };

  // Les couleurs du thème sont posées ici : tous les écrans en héritent
  return (
    <ThemeProvider value={navTheme}>
      <View style={[{ flex: 1, backgroundColor: PAGE_BACKGROUND[scheme] }, THEME_VARS[scheme]]}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: PAGE_BACKGROUND[scheme] },
          }}
        />
        <ConfirmHost />
        <ToastHost />
      </View>
    </ThemeProvider>
  );
}
