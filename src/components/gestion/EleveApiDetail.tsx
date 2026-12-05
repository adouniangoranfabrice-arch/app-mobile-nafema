import { apiErrorMessage } from "@/api/client";
import { Eleve, genderLabel, getEleve } from "@/api/eleves";
import FixedHeader from "@/components/ui/FixedHeader";
import { SkeletonInfo } from "@/components/ui/Skeleton";
import { ageOf, formatDate, ymd } from "@/utils/dates";
import { initials } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

const val = (v: string) => (v.trim() ? v : "—");

/** Fiche d'un élève de la base : GET /eleves/{eleve}, sinon la liste des élèves */
export default function EleveApiDetail({ publicKey, name }: { publicKey: string; name?: string }) {
  const router = useRouter();
  const [eleve, setEleve] = useState<Eleve | null>(null);
  const [status, setStatus] = useState<"loading" | "refreshing" | "idle" | "failed">("loading");
  const [error, setError] = useState("");

  const load = useCallback(
    async (next: "loading" | "refreshing") => {
      setStatus(next);
      try {
        setEleve(await getEleve(publicKey));
        setStatus("idle");
      } catch (e) {
        setError(apiErrorMessage(e));
        setStatus("failed");
      }
    },
    [publicKey],
  );

  useEffect(() => {
    load("loading");
  }, [load]);

  const fullName = eleve ? `${eleve.nom} ${eleve.prenoms}`.trim() : (name ?? "");
  // « 2016-01-01 » → « 1 janv. 2016 (10 ans) » ; un format inattendu reste tel quel
  const m = eleve?.birth_day.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const born = m ? ymd(+m[1], +m[2], +m[3]) : null;
  const birth = born ? `${formatDate(born)} (${ageOf(born)} ans)` : val(eleve?.birth_day ?? "");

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
          <Text className="flex-1 font-inter-bold text-[20px] leading-8 text-ink">Fiche élève</Text>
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
                <Text className="font-inter-bold text-[18px] text-accent">
                  {initials(eleve ? `${eleve.prenoms} ${eleve.nom}` : fullName) || "?"}
                </Text>
              </View>
              <View className="flex-1">
                <Text numberOfLines={2} className="font-inter-bold text-[20px] leading-6 text-white">
                  {fullName || "Élève"}
                </Text>
                <Text numberOfLines={1} className="font-inter text-[13px] text-white/70">
                  {eleve ? [eleve.matricule || "Sans matricule", eleve.etab_name].filter(Boolean).join(" · ") : "Chargement…"}
                </Text>
              </View>
              {eleve && (
                <View className={`rounded-full px-3 py-1 ${eleve.active ? "bg-green-100" : "bg-white/20"}`}>
                  <Text className={`font-inter-semibold text-xs ${eleve.active ? "text-green-700" : "text-white"}`}>
                    {eleve.active ? "Actif" : "Inactif"}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {status === "loading" ? (
            <SkeletonInfo rows={6} />
          ) : !eleve ? (
            <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
              <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">
                Impossible de charger cet élève
              </Text>
              {!!error && <Text className="text-center font-inter text-xs text-muted">{error}</Text>}
              <Pressable onPress={() => load("loading")} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Group title="Identité">
                <InfoRow icon="business-outline" label="Établissement" value={val(eleve.etab_name)} />
                <InfoRow icon="id-card-outline" label="Matricule" value={val(eleve.matricule)} bordered />
                <InfoRow icon="person-outline" label="Nom" value={val(eleve.nom)} bordered />
                <InfoRow icon="person-outline" label="Prénoms" value={val(eleve.prenoms)} bordered />
                <InfoRow icon="male-female-outline" label="Sexe" value={genderLabel(eleve.gender)} bordered />
              </Group>

              <Group title="Naissance et origine">
                <InfoRow icon="calendar-outline" label="Date de naissance" value={birth} />
                <InfoRow icon="location-outline" label="Lieu de naissance" value={val(eleve.birth_of)} bordered />
                <InfoRow icon="flag-outline" label="Nationalité" value={val(eleve.nationality)} bordered />
                <InfoRow icon="finger-print-outline" label="Matricule national" value={val(eleve.national_mat)} bordered />
                <InfoRow icon="document-text-outline" label="Numéro extrait" value={val(eleve.numero_extrait)} bordered />
              </Group>

              <Group title="Contact">
                <InfoRow icon="home-outline" label="Résidence" value={val(eleve.residence)} multiline />
                <InfoRow icon="map-outline" label="Ville / quartier" value={val(eleve.city)} bordered />
                <InfoRow icon="call-outline" label="Téléphone" value={val(eleve.phone)} bordered />
              </Group>

              <Group title="Santé">
                <InfoRow icon="water-outline" label="Groupe sanguin" value={val(eleve.groupe_sang)} />
                <InfoRow
                  icon="medkit-outline"
                  label="Observations médicales"
                  value={val(eleve.observat_medic)}
                  bordered
                  multiline
                />
              </Group>

              <Group title="Scolarité">
                <InfoRow icon="school-outline" label="Établissement précédent" value={val(eleve.ancien_ecole)} multiline />
                {!!eleve.classe_name && (
                  <InfoRow icon="people-outline" label="Classe" value={eleve.classe_name} bordered />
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
  multiline,
}: {
  icon: IconName;
  label: string;
  value: string;
  bordered?: boolean;
  multiline?: boolean;
}) {
  return (
    <View className={`flex-row items-center gap-3 py-3.5 ${bordered ? "border-t border-line" : ""}`}>
      <View className="h-9 w-9 items-center justify-center rounded-xl bg-soft">
        <Ionicons name={icon} size={18} color="#2B5EA8" />
      </View>
      <Text className="flex-1 font-inter text-[13px] text-muted">{label}</Text>
      <Text
        numberOfLines={multiline ? undefined : 1}
        className="max-w-[55%] text-right font-inter-semibold text-[15px] text-ink"
      >
        {value}
      </Text>
    </View>
  );
}
