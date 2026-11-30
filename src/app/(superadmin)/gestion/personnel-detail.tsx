import { apiErrorMessage } from "@/api/client";
import { CIVILITES } from "@/api/etablissements";
import { getPersonnel, PersonnelDetail } from "@/api/personnels";
import FixedHeader from "@/components/ui/FixedHeader";
import { SkeletonInfo } from "@/components/ui/Skeleton";
import { ageOf, formatDate, formatDateTime, ymd } from "@/utils/dates";
import { initials } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

const val = (v: string) => (v.trim() ? v : "—");

/** « 1996-01-01 » → Date ; null si le format est inattendu */
const parseDay = (v: string) => {
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? ymd(+m[1], +m[2], +m[3]) : null;
};

const sexeLabel = (s: string) => (s === "M" ? "Masculin" : s === "F" ? "Féminin" : "—");
const civilityLabel = (c: string) =>
  CIVILITES.find((x) => x.value.toLowerCase() === c.toLowerCase())?.label ?? val(c);

/** Fiche d'un personnel : GET /personnels/{personnel} */
export default function PersonnelDetailScreen() {
  const router = useRouter();
  const { public_key, name } = useLocalSearchParams<{ public_key: string; name?: string }>();
  const [p, setP] = useState<PersonnelDetail | null>(null);
  const [status, setStatus] = useState<"loading" | "refreshing" | "idle" | "failed">("loading");
  const [error, setError] = useState("");

  const load = useCallback(
    async (next: "loading" | "refreshing") => {
      setStatus(next);
      try {
        setP(await getPersonnel(public_key));
        setStatus("idle");
      } catch (e) {
        setError(apiErrorMessage(e));
        setStatus("failed");
      }
    },
    [public_key],
  );

  useEffect(() => {
    load("loading");
  }, [load]);

  const fullName = p?.name || name || "Personnel";
  const born = p ? parseDay(p.birth_day) : null;
  const hired = p ? parseDay(p.recrute_le) : null;

  return (
    <View className="flex-1 bg-page">
      <StatusBar style="dark" />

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
          <Text className="flex-1 font-inter-bold text-[20px] leading-8 text-ink">Fiche personnel</Text>
        </View>
      </FixedHeader>

      <ScrollView
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={status === "refreshing"}
            onRefresh={() => load("refreshing")}
            tintColor="#2B5EA8"
            colors={["#2B5EA8"]}
          />
        }
      >
        <View className="w-full max-w-[640px] gap-4 self-center px-5">
          {/* Carte principale */}
          <View className="rounded-3xl bg-primary p-5">
            <View className="flex-row items-center gap-3.5">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-white/15">
                <Text className="font-inter-bold text-[18px] text-accent">{initials(fullName) || "?"}</Text>
              </View>
              <View className="flex-1">
                <Text numberOfLines={2} className="font-inter-bold text-[20px] leading-6 text-white">
                  {fullName}
                </Text>
                <Text numberOfLines={1} className="font-inter text-[13px] text-white/70">
                  {p ? [p.profession || "Profession non renseignée", p.matricule].filter(Boolean).join(" · ") : "Chargement…"}
                </Text>
              </View>
              {p && (
                <View className={`rounded-full px-3 py-1 ${p.active ? "bg-green-100" : "bg-white/20"}`}>
                  <Text className={`font-inter-semibold text-xs ${p.active ? "text-green-700" : "text-white"}`}>
                    {p.active ? "Actif" : "Inactif"}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {status === "loading" ? (
            <SkeletonInfo rows={6} />
          ) : !p ? (
            <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
              <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">
                Impossible de charger ce personnel
              </Text>
              {!!error && <Text className="text-center font-inter text-xs text-muted">{error}</Text>}
              <Pressable onPress={() => load("loading")} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Group title="Identité">
                <InfoRow icon="person-outline" label="Nom complet" value={val(p.name)} />
                <InfoRow icon="male-female-outline" label="Sexe" value={sexeLabel(p.sexe)} bordered />
                <InfoRow icon="ribbon-outline" label="Civilité" value={civilityLabel(p.civility)} bordered />
                <InfoRow
                  icon="calendar-outline"
                  label="Date de naissance"
                  value={born ? `${formatDate(born)} (${ageOf(born)} ans)` : val(p.birth_day)}
                  bordered
                />
                <InfoRow icon="location-outline" label="Lieu de naissance" value={val(p.birth_of)} bordered />
                <InfoRow icon="flag-outline" label="Nationalité" value={val(p.nationality)} bordered />
                <InfoRow icon="water-outline" label="Groupe sanguin" value={val(p.sang)} bordered />
              </Group>

              <Group title="Contact">
                <InfoRow icon="mail-outline" label="E-mail" value={val(p.email)} />
                <InfoRow icon="call-outline" label="Téléphone" value={val(p.phone)} bordered />
                <InfoRow icon="home-outline" label="Résidence" value={val(p.residence)} bordered />
                <InfoRow icon="map-outline" label="Ville" value={val(p.city)} bordered />
                <InfoRow icon="phone-portrait-outline" label="Device" value={val(p.device)} bordered />
              </Group>

              <Group title="Informations professionnelles">
                <InfoRow icon="briefcase-outline" label="Profession" value={val(p.profession)} />
                <InfoRow icon="id-card-outline" label="Matricule" value={val(p.matricule)} bordered />
                <InfoRow icon="document-text-outline" label="Statut d'emploi" value={val(p.statut)} bordered />
                <InfoRow icon="ribbon-outline" label="Grade" value={val(p.grade)} bordered />
                <InfoRow icon="book-outline" label="Spécialité" value={val(p.speciality)} bordered />
                <InfoRow
                  icon="calendar-number-outline"
                  label="Date d'embauche"
                  value={hired ? formatDate(hired) : val(p.recrute_le)}
                  bordered
                />
                {!!p.etab_name && (
                  <InfoRow icon="business-outline" label="Établissement" value={p.etab_name} bordered />
                )}
              </Group>

              <Group title="Compte et suivi">
                {p.user_active !== null && (
                  <InfoRow
                    icon="key-outline"
                    label="Compte de connexion"
                    value={p.user_active ? "Actif" : "Désactivé"}
                  />
                )}
                <InfoRow
                  icon="log-in-outline"
                  label="Dernière connexion"
                  value={p.connected_at ? val(formatDateTime(p.connected_at)) : "Jamais connecté"}
                  bordered={p.user_active !== null}
                />
                <InfoRow icon="time-outline" label="Créé le" value={val(formatDateTime(p.cree_le))} bordered />
                {!!p.modifie_le && (
                  <InfoRow icon="create-outline" label="Modifié le" value={val(formatDateTime(p.modifie_le))} bordered />
                )}
              </Group>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="font-inter-bold text-[12px] uppercase tracking-wider text-primary">{title}</Text>
      <View className="rounded-3xl bg-white px-4 shadow-sm">{children}</View>
    </View>
  );
}

function InfoRow({
  icon,
  label,
  value,
  bordered,
}: {
  icon: IconName;
  label: string;
  value: string;
  bordered?: boolean;
}) {
  return (
    <View className={`flex-row items-center gap-3 py-3.5 ${bordered ? "border-t border-line" : ""}`}>
      <View className="h-9 w-9 items-center justify-center rounded-xl bg-soft">
        <Ionicons name={icon} size={18} color="#2B5EA8" />
      </View>
      <Text className="flex-1 font-inter text-[13px] text-muted">{label}</Text>
      <Text className="max-w-[55%] text-right font-inter-semibold text-[15px] text-ink">{value}</Text>
    </View>
  );
}
