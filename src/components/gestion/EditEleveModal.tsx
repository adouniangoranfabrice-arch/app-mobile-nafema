import { apiErrorMessage } from "@/api/client";
import { Eleve, EleveUpdate } from "@/api/eleves";
import DateField from "@/components/ui/DateField";
import { FormSheet, SectionTitle, SheetModal } from "@/components/ui/FormSheet";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { showToast } from "@/components/ui/Toast";
import { ymd } from "@/utils/dates";
import { useState } from "react";

const GENDERS = [
  { value: "M", label: "Masculin" },
  { value: "F", label: "Féminin" },
];

const pad = (n: number) => String(n).padStart(2, "0");
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** « 2016-01-01 » ou « 01/01/2016 » → Date */
function parseDay(v: string) {
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return ymd(+iso[1], +iso[2], +iso[3]);
  const fr = v.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return fr ? ymd(+fr[3], +fr[2], +fr[1]) : null;
}

type Props = {
  visible: boolean;
  eleve: Eleve | null;
  onClose: () => void;
  onSave: (input: EleveUpdate) => Promise<string>;
};

/** Modifier la fiche d'un élève : PUT /eleves/{eleve} */
export default function EditEleveModal(props: Props) {
  return (
    <SheetModal visible={props.visible && !!props.eleve} onClose={props.onClose}>
      {props.eleve && <Form {...props} eleve={props.eleve} />}
    </SheetModal>
  );
}

function Form({ eleve, onClose, onSave }: Props & { eleve: Eleve }) {
  const [f, setF] = useState({
    name: eleve.nom,
    firstname: eleve.prenoms,
    gender: eleve.gender,
    birth_of: eleve.birth_of,
    nationality: eleve.nationality,
    national_mat: eleve.national_mat,
    numero_extrait: eleve.numero_extrait,
    phone: eleve.phone,
    residence: eleve.residence,
    city: eleve.city,
    groupe_sang: eleve.groupe_sang,
    ancien_ecole: eleve.ancien_ecole,
    observat_medic: eleve.observat_medic,
  });
  const [birth, setBirth] = useState<Date | null>(parseDay(eleve.birth_day));
  const [errors, setErrors] = useState<{ name?: string; firstname?: string; gender?: string }>({});
  const [saving, setSaving] = useState(false);

  const set = (k: keyof typeof f) => (v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    if (k in errors) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const submit = () => {
    const next = {
      name: f.name.trim() ? undefined : "Le nom est obligatoire.",
      firstname: f.firstname.trim() ? undefined : "Les prénoms sont obligatoires.",
      gender: f.gender ? undefined : "Choisissez le sexe.",
    };
    setErrors(next);
    if (next.name || next.firstname || next.gender) return false;
    if (saving) return;
    setSaving(true);
    const input: EleveUpdate = {
      ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])),
      birth_day: birth ? isoDay(birth) : "",
    } as EleveUpdate;
    onSave(input)
      .then((message) => {
        showToast(message);
        onClose();
      })
      .catch((e) => showToast(apiErrorMessage(e), "error"))
      .finally(() => setSaving(false));
  };

  return (
    <FormSheet
      title="Modifier l'élève"
      subtitle={`${eleve.nom} ${eleve.prenoms}`.trim()}
      submitLabel={saving ? "Enregistrement…" : "Enregistrer"}
      showError={Object.values(errors).some(Boolean)}
      onClose={onClose}
      onSubmit={submit}
    >
      <SectionTitle>Identité</SectionTitle>
      <Input label="Nom" icon="person-outline" value={f.name} onChangeText={set("name")} error={errors.name} />
      <Input
        label="Prénoms"
        icon="person-outline"
        value={f.firstname}
        onChangeText={set("firstname")}
        error={errors.firstname}
      />
      <Select
        label="Sexe"
        icon="male-female-outline"
        value={f.gender}
        options={GENDERS}
        onChange={set("gender")}
        error={errors.gender}
      />
      <DateField label="Date de naissance" value={birth} onChange={setBirth} maximumDate={new Date()} />
      <Input label="Lieu de naissance" icon="location-outline" value={f.birth_of} onChangeText={set("birth_of")} />
      <Input label="Nationalité" icon="flag-outline" value={f.nationality} onChangeText={set("nationality")} />
      <Input
        label="Matricule national"
        icon="finger-print-outline"
        value={f.national_mat}
        onChangeText={set("national_mat")}
        autoCapitalize="characters"
      />
      <Input
        label="N° extrait de naissance"
        icon="document-text-outline"
        value={f.numero_extrait}
        onChangeText={set("numero_extrait")}
      />

      <SectionTitle>Contact & santé</SectionTitle>
      <Input
        label="Téléphone"
        icon="call-outline"
        value={f.phone}
        onChangeText={set("phone")}
        keyboardType="phone-pad"
      />
      <Input label="Résidence" icon="home-outline" value={f.residence} onChangeText={set("residence")} />
      <Input label="Ville / Quartier" icon="map-outline" value={f.city} onChangeText={set("city")} />
      <Input label="Groupe sanguin" icon="water-outline" value={f.groupe_sang} onChangeText={set("groupe_sang")} />
      <Input label="Ancienne école" icon="school-outline" value={f.ancien_ecole} onChangeText={set("ancien_ecole")} />
      <Input
        label="Observations médicales"
        icon="medkit-outline"
        value={f.observat_medic}
        onChangeText={set("observat_medic")}
        multiline
      />
    </FormSheet>
  );
}
