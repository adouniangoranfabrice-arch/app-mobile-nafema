import * as SecureStore from "expo-secure-store";
import { colorScheme, useColorScheme, vars } from "nativewind";
import { Platform } from "react-native";

/** Choix de l'utilisateur : clair, sombre ou comme le téléphone */
export type ThemePref = "light" | "dark" | "system";

export const THEME_OPTIONS: { value: ThemePref; label: string; detail: string }[] = [
  { value: "light", label: "Clair", detail: "Fond clair en permanence" },
  { value: "dark", label: "Sombre", detail: "Fond sombre, plus doux le soir" },
  { value: "system", label: "Système", detail: "Suit le réglage du téléphone" },
];

/*
 * Couleurs de base, en variables « R G B » : les classes bg-page, bg-white, text-ink, text-muted,
 * border-line, bg-soft… les lisent (tailwind.config.js). Changer de thème change donc tous les écrans.
 */
const LIGHT = {
  "--c-page": "240 244 250",
  "--c-surface": "255 255 255",
  "--c-ink": "27 42 65",
  "--c-muted": "107 122 144",
  "--c-line": "221 227 234",
  "--c-soft": "232 240 251",
  "--c-field": "246 248 250",
  "--c-canvas": "229 234 235",
  "--c-primary-text": "43 94 168",
};

const DARK = {
  "--c-page": "15 23 34",
  "--c-surface": "26 36 51",
  "--c-ink": "232 238 246",
  "--c-muted": "154 167 184",
  "--c-line": "46 60 80",
  "--c-soft": "34 52 80",
  "--c-field": "32 44 62",
  "--c-canvas": "20 30 44",
  "--c-primary-text": "138 180 240",
};

export const THEME_VARS = { light: vars(LIGHT), dark: vars(DARK) };

/** Fond des écrans (navigation) selon le thème */
export const PAGE_BACKGROUND = { light: "#E5EAEB", dark: "#0F1722" };

/* ---------- Choix mémorisé sur l'appareil ---------- */

const KEY = "nafema.theme";

const store =
  Platform.OS === "web"
    ? {
        get: async () => {
          try {
            return localStorage.getItem(KEY);
          } catch {
            return null;
          }
        },
        set: async (v: string) => {
          try {
            localStorage.setItem(KEY, v);
          } catch {
            // navigation privée : le choix vaut pour la session
          }
        },
      }
    : {
        get: () => SecureStore.getItemAsync(KEY),
        set: (v: string) => SecureStore.setItemAsync(KEY, v),
      };

const isPref = (v: unknown): v is ThemePref => v === "light" || v === "dark" || v === "system";

/** Le choix enregistré (« system » par défaut) */
export async function loadThemePref(): Promise<ThemePref> {
  try {
    const v = await store.get();
    return isPref(v) ? v : "system";
  } catch {
    return "system";
  }
}

/** Applique un choix et le garde pour les prochains lancements */
export async function setThemePref(pref: ThemePref) {
  colorScheme.set(pref);
  try {
    await store.set(pref);
  } catch {
    // le thème est appliqué même si l'enregistrement échoue
  }
}

/* ---------- Couleurs utilisées hors des classes (barre d'onglets, styles en code) ---------- */

export const THEME_COLORS = {
  light: {
    tabBar: "#FFFFFF",
    tabBorder: "#E5EAF0",
    tabActive: "#2B5EA8",
    tabInactive: "#6B7A90",
    tabActiveBackground: "#E8F0FB",
    /** Icônes bleues sur fond clair */
    icon: "#2B5EA8",
    /** Encart « À traiter » */
    noticeBg: "#FFF6BF",
    noticeLine: "#E6DC8F",
    noticeText: "#7A5F00",
    noticeIconBox: "#FFFFFF",
  },
  dark: {
    tabBar: "#1A2433",
    tabBorder: "#2E3C50",
    tabActive: "#8AB4F0",
    tabInactive: "#9AA7B8",
    tabActiveBackground: "#223450",
    icon: "#8AB4F0",
    noticeBg: "#342D12",
    noticeLine: "#57491B",
    noticeText: "#F2D675",
    noticeIconBox: "#1A2433",
  },
};

/** Le thème actif (« light » ou « dark ») et ses couleurs */
export function useTheme() {
  const { colorScheme: current } = useColorScheme();
  const scheme: "light" | "dark" = current === "dark" ? "dark" : "light";
  return { scheme, colors: THEME_COLORS[scheme] };
}
