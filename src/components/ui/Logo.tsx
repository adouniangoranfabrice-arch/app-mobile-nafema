import { useTheme } from "@/theme/theme";
import { Image, ImageProps } from "react-native";

const LOGO = {
  light: require("@/assets/images/logo_nefama.png"),
  // Fond transparent et bleu éclairci : lisible sur les fonds sombres
  dark: require("@/assets/images/logo_nefama_dark.png"),
};

/** Le logo NAFEMA, dans sa version claire ou sombre selon le thème */
export default function Logo(props: Omit<ImageProps, "source">) {
  const { scheme } = useTheme();
  return <Image accessibilityLabel="NAFEMA" resizeMode="contain" {...props} source={LOGO[scheme]} />;
}
