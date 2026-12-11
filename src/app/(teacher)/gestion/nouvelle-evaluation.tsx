import { apiErrorMessage } from "@/api/client";
import { Enseignement, getEnseignements } from "@/api/enseignements";
import { createEvaluation } from "@/api/evaluations";
import { getPeriodes, Periode } from "@/api/periodes";
import Button from "@/components/ui/Button";
import DateField from "@/components/ui/DateField";
import FixedHeader from "@/components/ui/FixedHeader";
import Input from "@/components/ui/Input";
import Select, { Option } from "@/components/ui/Select";
import { showFormError, showToast } from "@/components/ui/Toast";
import { useEvaluations } from "@/context/EvaluationsContext";
import { useGestion } from "@/hooks/use-gestion";
import { toISO } from "@/organisation/helpers";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

type Field = "enseignement" | "periode" | "titre" | "type" | "date" | "note_sur" | "coefficient";
type Errors = Partial<Record<Field, string>>;

/** « 1,5 » ou « 1.5 » → 1.5 ; null si ce n'est pas un nombre supérieur à 0 */
const toNumber = (v: string) => {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() && Number.isFinite(n) && n > 0 ? n : null;
};

/** Nouvelle évaluation comme sur le site : POST /evaluations */
export default function NouvelleEvaluation() {
  const router = useRouter();
  const { href } = useGestion();
  const { refresh, evaluations } = useEvaluations();

  const [enseignement, setEnseignement] = useState("");
  const [periode, setPeriode] = useState("");
  const [titre, setTitre] = useState("");
  const [type, setType] = useState("");
  const [date, setDate] = useState<Date | null>(null);
  const [noteSur, setNoteSur] = useState("20");
  const [coefficient, setCoefficient] = useState("1");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  // Listes de choix : les enseignements (GET /enseignements) et les périodes (GET /periodes)
  const [enseignements, setEnseignements] = useState<Enseignement[] | null>(null);
  const [periodes, setPeriodes] = useState<Periode[] | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  // Raison donnée par le serveur quand GET /periodes échoue (statut, message)
  const [periodesError, setPeriodesError] = useState("");

  useEffect(() => {
    let active = true;
    getEnseignements()
      .then((list) => {
        if (!active) return;
        setEnseignements(list);
      })
      .catch(() => {
        if (!active) return;
        setEnseignements([]);
        setFailed((f) => [...f, "enseignements"]);
      });
    getPeriodes()
      .then((list) => {
        if (!active) return;
        setPeriodes([...list].sort((a, b) => a.ordre - b.ordre));
      })
      .catch((e) => {
        if (!active) return;
        // apiErrorMessage écrit aussi « Échec API … » dans le terminal en développement
        const status = (e as { response?: { status?: number } })?.response?.status;
        setPeriodesError(`${apiErrorMessage(e)}${status ? ` (erreur ${status})` : ""}`);
        setPeriodes([]);
        setFailed((f) => [...f, "périodes"]);
      });
    return () => {
      active = false;
    };
  }, []);

  const enseignementOptions: Option[] = (enseignements ?? [])
    .map((e) => ({ value: e.public_key, label: [e.classe, e.matiere].filter(Boolean).join(" - ") }))
    .sort((a, b) => a.label.localeCompare(b.label, "fr", { numeric: true }));

  // Périodes de l'établissement de l'enseignant : celles de l'année de l'enseignement choisi
  // (sans enseignement choisi : les années de tous ses enseignements)
  const chosen = enseignements?.find((e) => e.public_key === enseignement);
  const years = new Set(
    (chosen ? [chosen] : (enseignements ?? [])).map((e) => e.annee_key).filter(Boolean),
  );
  const periodesOfSchool = (periodes ?? []).filter((p) => years.has(p.annee_public_key));
  // Repli si GET /periodes est refusé : les périodes déjà utilisées par les évaluations
  // des enseignements de la même année (vraies données, mais seulement celles déjà utilisées)
  const yearOfEnseignement = (key?: string) =>
    enseignements?.find((e) => e.public_key === key)?.annee_key ?? "";
  const fallbackOptions: Option[] = [
    ...new Map(
      evaluations
        .filter((ev) => ev.periode_key && years.has(yearOfEnseignement(ev.enseignement_key)))
        .map((ev) => [ev.periode_key!, { value: ev.periode_key!, label: ev.periode || "Période" }]),
    ).values(),
  ];
  const periodesDenied = failed.includes("périodes");
  const periodeOptions: Option[] = periodesDenied
    ? fallbackOptions
    : periodesOfSchool.map((p) => ({
        value: p.public_key,
        label: p.annee_name ? `${p.name} (${p.annee_name})` : p.name,
      }));
  const periodeHint =
    !periodes || !enseignements
      ? "Chargement…"
      : periodeOptions.length === 0
        ? periodesDenied
          ? "Périodes indisponibles"
          : "Aucune période pour cette année scolaire"
        : "Sélectionner";

  // Choix d'un enseignement : la période en cours de son année est proposée d'office
  const chooseEnseignement = (key: string) => {
    setEnseignement(key);
    clear("enseignement");
    const year = enseignements?.find((e) => e.public_key === key)?.annee_key;
    if (periodesDenied) {
      // Repli : la période déjà utilisée par les évaluations de cette année (s'il n'y en a qu'une)
      const used = [
        ...new Set(
          evaluations
            .filter((ev) => ev.periode_key && yearOfEnseignement(ev.enseignement_key) === year)
            .map((ev) => ev.periode_key!),
        ),
      ];
      if (!used.includes(periode)) setPeriode(used.length === 1 ? used[0] : "");
      return;
    }
    const ofYear = (periodes ?? []).filter((p) => p.annee_public_key === year);
    if (ofYear.some((p) => p.public_key === periode)) return; // la période choisie reste valable
    const today = toISO(new Date());
    const current = ofYear.find((p) => p.debut.slice(0, 10) <= today && today <= p.fin.slice(0, 10));
    setPeriode(current?.public_key ?? "");
  };

  const clear = (key: Field) => setErrors((e) => ({ ...e, [key]: undefined }));
  const listError = (label: string) => (failed.includes(label) ? `Impossible de charger les ${label}.` : undefined);

  const submit = () => {
    if (saving) return;
    const sur = toNumber(noteSur);
    const coef = toNumber(coefficient);
    const next: Errors = {};
    if (!enseignement) next.enseignement = "Choisissez l'enseignement";
    if (!periode) next.periode = "Choisissez la période";
    if (!titre.trim()) next.titre = "Le titre est obligatoire";
    if (!type.trim()) next.type = "Le type est obligatoire";
    if (!date) next.date = "Choisissez la date";
    if (sur === null) next.note_sur = "La note doit être un nombre supérieur à 0";
    if (coef === null) next.coefficient = "Le coefficient doit être un nombre supérieur à 0";

    setErrors(next);
    if (Object.keys(next).length > 0 || !date || sur === null || coef === null) {
      showFormError();
      return;
    }

    setSaving(true);
    createEvaluation({
      enseignement,
      periode,
      titre: titre.trim(),
      type: type.trim(),
      date_evaluation: toISO(date),
      note_sur: sur,
      coefficient: coef,
      locked: false, // une nouvelle évaluation reste modifiable
    })
      .then((message) => {
        showToast(message);
        refresh();
        router.replace(href("evaluations"));
      })
      .catch((e) => {
        showToast(apiErrorMessage(e), "error");
        setSaving(false);
      });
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
            <Ionicons name="chevron-back" size={22} color="#2B5EA8" />
          </Pressable>
          <View className="flex-1">
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">Nouvelle évaluation</Text>
            <Text className="font-inter text-[13px] text-muted">Créer une évaluation pour un enseignement.</Text>
          </View>
        </View>
      </FixedHeader>

      <ScrollView
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[640px] self-center px-5">
          <Select
            label="Enseignement *"
            icon="library-outline"
            placeholder={enseignements ? "Sélectionner" : "Chargement…"}
            value={enseignement}
            options={enseignementOptions}
            searchable
            onChange={chooseEnseignement}
            error={errors.enseignement ?? listError("enseignements")}
          />

          <Select
            label="Période *"
            icon="time-outline"
            placeholder={periodeHint}
            value={periodeOptions.some((o) => o.value === periode) ? periode : ""}
            options={periodeOptions}
            onChange={(v) => {
              setPeriode(v);
              clear("periode");
            }}
            error={
              errors.periode ??
              (periodeOptions.length === 0 && periodesDenied
                ? `Impossible de charger les périodes : ${periodesError}`
                : undefined)
            }
          />

          <Input
            label="Titre *"
            icon="text-outline"
            placeholder="Ex. Devoir n°1"
            value={titre}
            onChangeText={(t) => {
              setTitre(t);
              clear("titre");
            }}
            error={errors.titre}
          />

          <Input
            label="Type *"
            icon="layers-outline"
            placeholder="Ex. interrogation, devoir, composition"
            value={type}
            onChangeText={(t) => {
              setType(t);
              clear("type");
            }}
            error={errors.type}
          />

          <DateField
            label="Date *"
            value={date}
            onChange={(d) => {
              setDate(d);
              clear("date");
            }}
            error={errors.date}
          />

          <Input
            label="Note sur *"
            icon="ribbon-outline"
            placeholder="Ex. 20"
            value={noteSur}
            onChangeText={(t) => {
              setNoteSur(t);
              clear("note_sur");
            }}
            keyboardType="decimal-pad"
            error={errors.note_sur}
          />

          <Input
            label="Coefficient *"
            icon="calculator-outline"
            placeholder="Ex. 1"
            value={coefficient}
            onChangeText={(t) => {
              setCoefficient(t);
              clear("coefficient");
            }}
            keyboardType="decimal-pad"
            error={errors.coefficient}
          />

          <Button title={saving ? "Création…" : "Créer"} onPress={submit} />
        </View>
      </ScrollView>
    </View>
  );
}
