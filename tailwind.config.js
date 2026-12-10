/** @type {import('tailwindcss').Config} */
// Couleur en variable « R G B » (définie par le thème clair ou sombre : src/theme/theme.ts)
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

module.exports = {
  // Sur le web, NativeWind plante au chargement en développement avec le mode "media" par défaut
  darkMode: "class",
  content: [
    // Tout src : des classes sont aussi écrites dans src/api, src/organisation, src/utils…
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: "#2B5EA8",
        accent: "#FFE600",
        // Couleurs qui changent avec le thème (clair / sombre)
        ink: v("ink"),
        muted: v("muted"),
        canvas: v("canvas"),
        field: v("field"),
        line: v("line"),
        page: v("page"),
        soft: v("soft"),
      },
      // Fonds « blancs » (cartes, champs) : sombres en thème sombre. text-white reste blanc.
      backgroundColor: {
        white: v("surface"),
      },
      // Texte bleu : plus clair en thème sombre pour rester lisible. bg-primary ne change pas.
      textColor: {
        primary: v("primary-text"),
      },
      fontFamily: {
        inter: ["Inter_400Regular"],
        "inter-semibold": ["Inter_600SemiBold"],
        "inter-bold": ["Inter_700Bold"],
      },
    },
  },
  plugins: [],
};
