import { Classe, getClasses } from "@/api/classes";
import { apiErrorMessage } from "@/api/client";
import { createCreneau, JOUR_OPTIONS } from "@/api/emploiDuTemps";
import { Enseignement, getEnseignements } from "@/api/enseignements";
import { getSalles, Salle } from "@/api/salles";
import Button from "@/components/ui/Button";
import DateField, { hhmm } from "@/components/ui/DateField";
import FixedHeader from "@/components/ui/FixedHeader";
import Input from "@/components/ui/Input";
import Select, { Option } from "@/components/ui/Select";
import { showFormError, showToast } from "@/components/ui/Toast";
import { useGestion } from "@/hooks/use-gestion";
import { toISO } from "@/organisation/helpers";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

type Field = "enseignement" | "jour" | "date" | "debut" | "fin";
type Errors = Partial<Record<Field, string>>;

const NO_SALLE = "";

/** Nouveau créneau comme sur le site : POST /emploi-du-temps */
export default function NouveauCreneau() {
  const router = useRouter();
  const { href } = useGestion();

  const [enseignement, setEnseignement] = useState("");
  const [salle, setSalle] = useState(NO_SALLE);
  const [jour, setJour] = useState("1"); // Lundi, comme sur le site
  const [date, setDate] = useState<Date | null>(null);
  const [debut, setDebut] = useState<Date | null>(null);
  const [fin, setFin] = useState<Date | null>(null);
  const [commentaire, setCommentaire] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  // Listes de choix : GET /enseignements et GET /salles
  const [enseignements, setEnseignements] = useState<Enseignement[] | null>(null);
  const [salles, setSalles] = useState<Salle[] | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  // Raison donnée par le serveur quand GET /salles échoue (souvent 403 pour un enseignant)
  const [sallesError, setSallesError] = useState("");
  // Les classes portent leur salle : repli si /salles est refusé, et salle proposée d'office
  const [classes, setClasses] = useState<Classe[]>([]);

  useEffect(() => {
    let active = true;
    getEnseignements()
      .then((list) => active && setEnseignements(list))
      .catch(() => {
        if (!active) return;
        setEnseignements([]);
        setFailed((f) => [...f, "enseignements"]);
      });
    getSalles()
      .then((list) => active && setSalles(list))
      .catch((e) => {
        if (!active) return;
        const status = (e as { response?: { status?: number } })?.response?.status;
        setSallesError(`${apiErrorMessage(e)}${status ? ` (erreur ${status})` : ""}`);
        setSalles([]);
        setFailed((f) => [...f, "salles"]);
      });
    getClasses()
      .then((list) => active && setClasses(list))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const enseignementOptions: Option[] = (enseignements ?? [])
    .map((e) => ({ value: e.public_key, label: [e.classe, e.matiere].filter(Boolean).join(" - ") }))
    .sort((a, b) => a.label.localeCompare(b.label, "fr", { numeric: true }));
  // Les salles de leur table ; si elle est refusée, celles attribuées aux classes (vraies données)
  const sallesDenied = failed.includes("salles");
  const fromClasses = [
    ...new Map(
      classes.filter((c) => c.salle_key && c.salle_name).map((c) => [c.salle_key, { value: c.salle_key, label: c.salle_name }]),
    ).values(),
  ];
  const salleOptions: Option[] = [
    { value: NO_SALLE, label: "Aucune" },
    ...(sallesDenied ? fromClasses : (salles ?? []).map((s) => ({ value: s.public_key, label: s.name })))
      .sort((a, b) => a.label.localeCompare(b.label, "fr", { numeric: true })),
  ];

  const clear = (key: Field) => setErrors((e) => ({ ...e, [key]: undefined }));
  const listError = (label: string) => (failed.includes(label) ? `Impossible de charger les ${label}.` : undefined);

  // Une date de semaine choisit aussi le jour (lundi à vendredi)
  const chooseDate = (d: Date) => {
    setDate(d);
    clear("date");
    const day = d.getDay(); // 0 = dimanche
    if (day >= 1 && day <= 5) {
      setJour(String(day));
      clear("jour");
    }
  };

  const submit = () => {
    if (saving) return;
    const next: Errors = {};
    if (!enseignement) next.enseignement = "Choisissez l'enseignement";
    if (!jour) next.jour = "Choisissez le jour";
    if (!date) next.date = "Choisissez la date";
    if (!debut) next.debut = "Choisissez l'heure de début";
    if (!fin) next.fin = "Choisissez l'heure de fin";
    if (debut && fin && hhmm(fin) <= hhmm(debut)) next.fin = "L'heure de fin doit être après l'heure de début";

    setErrors(next);
    if (Object.keys(next).length > 0 || !date || !debut || !fin) {
      showFormError();
      return;
    }

    setSaving(true);
    createCreneau({
      enseignement,
      ...(salle ? { salle } : {}),
      jour_semaine: Number(jour),
      date_jour: toISO(date),
      heure_debut: hhmm(debut),
      heure_fin: hhmm(fin),
      actif: true, // un nouveau créneau est actif
      ...(commentaire.trim() ? { commentaire: commentaire.trim() } : {}),
    })
      .then((message) => {
        showToast(message);
        router.replace(href("emploi-du-temps"));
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
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">Nouveau créneau</Text>
            <Text className="font-inter text-[13px] text-muted">Ajouter un cours à l'emploi du temps.</Text>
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
            onChange={(v) => {
              setEnseignement(v);
              clear("enseignement");
              // La salle de la classe est proposée d'office (modifiable)
              const classeKey = enseignements?.find((e) => e.public_key === v)?.classe_key;
              const salleKey = classes.find((c) => c.public_key === classeKey)?.salle_key;
              if (salleKey && salleOptions.some((o) => o.value === salleKey)) setSalle(salleKey);
            }}
            error={errors.enseignement ?? listError("enseignements")}
          />

          <Select
            label="Salle"
            icon="business-outline"
            placeholder={salles ? "Aucune" : "Chargement…"}
            value={salle}
            options={salleOptions}
            searchable
            onChange={setSalle}
            error={
              sallesDenied && fromClasses.length === 0
                ? `Impossible de charger les salles : ${sallesError}`
                : undefined
            }
          />

          <Select
            label="Jour *"
            icon="today-outline"
            placeholder="Sélectionner"
            value={jour}
            options={JOUR_OPTIONS}
            onChange={(v) => {
              setJour(v);
              clear("jour");
            }}
            error={errors.jour}
          />

          <DateField label="Date *" value={date} onChange={chooseDate} error={errors.date} />

          <DateField
            label="Heure début *"
            mode="time"
            value={debut}
            defaultValue={atTime(7, 30)}
            onChange={(d) => {
              setDebut(d);
              clear("debut");
            }}
            error={errors.debut}
          />

          <DateField
            label="Heure fin *"
            mode="time"
            value={fin}
            defaultValue={debut ? new Date(debut.getTime() + 55 * 60000) : atTime(8, 25)}
            onChange={(d) => {
              setFin(d);
              clear("fin");
            }}
            error={errors.fin}
          />

          <Input
            label="Commentaire"
            icon="chatbox-ellipses-outline"
            placeholder="Ex : Demi-groupe, cours quinzaine…"
            value={commentaire}
            onChangeText={setCommentaire}
            multiline
          />

          <Button title={saving ? "Création…" : "Créer"} onPress={submit} />
        </View>
      </ScrollView>
    </View>
  );
}

/** Aujourd'hui à l'heure donnée : heure proposée à l'ouverture du sélecteur */
function atTime(h: number, m: number) {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}
