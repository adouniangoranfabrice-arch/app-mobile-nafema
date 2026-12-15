import FixedHeader from "@/components/ui/FixedHeader";
import { fromISO } from "@/organisation/helpers";
import { Badge } from "@/organisation/ui";
import { formatDate } from "@/utils/dates";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, ScrollView, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

/** Fiche d'un créneau de l'emploi du temps (données de la liste GET /emploi-du-temps) */
export default function CreneauDetail() {
  const router = useRouter();
  const p = useLocalSearchParams<{
    jour?: string;
    date?: string;
    debut?: string;
    fin?: string;
    classe?: string;
    matiere?: string;
    salle?: string;
    enseignant?: string;
    actif?: string;
    commentaire?: string;
  }>();
  const date = p.date ? formatDate(fromISO(p.date)) : "";
  const rows: [IconName, string, string | undefined][] = [
    ["calendar-outline", "Date / Jour", [p.jour, date].filter(Boolean).join(" ")],
    ["time-outline", "Début", p.debut],
    ["time-outline", "Fin", p.fin],
    ["people-outline", "Classe", p.classe],
    ["book-outline", "Matière", p.matiere],
    ["business-outline", "Salle", p.salle],
    ["person-outline", "Enseignant", p.enseignant],
    ["chatbox-ellipses-outline", "Commentaire", p.commentaire],
  ];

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
            <Text numberOfLines={1} className="font-inter-bold text-[20px] leading-8 text-ink">
              {p.matiere || "Créneau"}
            </Text>
            <Text className="font-inter text-[13px] text-muted">
              {[p.debut, p.fin].filter(Boolean).join(" – ")}
            </Text>
          </View>
          <Badge label={p.actif === "0" ? "Inactif" : "Actif"} tone={p.actif === "0" ? "slate" : "green"} />
        </View>
      </FixedHeader>

      <ScrollView contentContainerStyle={{ paddingTop: 16, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px] self-center px-5">
          <View className="rounded-3xl bg-white p-4 shadow-sm">
            {rows.map(([icon, label, value], i) => (
              <View
                key={label}
                className={`flex-row items-center gap-3 py-3 ${i > 0 ? "border-t border-line" : ""}`}
              >
                <Ionicons name={icon} size={18} color="#6B7A90" />
                <Text className="w-28 font-inter text-[13px] text-muted">{label}</Text>
                <Text className="flex-1 font-inter-semibold text-[14px] text-ink">{value || "—"}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
