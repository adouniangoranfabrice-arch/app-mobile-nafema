import { apiErrorMessage } from "@/api/client";
import { getAllMatieres } from "@/api/matieres";
import { getNiveaux } from "@/api/niveaux";
import { Programme, ProgrammeInput } from "@/api/programmes";
import { getSeries } from "@/api/series";
import { FormSheet, SheetModal } from "@/components/ui/FormSheet";
import Input from "@/components/ui/Input";
import Select, { Option } from "@/components/ui/Select";
import { showToast } from "@/components/ui/Toast";
import { useEffect, useState } from "react";

type Props = {
  visible: boolean;
  programme: Programme | null;
  onClose: () => void;
  onSave: (publicKey: string, input: ProgrammeInput) => Promise<string>;
};

/** Modifier un programme : matière, niveau, série, coefficient, volume horaire */
export default function EditProgrammeModal(props: Props) {
  return (
    <SheetModal visible={props.visible && !!props.programme} onClose={props.onClose}>
      {props.programme && <Form {...props} programme={props.programme} />}
    </SheetModal>
  );
}

/** « 1,5 » ou « 1.5 » → 1.5 ; null si ce n'est pas un nombre positif */
const toNumber = (v: string) => {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() && Number.isFinite(n) && n > 0 ? n : null;
};

/** Garde l'option actuelle même si la liste ne la contient pas (encore) */
const withCurrent = (list: Option[], value: string, label: string) =>
  value && !list.some((o) => o.value === value) ? [{ value, label: label || value }, ...list] : list;

function Form({ programme: p, onClose, onSave }: Props & { programme: Programme }) {
  const [matiere, setMatiere] = useState(p.matiere_key);
  const [niveau, setNiveau] = useState(p.niveau_key);
  const [serie, setSerie] = useState(p.serie_key);
  const [coefficient, setCoefficient] = useState(p.coefficient !== null ? String(p.coefficient) : "");
  const [volume, setVolume] = useState(p.volume_horaire !== null ? String(p.volume_horaire) : "");
  const [options, setOptions] = useState<{ matieres: Option[]; niveaux: Option[]; series: Option[] }>({
    matieres: [],
    niveaux: [],
    series: [],
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  // Listes de choix ; une liste qui ne charge pas laisse au moins la valeur actuelle
  useEffect(() => {
    Promise.all([
      getAllMatieres().catch(() => []),
      getNiveaux().catch(() => []),
      getSeries().catch(() => []),
    ]).then(([m, n, s]) =>
      setOptions({
        matieres: m.map((x) => ({ value: x.public_key, label: x.code ? `${x.name} (${x.code})` : x.name })),
        niveaux: n.map((x) => ({ value: x.public_key, label: x.name })),
        series: s.map((x) => ({ value: x.public_key, label: x.libelle })),
      }),
    );
  }, []);

  const submit = () => {
    const coef = toNumber(coefficient);
    const vol = toNumber(volume);
    const next = {
      matiere: matiere ? undefined : "Choisissez la matière.",
      niveau: niveau ? undefined : "Choisissez le niveau.",
      coefficient: coef === null ? "Indiquez un coefficient valide." : undefined,
      volume: vol === null ? "Indiquez un volume horaire valide." : undefined,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean) || coef === null || vol === null) return false;
    if (saving) return;
    setSaving(true);
    onSave(p.public_key, {
      matiere,
      niveau,
      serie: serie || null,
      coefficient: coef,
      volume_horaire_hebdo: vol,
    })
      .then((message) => {
        showToast(message);
        onClose();
      })
      .catch((e) => showToast(apiErrorMessage(e), "error"))
      .finally(() => setSaving(false));
  };

  const clear = (k: string) => setErrors((e) => ({ ...e, [k]: undefined }));

  return (
    <FormSheet
      title="Modifier le programme"
      subtitle={[p.matiere, p.niveau].filter(Boolean).join(" · ")}
      submitLabel={saving ? "Enregistrement…" : "Enregistrer"}
      showError={Object.values(errors).some(Boolean)}
      onClose={onClose}
      onSubmit={submit}
    >
      <Select
        label="Matière"
        icon="book-outline"
        value={matiere}
        options={withCurrent(options.matieres, p.matiere_key, p.matiere)}
        onChange={(v) => {
          setMatiere(v);
          clear("matiere");
        }}
        searchable
        error={errors.matiere}
      />
      <Select
        label="Niveau"
        icon="layers-outline"
        value={niveau}
        options={withCurrent(options.niveaux, p.niveau_key, p.niveau)}
        onChange={(v) => {
          setNiveau(v);
          clear("niveau");
        }}
        error={errors.niveau}
      />
      <Select
        label="Série (facultatif)"
        icon="git-branch-outline"
        value={serie}
        options={[{ value: "", label: "Aucune série" }, ...withCurrent(options.series, p.serie_key, p.serie)]}
        onChange={setSerie}
      />
      <Input
        label="Coefficient"
        icon="calculator-outline"
        placeholder="Ex. 2"
        keyboardType="decimal-pad"
        value={coefficient}
        onChangeText={(v) => {
          setCoefficient(v);
          clear("coefficient");
        }}
        error={errors.coefficient}
      />
      <Input
        label="Volume horaire (heures par semaine)"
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
    </FormSheet>
  );
}
