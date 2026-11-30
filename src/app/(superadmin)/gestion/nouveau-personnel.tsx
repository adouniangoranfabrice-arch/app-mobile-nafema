import { apiErrorMessage } from "@/api/client";
import { CIVILITES, GENRES } from "@/api/etablissements";
import { GROUPES_SANGUINS, NATIONALITES } from "@/api/inscriptions";
import { createPersonnel, PersonnelInput, PhotoFile, PROFESSIONS } from "@/api/personnels";
import CheckboxRow from "@/components/ui/CheckboxRow";
import DateField from "@/components/ui/DateField";
import FixedHeader from "@/components/ui/FixedHeader";
import Input from "@/components/ui/Input";
import PhotoPicker from "@/components/ui/PhotoPicker";
import Select, { Option } from "@/components/ui/Select";
import { showToast } from "@/components/ui/Toast";
import { toISO } from "@/organisation/helpers";
import { PHONE_ERROR, PHONE_INPUT, isPhone, toPhone } from "@/utils/phone";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Form = {
  name: string;
  firstname: string;
  sexe: string;
  civility: string;
  birthDay: Date | null;
  birthOf: string;
  nationality: string;
  sang: string;
  email: string;
  phone: string;
  residence: string;
  city: string;
  device: string;
  profession: string;
  matricule: string;
  statut: string;
  grade: string;
  speciality: string;
  recruteLe: Date | null;
  actif: boolean;
};

const EMPTY: Form = {
  name: "",
  firstname: "",
  sexe: "",
  civility: "",
  birthDay: null,
  birthOf: "",
  nationality: "Ivoirienne",
  sang: "",
  email: "",
  phone: "",
  residence: "",
  city: "",
  device: "",
  profession: "",
  matricule: "",
  statut: "",
  grade: "",
  speciality: "",
  recruteLe: null,
  actif: true,
};

type Errors = Partial<Record<keyof Form, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Civilités possibles selon le sexe : M. pour un homme, Mme / Mlle pour une femme, Dr / Pr pour tous */
const civilitesFor = (sexe: string): Option[] =>
  CIVILITES.filter((c) =>
    sexe === "M" ? !["Mme", "Mlle"].includes(c.value) : sexe === "F" ? c.value !== "M" : false,
  );

/** Obligatoires (comme sur le site) : nom, prénoms, e-mail, profession */
function validate(f: Form): Errors {
  const e: Errors = {};
  if (!f.name.trim()) e.name = "Le nom est obligatoire";
  if (!f.firstname.trim()) e.firstname = "Les prénoms sont obligatoires";
  if (!f.email.trim()) e.email = "L'e-mail est obligatoire";
  else if (!EMAIL.test(f.email.trim())) e.email = "Adresse e-mail invalide";
  if (f.phone.trim() && !isPhone(f.phone)) e.phone = PHONE_ERROR;
  if (!f.profession) e.profession = "Choisissez la profession";
  return e;
}

const toInput = (f: Form): PersonnelInput => ({
  name: f.name.trim().toUpperCase(),
  firstname: f.firstname.trim(),
  adresse_email: f.email.trim().toLowerCase(),
  device: f.device,
  phone: f.phone,
  birth_day: f.birthDay ? toISO(f.birthDay) : "",
  birth_of: f.birthOf,
  residence: f.residence,
  city: f.city,
  sexe: f.sexe,
  civility: f.civility,
  sang: f.sang,
  nationality: f.nationality,
  profession: f.profession,
  numero_matricule: f.matricule,
  statut: f.statut,
  pers_grade: f.grade,
  speciality: f.speciality,
  recrute_le: f.recruteLe ? toISO(f.recruteLe) : "",
  actif: f.actif,
});

/** Nouveau personnel : POST /personnels (identité, contact, informations professionnelles, photo) */
export default function NouveauPersonnel() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [photo, setPhoto] = useState<PhotoFile | null>(null);
  const [saving, setSaving] = useState(false);

  /** Met à jour un champ et efface son erreur */
  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  // Changer de sexe retire une civilité qui ne lui correspond plus
  const changeSexe = (sexe: string) => {
    setForm((f) => ({
      ...f,
      sexe,
      civility: civilitesFor(sexe).some((c) => c.value === f.civility) ? f.civility : "",
    }));
  };

  const submit = async () => {
    if (saving) return;
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length > 0) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      showToast("Veuillez corriger les champs en rouge.", "error");
      return;
    }
    setSaving(true);
    try {
      showToast(await createPersonnel(toInput(form), photo));
      router.back();
    } catch (error) {
      showToast(apiErrorMessage(error), "error");
      setSaving(false);
    }
  };

  const today = new Date();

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
          <View className="flex-1">
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">Nouveau personnel</Text>
            <Text className="font-inter text-[13px] text-muted">Créer un nouveau personnel</Text>
          </View>
        </View>
      </FixedHeader>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="w-full max-w-[640px] gap-4 self-center px-5">
            <Section title="Identité">
              <PhotoPicker label="Photo" value={photo} onChange={setPhoto} />
              <Input
                label="Nom *"
                icon="person-outline"
                placeholder="Ex. YAPO"
                autoCapitalize="characters"
                value={form.name}
                onChangeText={(t) => set("name", t)}
                error={errors.name}
              />
              <Input
                label="Prénoms *"
                icon="person-outline"
                placeholder="Ex. Kouassi Marc"
                autoCapitalize="words"
                value={form.firstname}
                onChangeText={(t) => set("firstname", t)}
                error={errors.firstname}
              />
              <Select
                label="Sexe"
                icon="male-female-outline"
                placeholder="—"
                value={form.sexe}
                options={GENRES}
                onChange={changeSexe}
              />
              <Select
                label="Civilité"
                icon="ribbon-outline"
                placeholder={form.sexe ? "—" : "Sélectionnez d'abord le sexe"}
                value={form.civility}
                options={civilitesFor(form.sexe)}
                disabled={!form.sexe}
                onChange={(v) => set("civility", v)}
              />
              <DateField
                label="Date de naissance"
                value={form.birthDay}
                defaultValue={new Date(today.getFullYear() - 30, 0, 1)}
                maximumDate={today}
                onChange={(d) => set("birthDay", d)}
              />
              <Input
                label="Lieu de naissance"
                icon="location-outline"
                placeholder="Ex. Abidjan"
                value={form.birthOf}
                onChangeText={(t) => set("birthOf", t)}
              />
              <Select
                label="Nationalité"
                icon="flag-outline"
                value={form.nationality}
                options={NATIONALITES.map((n) => ({ value: n, label: n }))}
                searchable
                onChange={(v) => set("nationality", v)}
              />
              <Select
                label="Groupe sanguin"
                icon="water-outline"
                placeholder="Groupe sanguin"
                value={form.sang}
                options={GROUPES_SANGUINS.map((g) => ({ value: g, label: g }))}
                onChange={(v) => set("sang", v)}
              />
            </Section>

            <Section title="Contact">
              <Input
                label="E-mail *"
                icon="mail-outline"
                placeholder="nom@exemple.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={form.email}
                onChangeText={(t) => set("email", t)}
                error={errors.email}
              />
              <Input
                label="Téléphone"
                icon="call-outline"
                {...PHONE_INPUT}
                value={form.phone}
                onChangeText={(t) => set("phone", toPhone(t))}
                error={errors.phone}
              />
              <Input
                label="Résidence"
                icon="home-outline"
                placeholder="Ex. Cocody"
                value={form.residence}
                onChangeText={(t) => set("residence", t)}
              />
              <Input
                label="Ville"
                icon="map-outline"
                placeholder="Ex. Abidjan"
                value={form.city}
                onChangeText={(t) => set("city", t)}
              />
              <Input
                label="Device"
                icon="phone-portrait-outline"
                placeholder="Appareil utilisé (facultatif)"
                value={form.device}
                onChangeText={(t) => set("device", t)}
              />
            </Section>

            <Section title="Informations professionnelles">
              <Select
                label="Profession *"
                icon="briefcase-outline"
                placeholder="Sélectionner une profession"
                value={form.profession}
                options={PROFESSIONS}
                searchable
                onChange={(v) => set("profession", v)}
                error={errors.profession}
              />
              <Input
                label="Matricule"
                icon="id-card-outline"
                placeholder="Ex. 123456A"
                autoCapitalize="characters"
                value={form.matricule}
                onChangeText={(t) => set("matricule", t)}
              />
              <Input
                label="Statut d'emploi"
                icon="document-text-outline"
                placeholder="Ex. Fonctionnaire, contractuel…"
                value={form.statut}
                onChangeText={(t) => set("statut", t)}
              />
              <Input
                label="Grade"
                icon="ribbon-outline"
                placeholder="Ex. Professeur certifié"
                value={form.grade}
                onChangeText={(t) => set("grade", t)}
              />
              <Input
                label="Spécialité"
                icon="book-outline"
                placeholder="Ex. Mathématiques"
                value={form.speciality}
                onChangeText={(t) => set("speciality", t)}
              />
              <DateField
                label="Date d'embauche"
                value={form.recruteLe}
                maximumDate={today}
                onChange={(d) => set("recruteLe", d)}
              />
              <CheckboxRow
                checked={form.actif}
                onToggle={() => set("actif", !form.actif)}
                title="Actif"
                description="Décoché : le membre du personnel est inactif"
              />
            </Section>
          </View>
        </ScrollView>

        <View
          className="flex-row gap-3 border-t border-line bg-white px-5 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <Pressable
            onPress={() => router.back()}
            disabled={saving}
            className="h-[54px] flex-1 items-center justify-center rounded-2xl border border-line bg-white active:opacity-80"
          >
            <Text className="font-inter-semibold text-base text-ink">Annuler</Text>
          </Pressable>
          <Pressable
            onPress={submit}
            disabled={saving}
            className={`h-[54px] flex-[1.4] flex-row items-center justify-center gap-2 rounded-2xl bg-primary active:opacity-80 ${saving ? "opacity-70" : ""}`}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="save-outline" size={18} color="#FFFFFF" />
                <Text className="font-inter-semibold text-base text-white">Créer</Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-1 rounded-3xl bg-white p-5 shadow-sm">
      <Text className="mb-3 font-inter-bold text-[12px] uppercase tracking-wider text-primary">{title}</Text>
      {children}
    </View>
  );
}
