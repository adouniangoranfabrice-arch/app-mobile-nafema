import { apiErrorMessage } from "@/api/client";
import { getAllMatieres } from "@/api/matieres";
import { getNiveaux } from "@/api/niveaux";
import { Programme, ProgrammeInput } from "@/api/programmes";
import { getSeries } from "@/api/series";
import { FormSheet, SheetModal } from "@/components/ui/FormSheet";
import Input from "@/components/ui/Input";
import Select, { Option } from "@/components/ui/Select";
import { showToast } from "@/components/ui/Toast";
import { isLycee } from "@/utils/niveaux";
import { useEffect, useState } from "react";

type Props = {
  visible: boolean;
  /** null : nouveau programme */
  programme: Programme | null;
  onClose: () => void;
  /** publicKey null : création */
  onSave: (publicKey: string | null, input: ProgrammeInput) => Promise<string>;
};

/** Nouveau programme ou modification : niveau, série, matière, coefficient, volume horaire */
export default function EditProgrammeModal(props: Props) {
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

/** Garde l'option actuelle même si la liste ne la contient pas (encore) */
const withCurrent = (list: Option[], value: string, label: string) =>
  value && !list.some((o) => o.value === value) ? [{ value, label: label || value }, ...list] : list;

function Form({ programme: p, onClose, onSave }: Props) {
  // Nouveau programme : coefficient 1 et volume horaire 0, comme sur le site
  const [matiere, setMatiere] = useState(p?.matiere_key ?? "");
  const [niveau, setNiveau] = useState(p?.niveau_key ?? "");
  const [serie, setSerie] = useState(p?.serie_key ?? "");
  const [coefficient, setCoefficient] = useState(p ? (p.coefficient !== null ? String(p.coefficient) : "") : "1");
  const [volume, setVolume] = useState(p ? (p.volume_horaire !== null ? String(p.volume_horaire) : "0") : "0");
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

  // Série : seulement pour la Seconde, la Première et la Terminale (obligatoire alors)
  const niveauOptions = withCurrent(options.niveaux, p?.niveau_key ?? "", p?.niveau ?? "");
  const niveauName = niveauOptions.find((o) => o.value === niveau)?.label ?? "";
  const avecSerie = isLycee(niveauName);

  const submit = () => {
    const coef = toNumber(coefficient, 0.01);
    const vol = toNumber(volume || "0", 0);
    const next = {
      matiere: matiere ? undefined : "Choisissez la matière.",
      niveau: niveau ? undefined : "Choisissez le niveau.",
      serie: avecSerie && !serie ? "Choisissez la série." : undefined,
      coefficient: coef === null ? "Indiquez un coefficient valide." : undefined,
      volume: vol === null ? "Indiquez un volume horaire valide." : undefined,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean) || coef === null || vol === null) return false;
    if (saving) return;
    setSaving(true);
    onSave(p?.public_key ?? null, {
      niveau,
      serie: avecSerie ? serie || null : null,
      matiere,
      coefficient: coef,
      volume_horaire: vol,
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
      title={p ? "Modifier le programme" : "Nouveau programme"}
      subtitle={p ? [p.matiere, p.niveau].filter(Boolean).join(" · ") : "Créer un nouveau programme"}
      submitLabel={saving ? "Enregistrement…" : p ? "Enregistrer" : "Créer"}
      showError={Object.values(errors).some(Boolean)}
      onClose={onClose}
      onSubmit={submit}
    >
      <Select
        label="Niveau"
        icon="layers-outline"
        value={niveau}
        options={niveauOptions}
        onChange={(v) => {
          setNiveau(v);
          clear("niveau");
        }}
        error={errors.niveau}
      />
      {avecSerie && (
        <Select
          label="Série"
          icon="git-branch-outline"
          placeholder="Sélectionner une série"
          value={serie}
          options={withCurrent(options.series, p?.serie_key ?? "", p?.serie ?? "")}
          onChange={(v) => {
            setSerie(v);
            clear("serie");
          }}
          error={errors.serie}
        />
      )}
      <Select
        label="Matière"
        icon="book-outline"
        value={matiere}
        options={withCurrent(options.matieres, p?.matiere_key ?? "", p?.matiere ?? "")}
        onChange={(v) => {
          setMatiere(v);
          clear("matiere");
        }}
        searchable
        error={errors.matiere}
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
        label="Volume horaire (heures par semaine, facultatif)"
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
