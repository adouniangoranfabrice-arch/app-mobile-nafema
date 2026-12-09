import { apiErrorMessage } from "@/api/client";
import { Apercu, chargerApercu, partagerApercu } from "@/api/dossiers";
import FixedHeader from "@/components/ui/FixedHeader";
import { showToast } from "@/components/ui/Toast";
import { useTheme } from "@/theme/theme";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { createElement, useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { WebView } from "react-native-webview";

/**
 * PDF sur téléphone : la WebView d'Android n'affiche pas les PDF,
 * on dessine donc chaque page avec pdf.js (chargé depuis un CDN).
 */
const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174";
const pdfHtml = (base64: string) => `<!DOCTYPE html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5">
<style>
  body { margin: 0; background: #E9EDF3; font-family: sans-serif; }
  canvas { display: block; width: 100%; height: auto; margin: 0 auto 10px; background: #fff; box-shadow: 0 1px 4px rgba(0,0,0,.15); }
  #msg { padding: 32px 16px; text-align: center; color: #5B6B80; }
</style>
<script src="${PDFJS}/pdf.min.js"></script></head>
<body><div id="msg">Chargement du document…</div><div id="pages"></div>
<script>
  (async () => {
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = "${PDFJS}/pdf.worker.min.js";
      const raw = atob("${base64}");
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      document.getElementById("msg").remove();
      const width = document.body.clientWidth * (window.devicePixelRatio || 1);
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: width / base.width });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        document.getElementById("pages").appendChild(canvas);
        await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
      }
    } catch (e) {
      document.getElementById("msg").textContent = "Impossible d'afficher ce PDF.";
    }
  })();
</script></body></html>`;

/** Aperçu d'une pièce du dossier : image ou PDF affiché dans l'application */
export default function ApercuDocument() {
  const router = useRouter();
  const { colors } = useTheme();
  const { document, name, mime } = useLocalSearchParams<{ document: string; name?: string; mime?: string }>();
  const [apercu, setApercu] = useState<Apercu | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    setApercu(null);
    try {
      setApercu(await chargerApercu(document, name ?? "", mime ?? ""));
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  }, [document, name, mime]);

  useEffect(() => {
    load();
  }, [load]);

  // Web : l'URL locale du fichier est libérée en quittant l'écran
  useEffect(
    () => () => {
      if (Platform.OS === "web" && apercu) URL.revokeObjectURL(apercu.uri);
    },
    [apercu],
  );

  const share = async () => {
    if (!apercu) return;
    try {
      await partagerApercu(apercu, name || "Document");
    } catch (e) {
      showToast(apiErrorMessage(e), "error");
    }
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
            <Ionicons name="chevron-back" size={22} color={colors.icon} />
          </Pressable>
          <View className="flex-1">
            <Text className="font-inter-bold text-[20px] leading-7 text-ink">Aperçu</Text>
            {!!name && (
              <Text numberOfLines={1} className="font-inter text-xs text-muted">
                {name}
              </Text>
            )}
          </View>
          {Platform.OS !== "web" && apercu && (
            <Pressable
              onPress={share}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Ouvrir avec une autre application"
              className="h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm active:opacity-80"
            >
              <Ionicons name="share-outline" size={20} color={colors.icon} />
            </Pressable>
          )}
        </View>
      </FixedHeader>

      <View className="flex-1 pt-3">
        {error ? (
          <View className="flex-1 items-center justify-center gap-3 px-8">
            <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
            <Text className="text-center font-inter-semibold text-[15px] text-ink">
              Impossible de charger le document
            </Text>
            <Text className="text-center font-inter text-xs text-muted">{error}</Text>
            <Pressable onPress={load} className="active:opacity-70">
              <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
            </Pressable>
          </View>
        ) : !apercu ? (
          <View className="flex-1 items-center justify-center gap-3">
            <ActivityIndicator color="#2B5EA8" />
            <Text className="font-inter text-[13px] text-muted">Chargement du document…</Text>
          </View>
        ) : apercu.kind === "image" ? (
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, padding: 12 }}
            maximumZoomScale={4}
            minimumZoomScale={1}
            centerContent
          >
            <Image source={{ uri: apercu.uri }} resizeMode="contain" style={{ flex: 1, minHeight: 400 }} />
          </ScrollView>
        ) : apercu.kind === "pdf" ? (
          Platform.OS === "web" ? (
            createElement("iframe", {
              src: apercu.uri,
              title: name || "Document",
              style: { flex: 1, width: "100%", height: "100%", border: "none", backgroundColor: "#FFFFFF" },
            })
          ) : (
            <WebView
              originWhitelist={["*"]}
              source={{ html: pdfHtml(apercu.base64 ?? "") }}
              style={{ flex: 1, backgroundColor: "#E9EDF3" }}
              startInLoadingState
            />
          )
        ) : (
          <View className="flex-1 items-center justify-center gap-3 px-8">
            <Ionicons name="document-outline" size={32} color="#9AA7B8" />
            <Text className="text-center font-inter-semibold text-[15px] text-ink">
              Ce type de fichier ne peut pas être affiché ici
            </Text>
            {Platform.OS !== "web" ? (
              <Pressable onPress={share} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Ouvrir avec une autre application</Text>
              </Pressable>
            ) : (
              <Pressable onPress={() => window.open(apercu.uri, "_blank")} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Ouvrir dans un onglet</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </View>
  );
}
