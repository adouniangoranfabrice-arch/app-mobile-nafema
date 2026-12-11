import { apiErrorMessage } from "@/api/client";
import { EvaluationInput } from "@/api/evaluations";
import DateField from "@/components/ui/DateField";
import { FormSheet, SheetModal } from "@/components/ui/FormSheet";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { showToast } from "@/components/ui/Toast";
import { Evaluation, EVALUATION_TYPES } from "@/data/evaluations";
import { toISO } from "@/organisation/helpers";
import { useState } from "react";

type Props = {
  visible: boolean;
  evaluation: Evaluation | null;
  onClose: () => void;
  /** Envoie la modification et renvoie le message du serveur */
  onSave: (publicKey: string, input: EvaluationInput) => Promise<string>;
};

/** Modification d'une évaluation : titre, type, date, note maximale, coefficient */
export default function EditEvaluationModal(props: Props) {
  return (
    <SheetModal visible={props.visible} onClose={props.onClose}>
      {props.evaluation && <Form key={props.evaluation.id} {...props} evaluation={props.evaluation} />}
    </SheetModal>
  );
}

/** « 1,5 » ou « 1.5 » → 1.5 ; null si ce n'est pas un nombre supérieur à 0 */
const toNumber = (v: string) => {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() && Number.isFinite(n) && n > 0 ? n : null;
};

function Form({ evaluation: e, onClose, onSave }: Omit<Props, "evaluation" | "visible"> & { evaluation: Evaluation }) {
  const [titre, setTitre] = useState(e.titre);
  const [type, setType] = useState(e.type);
  const [date, setDate] = useState<Date | null>(Number.isNaN(e.date.getTime()) ? null : e.date);
  const [bareme, setBareme] = useState(String(e.bareme));
  const [coefficient, setCoefficient] = useState(String(e.coefficient));
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  // Un type venu du serveur mais absent de la liste reste sélectionnable
  const types = [...new Set([...EVALUATION_TYPES, ...(e.type ? [e.type] : [])])];
  const clear = (k: string) => setErrors((x) => ({ ...x, [k]: undefined }));

  const submit = () => {
    const sur = toNumber(bareme);
    const coef = toNumber(coefficient);
    const next = {
      titre: titre.trim() ? undefined : "Le titre est obligatoire.",
      date: date ? undefined : "Choisissez la date.",
      bareme: sur === null ? "Indiquez une note maximale valide." : undefined,
      coefficient: coef === null ? "Indiquez un coefficient valide." : undefined,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean) || !date || sur === null || coef === null) return false;
    if (saving) return;
    setSaving(true);
    onSave(e.id, {
      titre: titre.trim(),
      type,
      date_evaluation: toISO(date),
      note_sur: sur,
      coefficient: coef,
      // L'enseignement et la période ne changent pas : renvoyés tels quels
      ...(e.enseignement_key ? { enseignement: e.enseignement_key } : {}),
      ...(e.periode_key ? { periode: e.periode_key } : {}),
    })
      .then((message) => {
        showToast(message);
        onClose();
      })
      .catch((err) => showToast(apiErrorMessage(err), "error"))
      .finally(() => setSaving(false));
  };

  return (
    <FormSheet
      title="Modifier l'évaluation"
      subtitle={[e.classe_name, e.matiere].filter(Boolean).join(" · ") || e.titre}
      submitLabel={saving ? "Enregistrement…" : "Enregistrer"}
      showError={Object.values(errors).some(Boolean)}
      onClose={onClose}
      onSubmit={submit}
    >
      <Input
        label="Titre *"
        icon="text-outline"
        placeholder="Ex. Interrogation 1"
        value={titre}
        onChangeText={(t) => {
          setTitre(t);
          clear("titre");
        }}
        error={errors.titre}
      />
      <Select
        label="Type *"
        icon="layers-outline"
        value={type}
        options={types.map((t) => ({ value: t, label: t }))}
        onChange={setType}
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
        label="Note maximale *"
        icon="ribbon-outline"
        placeholder="Ex. 20"
        keyboardType="decimal-pad"
        value={bareme}
        onChangeText={(t) => {
          setBareme(t);
          clear("bareme");
        }}
        error={errors.bareme}
      />
      <Input
        label="Coefficient *"
        icon="calculator-outline"
        placeholder="Ex. 1"
        keyboardType="decimal-pad"
        value={coefficient}
        onChangeText={(t) => {
          setCoefficient(t);
          clear("coefficient");
        }}
        error={errors.coefficient}
      />
    </FormSheet>
  );
}
