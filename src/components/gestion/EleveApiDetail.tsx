import { apiErrorMessage } from "@/api/client";
import {
  Eleve,
  genderLabel,
  getEleve,
  inscriptionsOf,
  Tuteur,
  updateEleve,
} from "@/api/eleves";
import EditEleveModal from "@/components/gestion/EditEleveModal";
import ActionButton from "@/components/ui/ActionButton";
import { getParentsEleves, lienLabel } from "@/api/parents";
import { useGestion } from "@/hooks/use-gestion";
import FixedHeader from "@/components/ui/FixedHeader";
import { SkeletonInfo } from "@/components/ui/Skeleton";
import { ageOf, formatDate, ymd } from "@/utils/dates";
import { initials } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useCallback, useEffect, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

const val = (v: string) => (v.trim() ? v : "—");

/** Fiche d'un élève de la base : GET /eleves/{eleve}, sinon la liste des élèves */
export default function EleveApiDetail({
  publicKey,
  name,
}: {
  publicKey: string;
  name?: string;
}) {
  const router = useRouter();
  const { href, canEdit } = useGestion();
  const [editing, setEditing] = useState(false);
  // Le dossier scolaire ne s'ouvre que dans l'espace admin école
  const space = useSegments()[0];
  const adminSchool = space === "(adminschool)";
  // L'espace enseignant n'a pas d'écran d'inscription
  const canInscriptions = adminSchool || space === "(superadmin)";
  const [eleve, setEleve] = useState<Eleve | null>(null);
  const [tuteurs, setTuteurs] = useState<Tuteur[]>([]);
  const [inscription, setInscription] = useState<Eleve | null>(null);
  const [status, setStatus] = useState<
    "loading" | "refreshing" | "idle" | "failed"
  >("loading");
  const [error, setError] = useState("");

  const load = useCallback(
    async (next: "loading" | "refreshing") => {
      setStatus(next);
      try {
        const e = await getEleve(publicKey);
        setEleve(e);
        setStatus("idle");
        // Sans tuteurs dans la fiche : les liens parent - élève (sans téléphone)
        setTuteurs(
          e.tuteurs.length > 0
            ? e.tuteurs
            : await getParentsEleves()
                .then((links) =>
                  links
                    .filter((l) => l.eleve_key === publicKey)
                    .map((l) => ({
                      public_key: l.parent_key,
                      name: l.parent_name,
                      lien: l.lien,
                      phone: "",
                      profession: l.profession,
                      payeur: l.payeur,
                      contact_urgent: l.contact_urgent,
                    })),
                )
                .catch(() => []),
        );
        // Bouton Inscriptions : la plus récente
        setInscription(
          (await inscriptionsOf(publicKey).catch(() => []))[0] ?? null,
        );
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

  const fullName = eleve
    ? `${eleve.nom} ${eleve.prenoms}`.trim()
    : (name ?? "");
  // « 2016-01-01 » ou « 01/01/2016 » → « 1 janv. 2016 (10 ans) » ; un format inattendu reste tel quel
  const iso = eleve?.birth_day.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const fr = eleve?.birth_day.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  const born = iso
    ? ymd(+iso[1], +iso[2], +iso[3])
    : fr
      ? ymd(+fr[3], +fr[2], +fr[1])
      : null;

  const openDossier = () =>
    router.push(
      href("dossier-scolaire", {
        eleve: publicKey,
        name: fullName,
        matricule: eleve?.matricule ?? "",
      }),
    );
  const openInscription = () =>
    inscription &&
    router.push(
      href("inscription-detail", {
        public_key: inscription.inscription_key,
        eleve_key: publicKey,
        eleve_name: fullName,
        matricule: inscription.matricule,
        classe_name: inscription.classe_name,
        annee_name: inscription.annee_name,
        type: inscription.type,
        statut: inscription.statut,
        date: inscription.inscrit_le,
        est_redoublant: inscription.redoublant ? "1" : "0",
      }),
    );
  const birth = born
    ? `${formatDate(born)} (${ageOf(born)} ans)`
    : val(eleve?.birth_day ?? "");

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
          <Text className="flex-1 font-inter-bold text-[20px] leading-8 text-ink">
            Fiche élève
          </Text>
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
                  {initials(
                    eleve ? `${eleve.prenoms} ${eleve.nom}` : fullName,
                  ) || "?"}
                </Text>
              </View>
              <View className="flex-1">
                <Text
                  numberOfLines={2}
                  className="font-inter-bold text-[20px] leading-6 text-white"
                >
                  {fullName || "Élève"}
                </Text>
                <Text
                  numberOfLines={1}
                  className="font-inter text-[13px] text-white/70"
                >
                  {eleve
                    ? [eleve.matricule || "Sans matricule", eleve.etab_name]
                        .filter(Boolean)
                        .join(" · ")
                    : "Chargement…"}
                </Text>
              </View>
              {eleve && (
                <View
                  className={`rounded-full px-3 py-1 ${eleve.active ? "bg-green-100" : "bg-white/20"}`}
                >
                  <Text
                    className={`font-inter-semibold text-xs ${eleve.active ? "text-green-700" : "text-white"}`}
                  >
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
              <Ionicons
                name="cloud-offline-outline"
                size={28}
                color="#9AA7B8"
              />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">
                Impossible de charger cet élève
              </Text>
              {!!error && (
                <Text className="text-center font-inter text-xs text-muted">
                  {error}
                </Text>
              )}
              <Pressable
                onPress={() => load("loading")}
                className="active:opacity-70"
              >
                <Text className="font-inter-semibold text-[14px] text-primary">
                  Réessayer
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Comme sur le site : dossier scolaire et inscriptions */}
              {(adminSchool || canInscriptions) && (
                <View className="flex-row gap-3">
                  {adminSchool && (
                    <TopButton
                      icon="folder-open-outline"
                      label="Dossier scolaire"
                      onPress={openDossier}
                    />
                  )}
                  {canInscriptions && (
                    <TopButton
                      icon="school-outline"
                      label="Inscriptions"
                      onPress={openInscription}
                      disabled={!inscription}
                    />
                  )}
                </View>
              )}
              {canEdit && (
                <ActionButton
                  icon="create-outline"
                  label="Modifier"
                  variant="primary"
                  className="w-full"
                  onPress={() => setEditing(true)}
                />
              )}

              <Group title="Identité" icon="person-outline">
                <InfoRow
                  icon="person-outline"
                  label="Nom"
                  value={val(eleve.nom)}
                />
                <InfoRow
                  icon="person-outline"
                  label="Prénoms"
                  value={val(eleve.prenoms)}
                  bordered
                />
                <InfoRow
                  icon="male-female-outline"
                  label="Sexe"
                  value={genderLabel(eleve.gender)}
                  bordered
                />
                <InfoRow
                  icon="calendar-outline"
                  label="Date de naissance"
                  value={birth}
                  bordered
                />
                <InfoRow
                  icon="location-outline"
                  label="Lieu de naissance"
                  value={val(eleve.birth_of)}
                  bordered
                />
                <InfoRow
                  icon="flag-outline"
                  label="Nationalité"
                  value={val(eleve.nationality)}
                  bordered
                />
                <InfoRow
                  icon="id-card-outline"
                  label="Matricule interne"
                  value={val(eleve.matricule)}
                  bordered
                />
                <InfoRow
                  icon="finger-print-outline"
                  label="Matricule national"
                  value={val(eleve.national_mat)}
                  bordered
                />
                <InfoRow
                  icon="document-text-outline"
                  label="N° extrait de naissance"
                  value={val(eleve.numero_extrait)}
                  bordered
                />
              </Group>

              <Group title="Contact & santé" icon="location-outline">
                <InfoRow
                  icon="call-outline"
                  label="Téléphone"
                  value={val(eleve.phone)}
                />
                <InfoRow
                  icon="home-outline"
                  label="Résidence"
                  value={val(eleve.residence)}
                  bordered
                  multiline
                />
                <InfoRow
                  icon="map-outline"
                  label="Ville / Quartier"
                  value={val(eleve.city)}
                  bordered
                />
                <InfoRow
                  icon="water-outline"
                  label="Groupe sanguin"
                  value={val(eleve.groupe_sang)}
                  bordered
                />
                <InfoRow
                  icon="school-outline"
                  label="Ancienne école"
                  value={val(eleve.ancien_ecole)}
                  bordered
                  multiline
                />
              </Group>

              <Group title="Observations médicales" icon="medkit-outline">
                <Text className="py-4 font-inter text-[14px] text-ink">
                  {eleve.observat_medic.trim() ||
                    "Aucune observation renseignée."}
                </Text>
              </Group>

              <Group
                title={`Tuteurs / Parents (${tuteurs.length})`}
                icon="shield-checkmark-outline"
              >
                {tuteurs.length === 0 ? (
                  <Text className="py-4 font-inter text-[14px] text-muted">
                    Aucun tuteur enregistré.
                  </Text>
                ) : (
                  tuteurs.map((t, n) => (
                    <View
                      key={t.public_key || t.name}
                      className={`gap-2 py-3.5 ${n > 0 ? "border-t border-line" : ""}`}
                    >
                      <View>
                        <Text className="font-inter-semibold text-[15px] text-ink">
                          {t.name}
                        </Text>
                        {!!t.lien && (
                          <Text className="font-inter text-xs text-muted">
                            {lienLabel(t.lien)}
                          </Text>
                        )}
                      </View>
                      <View className="flex-row justify-between">
                        <Text className="font-inter text-[13px] text-muted">
                          Téléphone
                        </Text>
                        <Text className="font-inter-semibold text-[13px] text-ink">
                          {val(t.phone)}
                        </Text>
                      </View>
                      <View className="flex-row justify-between">
                        <Text className="font-inter text-[13px] text-muted">
                          Profession
                        </Text>
                        <Text className="font-inter-semibold text-[13px] text-ink">
                          {val(t.profession)}
                        </Text>
                      </View>
                      <View className="flex-row flex-wrap gap-2">
                        <Tag
                          label={t.payeur ? "Payeur" : "Non payeur"}
                          on={t.payeur}
                        />
                        <Tag
                          label={
                            t.contact_urgent
                              ? "Contact urgence"
                              : "Pas contact urgence"
                          }
                          on={t.contact_urgent}
                        />
                      </View>
                    </View>
                  ))
                )}
              </Group>
            </>
          )}
        </View>
      </ScrollView>

      <EditEleveModal
        visible={editing}
        eleve={eleve}
        onClose={() => setEditing(false)}
        onSave={async (input) => {
          const message = await updateEleve(publicKey, input);
          load("refreshing");
          return message;
        }}
      />
    </View>
  );
}

function TopButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`flex-1 flex-row items-center justify-center gap-2 rounded-2xl border border-line bg-white px-3 py-3 active:opacity-70 ${disabled ? "opacity-50" : ""}`}
    >
      <Ionicons name={icon} size={18} color="#1B2A41" />
      <Text
        numberOfLines={1}
        className="font-inter-semibold text-[14px] text-ink"
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Tag({ label, on }: { label: string; on: boolean }) {
  return (
    <View
      className={`rounded-full px-2.5 py-0.5 ${on ? "bg-green-100" : "bg-slate-100"}`}
    >
      <Text
        className={`font-inter-semibold text-xs ${on ? "text-green-700" : "text-muted"}`}
      >
        {label}
      </Text>
    </View>
  );
}

function Group({
  title,
  icon,
  children,
}: {
  title: string;
  icon: IconName;
  children: ReactNode;
}) {
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-2">
        <Ionicons name={icon} size={16} color="#2B5EA8" />
        <Text className="font-inter-bold text-[12px] uppercase tracking-wider text-primary">
          {title}
        </Text>
      </View>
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
    <View
      className={`flex-row items-center gap-3 py-3.5 ${bordered ? "border-t border-line" : ""}`}
    >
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
