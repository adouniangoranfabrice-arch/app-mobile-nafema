import { getClasses } from "@/api/classes";
import { apiErrorMessage } from "@/api/client";
import { EnseignementInput } from "@/api/enseignements";
import { getAllMatieres } from "@/api/matieres";
import { getPersonnels, isEnseignant } from "@/api/personnels";
import CheckboxRow from "@/components/ui/CheckboxRow";
import { FormSheet, SheetModal } from "@/components/ui/FormSheet";
import Input from "@/components/ui/Input";
import Select, { Option } from "@/components/ui/Select";
import { showToast } from "@/components/ui/Toast";
import { useEffect, useState } from "react";
import { View } from "react-native";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Envoie l'enseignement et renvoie le message du serveur */
  onSave: (input: EnseignementInput) => Promise<string>;
};

/** Nouvel enseignement, comme sur le site : classe, matière, enseignant, coefficient, volume horaire, enseignant principal */
export default function AddEnseignementModal(props: Props) {
  return (
    <SheetModal visible={props.visible} onClose={props.onClose}>
      <Form {...props} />
    </SheetModal>
  );
}

/** « 1,5 » ou « 1.5 » → 1.5 ; null si ce n'est pas un nombre (au moins min) */
const toNumber = (v: string, min: number) => {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() && Number.isFinite(n) && n >= min ? n : null;
};

type Lists = { classes: Option[]; matieres: Option[]; enseignants: Option[] };

function Form({ onClose, onSave }: Omit<Props, "visible">) {
  const [classe, setClasse] = useState("");
  const [matiere, setMatiere] = useState("");
  const [enseignant, setEnseignant] = useState("");
  const [coefficient, setCoefficient] = useState("1");
  const [volume, setVolume] = useState("");
  const [isPp, setIsPp] = useState(false);
  const [lists, setLists] = useState<Lists | null>(null);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  // Listes de choix ; une liste qui ne charge pas reste vide sans bloquer les autres
  useEffect(() => {
    let active = true;
    Promise.all([
      getClasses().catch(() => []),
      getAllMatieres().catch(() => []),
      getPersonnels().catch(() => []),
    ]).then(([c, m, p]) => {
      if (!active) return;
      setLists({
        classes: c.map((x) => ({
          value: x.public_key,
          label: x.niveau_name ? `${x.name} (${x.niveau_name})` : x.name,
        })),
        matieres: m.map((x) => ({ value: x.public_key, label: x.code ? `${x.name} (${x.code})` : x.name })),
        // Seulement les personnels au rôle enseignant
        enseignants: p.filter(isEnseignant).map((x) => ({ value: x.public_key, label: x.name })),
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const loading = lists ? undefined : "Chargement…";
  const clear = (k: string) => setErrors((e) => ({ ...e, [k]: undefined }));

  const submit = () => {
    const coef = toNumber(coefficient, 0.01);
    const vol = volume.trim() ? toNumber(volume, 0) : undefined;
    const next = {
      classe: classe ? undefined : "Choisissez la classe.",
      matiere: matiere ? undefined : "Choisissez la matière.",
      coef: coef === null ? "Indiquez un coefficient valide." : undefined,
      volume: vol === null ? "Indiquez un volume horaire valide." : undefined,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean) || coef === null || vol === null) return false;
    if (saving) return;
    setSaving(true);
    onSave({
      classe,
      matiere,
      ...(enseignant ? { enseignant } : {}),
      is_pp: isPp,
      coef,
      ...(vol !== undefined ? { volum_horai: vol } : {}),
    })
      .then((message) => {
        showToast(message);
        onClose();
      })
      .catch((e) => showToast(apiErrorMessage(e), "error"))
      .finally(() => setSaving(false));
  };

  return (
    <FormSheet
      title="Nouvel enseignement"
      subtitle="Créer un nouvel enseignement"
      submitLabel={saving ? "Enregistrement…" : "Créer"}
      showError={Object.values(errors).some(Boolean)}
      onClose={onClose}
      onSubmit={submit}
    >
      <Select
        label="Classe *"
        icon="people-outline"
        placeholder={loading ?? "Rechercher ou sélectionner une classe…"}
        value={classe}
        options={lists?.classes ?? []}
        onChange={(v) => {
          setClasse(v);
          clear("classe");
        }}
        searchable
        error={errors.classe}
      />
      <Select
        label="Matière *"
        icon="book-outline"
        placeholder={loading ?? "Rechercher ou sélectionner une matière…"}
        value={matiere}
        options={lists?.matieres ?? []}
        onChange={(v) => {
          setMatiere(v);
          clear("matiere");
        }}
        searchable
        error={errors.matiere}
      />
      <Select
        label="Enseignant"
        icon="person-outline"
        placeholder={loading ?? "Rechercher ou sélectionner un enseignant…"}
        value={enseignant}
        options={lists?.enseignants ?? []}
        onChange={setEnseignant}
        searchable
      />
      <Input
        label="Coefficient *"
        icon="calculator-outline"
        placeholder="Ex. 1"
        keyboardType="decimal-pad"
        value={coefficient}
        onChangeText={(v) => {
          setCoefficient(v);
          clear("coef");
        }}
        error={errors.coef}
      />
      <Input
        label="Volume horaire hebdomadaire (h)"
        icon="time-outline"
        placeholder="Ex. 4"
        keyboardType="decimal-pad"
        value={volume}
        onChangeText={(v) => {
          setVolume(v);
          clear("volume");
        }}
        error={errors.volume}
      />
      <View className="mb-5">
        <CheckboxRow checked={isPp} onToggle={() => setIsPp((v) => !v)} title="Enseignant principal" />
      </View>
    </FormSheet>
  );
}
