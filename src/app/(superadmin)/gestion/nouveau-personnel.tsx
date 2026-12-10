import { apiErrorMessage } from "@/api/client";
import { CIVILITES, GENRES } from "@/api/etablissements";
import { GROUPES_SANGUINS, NATIONALITES } from "@/api/inscriptions";
import { createPersonnel, getPersonnel, PersonnelInput, PhotoFile, PROFESSIONS, updatePersonnel } from "@/api/personnels";
import PasswordReveal from "@/components/gestion/PasswordReveal";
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
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  Text,
  Modal,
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

/** Les trois parties du formulaire */
type Step = 0 | 1 | 2;
const STEPS: { title: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { title: "Identité", icon: "person-outline" },
  { title: "Contact", icon: "call-outline" },
  { title: "Professionnel", icon: "briefcase-outline" },
];

/** Contrôle d'une étape. Obligatoires (comme sur le site) : nom, prénoms, e-mail, profession */
function validate(step: Step, f: Form): Errors {
  const e: Errors = {};
  if (step === 0) {
    if (!f.name.trim()) e.name = "Le nom est obligatoire";
    if (!f.firstname.trim()) e.firstname = "Les prénoms sont obligatoires";
  }
  if (step === 1) {
    if (!f.email.trim()) e.email = "L'e-mail est obligatoire";
    else if (!EMAIL.test(f.email.trim())) e.email = "Adresse e-mail invalide";
    if (f.phone.trim() && !isPhone(f.phone)) e.phone = PHONE_ERROR;
  }
  if (step === 2) {
    if (!f.profession) e.profession = "Choisissez la profession";
  }
  return e;
}

/** « 1996-01-01 » ou « 01/01/1996 » → Date */
function parseDay(v: string) {
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3]);
  const fr = v.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return fr ? new Date(+fr[3], +fr[2] - 1, +fr[1]) : null;
}

const toInput = (f: Form): PersonnelInput => ({
  name: f.name.trim().toUpperCase(),
  firstname: f.firstname.trim(),
  adresse_email: f.email.trim().toLowerCase(),
  phone: f.phone,
  birth_day: f.birthDay ? toISO(f.birthDay) : "",
  birth_of: f.birthOf,
  residence: f.residence,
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
  // Avec public_key : modification d'un personnel existant (formulaire prérempli)
  const { public_key: editKey } = useLocalSearchParams<{ public_key?: string }>();
  const editing = !!editKey;
  const [loadingEdit, setLoadingEdit] = useState(editing);
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [photo, setPhoto] = useState<PhotoFile | null>(null);
  const [saving, setSaving] = useState(false);
  // Identifiants du compte créé : affichés 3 minutes dans une pop-up, puis oubliés
  const [access, setAccess] = useState<{ name: string; email: string; password: string } | null>(null);

  // Fin des 3 minutes ou fermeture : le mot de passe n’est plus gardé, on revient à la liste
  const closeAccess = useCallback(() => {
    setAccess(null);
    router.back();
  }, [router]);
  useEffect(() => {
    if (!editKey) return;
    getPersonnel(editKey)
      .then((p) => {
        const profession =
          PROFESSIONS.find((x) => x.value.toLowerCase() === p.profession.toLowerCase())?.value ?? p.profession;
        setForm({
          name: p.nom,
          firstname: p.prenoms,
          sexe: p.sexe,
          civility: p.civility,
          birthDay: parseDay(p.birth_day),
          birthOf: p.birth_of,
          nationality: p.nationality || "Ivoirienne",
          sang: p.sang,
          email: p.email,
          phone: p.phone,
          residence: p.residence,
          profession,
          matricule: p.matricule,
          statut: p.statut,
          grade: p.grade,
          speciality: p.speciality,
          recruteLe: parseDay(p.recrute_le),
          actif: p.active,
        });
      })
      .catch((e) => showToast(apiErrorMessage(e), "error"))
      .finally(() => setLoadingEdit(false));
  }, [editKey]);

  const [step, setStep] = useState<Step>(0);
  const [visited, setVisited] = useState<Set<Step>>(new Set([0]));

  // Changer d'étape : on repart en haut de la page
  const goTo = (next: Step) => {
    setStep(next);
    setVisited((v) => new Set(v).add(next));
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  // « Suivant » contrôle l'étape en cours ; on peut toujours revenir en arrière
  const next = () => {
    const e = validate(step, form);
    setErrors(e);
    if (Object.keys(e).length > 0) {
      showToast("Veuillez corriger les champs en rouge.", "error");
      return;
    }
    goTo((step + 1) as Step);
  };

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
    // Tout est contrôlé : on ouvre la première étape qui a une erreur
    for (const s of [0, 1, 2] as Step[]) {
      const e = validate(s, form);
      if (Object.keys(e).length > 0) {
        setErrors(e);
        goTo(s);
        showToast(`Étape « ${STEPS[s].title} » : veuillez corriger les champs en rouge.`, "error");
        return;
      }
    }
    setSaving(true);
    try {
      const input = toInput(form);
      if (editKey) {
        showToast(await updatePersonnel(editKey, input, photo));
        router.back();
        return;
      }
      const { message, password } = await createPersonnel(input, photo);
      showToast(message);
      if (password) {
        // Le formulaire reste derrière la pop-up jusqu’à sa fermeture
        setAccess({ name: `${input.name} ${input.firstname}`.trim(), email: input.adresse_email, password });
      } else {
        router.back();
      }
    } catch (error) {
      showToast(apiErrorMessage(error), "error");
      setSaving(false);
    }
  };

  const today = new Date();
  const last = step === STEPS.length - 1;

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
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">
              {editing ? "Modifier le personnel" : "Nouveau personnel"}
            </Text>
            <Text className="font-inter text-[13px] text-muted">
              Étape {step + 1} sur {STEPS.length} · {STEPS[step].title}
            </Text>
          </View>
        </View>

        {/* Étapes : on peut revenir à une étape déjà ouverte */}
        <View className="flex-row gap-2">
          {STEPS.map((s, i) => {
            const active = i === step;
            const done = visited.has(i as Step) && i < step;
            const reachable = visited.has(i as Step);
            return (
              <Pressable
                key={s.title}
                disabled={!reachable || active}
                onPress={() => goTo(i as Step)}
                accessibilityRole="button"
                accessibilityState={{ selected: active, disabled: !reachable }}
                accessibilityLabel={`Étape ${i + 1} : ${s.title}`}
                className="flex-1 active:opacity-80"
              >
                <View className={`h-1.5 rounded-full ${active || done ? "bg-primary" : "bg-line"}`} />
                <View className="mt-1.5 flex-row items-center gap-1">
                  <Ionicons
                    name={done ? "checkmark-circle" : s.icon}
                    size={14}
                    color={active || done ? "#2B5EA8" : "#9AA7B8"}
                  />
                  <Text
                    numberOfLines={1}
                    className={`flex-1 font-inter-semibold text-[12px] ${active || done ? "text-primary" : "text-muted"}`}
                  >
                    {s.title}
                  </Text>
                </View>
              </Pressable>
            );
          })}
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
            {loadingEdit && (
              <View className="items-center gap-2 py-10">
                <ActivityIndicator color="#2B5EA8" />
                <Text className="font-inter text-[13px] text-muted">Chargement du personnel…</Text>
              </View>
            )}
            {!loadingEdit && step === 0 && (
            <Section title="Identité">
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
            )}

            {!loadingEdit && step === 1 && (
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
            </Section>
            )}

            {!loadingEdit && step === 2 && (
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
              <PhotoPicker label="Photo" value={photo} onChange={setPhoto} />
              <CheckboxRow
                checked={form.actif}
                onToggle={() => set("actif", !form.actif)}
                title="Actif"
                description="Décoché : le membre du personnel est inactif"
              />
            </Section>
            )}
          </View>
        </ScrollView>

        {/* Navigation entre les étapes */}
        <View
          className="gap-2 border-t border-line bg-white px-5 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <View className="flex-row gap-3">
            {step > 0 && (
              <Pressable
                onPress={() => goTo((step - 1) as Step)}
                disabled={saving}
                className="h-[54px] flex-1 flex-row items-center justify-center gap-2 rounded-2xl border border-line bg-white active:opacity-80"
              >
                <Ionicons name="chevron-back" size={18} color="#2B5EA8" />
                <Text className="font-inter-semibold text-base text-primary">Précédent</Text>
              </Pressable>
            )}
            <Pressable
              onPress={last ? submit : next}
              disabled={saving || loadingEdit}
              className={`h-[54px] flex-[1.4] flex-row items-center justify-center gap-2 rounded-2xl bg-primary active:opacity-80 ${saving ? "opacity-70" : ""}`}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  {last && <Ionicons name="save-outline" size={18} color="#FFFFFF" />}
                  <Text className="font-inter-semibold text-base text-white">{last ? (editing ? "Enregistrer" : "Créer") : "Suivant"}</Text>
                  {!last && <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />}
                </>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Mot de passe généré : pop-up de 3 minutes */}
      <Modal
        visible={!!access}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeAccess}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-5">
          <View className="w-full max-w-[480px] gap-3">
            <View className="flex-row items-center gap-2 rounded-2xl bg-white px-4 py-3">
              <Ionicons name="checkmark-circle" size={20} color="#15803D" />
              <Text className="flex-1 font-inter-semibold text-[14px] text-ink">Personnel créé avec succès</Text>
            </View>
            {access && (
              <PasswordReveal
                title="Accès du personnel"
                recipient="à la personne concernée"
                school={access.name}
                email={access.email}
                password={access.password}
                onDone={closeAccess}
              />
            )}
          </View>
        </View>
      </Modal>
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
