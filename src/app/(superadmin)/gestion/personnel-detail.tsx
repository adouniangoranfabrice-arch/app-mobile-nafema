import { apiErrorMessage } from "@/api/client";
import { deletePersonnel, getPersonnel, PersonnelDetail } from "@/api/personnels";
import ActionButton from "@/components/ui/ActionButton";
import { showToast } from "@/components/ui/Toast";
import { useGestion } from "@/hooks/use-gestion";
import { confirmDelete } from "@/utils/confirm";
import FixedHeader from "@/components/ui/FixedHeader";
import { SkeletonInfo } from "@/components/ui/Skeleton";
import { ageOf, formatDate, formatDateTime, ymd } from "@/utils/dates";
import { initials } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

const val = (v: string) => (v.trim() ? v : "—");

/** « 1996-01-01 » ou « 01/01/1996 » → Date ; null si le format est inattendu */
const parseDay = (v: string) => {
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return ymd(+m[1], +m[2], +m[3]);
  const fr = v.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return fr ? ymd(+fr[3], +fr[2], +fr[1]) : null;
};

/** Date et heure lisibles ; un format déjà lisible (« 10/12/2026 00:14 ») reste tel quel */
const when = (v: string) => (v ? formatDateTime(v) || v : "—");

const sexeLabel = (s: string) => (s === "M" ? "Masculin" : s === "F" ? "Féminin" : "—");

/** Fiche d'un personnel : GET /personnels/{personnel} */
export default function PersonnelDetailScreen() {
  const router = useRouter();
  const { public_key, name } = useLocalSearchParams<{ public_key: string; name?: string }>();
  const { href, canEdit } = useGestion();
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

  // Retour du formulaire de modification : la fiche se recharge
  useFocusEffect(
    useCallback(() => {
      load(p ? "refreshing" : "loading");
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load]),
  );

  const remove = () =>
    p &&
    confirmDelete("Supprimer ce membre du personnel ?", [p.name, p.profession].filter(Boolean).join(" · "), async () => {
      try {
        showToast(await deletePersonnel(p.public_key));
        router.back();
      } catch (e) {
        showToast(apiErrorMessage(e), "error");
      }
    });

  const fullName = p?.name || name || "Personnel";
  // « M YAPO Franck », comme sur le site
  const titled = p?.civility ? `${p.civility} ${fullName}` : fullName;
  const born = p ? parseDay(p.birth_day) : null;
  const hired = p ? parseDay(p.recrute_le) : null;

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
                  {titled}
                </Text>
                <Text numberOfLines={1} className="font-inter text-[13px] text-white/70">
                  {p ? `Matricule : ${p.matricule || "—"}` : "Chargement…"}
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
              <Group title="Informations personnelles">
                <InfoRow icon="person-outline" label="Nom" value={val(p.nom)} />
                <InfoRow icon="person-outline" label="Prénoms" value={val(p.prenoms)} bordered />
                <InfoRow icon="male-female-outline" label="Sexe" value={sexeLabel(p.sexe)} bordered />
                <InfoRow icon="water-outline" label="Groupe sanguin" value={val(p.sang)} bordered />
                <InfoRow
                  icon="calendar-outline"
                  label="Date de naissance"
                  value={born ? `${formatDate(born)} (${ageOf(born)} ans)` : val(p.birth_day)}
                  bordered
                />
                <InfoRow icon="location-outline" label="Lieu de naissance" value={val(p.birth_of)} bordered />
                <InfoRow icon="flag-outline" label="Nationalité" value={val(p.nationality)} bordered />
              </Group>

              <Group title="Coordonnées">
                <InfoRow icon="call-outline" label="Téléphone" value={val(p.phone)} />
                <InfoRow icon="mail-outline" label="Adresse e-mail" value={val(p.email)} bordered />
                <InfoRow icon="location-outline" label="Résidence" value={val(p.residence)} bordered />
              </Group>

              <Group title="Parcours professionnel">
                <InfoRow icon="id-card-outline" label="Matricule" value={val(p.matricule)} />
                <InfoRow icon="briefcase-outline" label="Profession" value={val(p.profession)} bordered />
                <InfoRow icon="ribbon-outline" label="Grade" value={val(p.grade)} bordered />
                <InfoRow icon="book-outline" label="Spécialité" value={val(p.speciality)} bordered />
                <InfoRow icon="document-text-outline" label="Statut" value={val(p.statut)} bordered />
                <InfoRow
                  icon="calendar-number-outline"
                  label="Date de recrutement"
                  value={hired ? formatDate(hired) : val(p.recrute_le)}
                  bordered
                />
              </Group>

              <Group title="Informations système">
                <InfoRow icon="time-outline" label="Créé le" value={when(p.cree_le)} />
                <InfoRow icon="create-outline" label="Dernière modification" value={when(p.modifie_le)} bordered />
                <InfoRow
                  icon="log-in-outline"
                  label="Dernière connexion"
                  value={p.connected_at ? when(p.connected_at) : "Jamais connecté"}
                  bordered
                />
              </Group>

              {/* En bas de la fiche : modifier, supprimer */}
              {canEdit && (
                <View className="flex-row gap-3">
                  <ActionButton
                    icon="create-outline"
                    label="Modifier"
                    variant="primary"
                    className="flex-1"
                    onPress={() => router.push(href("nouveau-personnel", { public_key: p.public_key }))}
                  />
                  <ActionButton
                    icon="trash-outline"
                    label="Supprimer"
                    variant="danger"
                    className="flex-1"
                    onPress={remove}
                  />
                </View>
              )}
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
