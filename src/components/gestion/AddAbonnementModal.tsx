import { AbonnementInput, MODES_PAIEMENT, STATUTS_ABONNEMENT } from "@/api/abonnements";
import { apiErrorMessage } from "@/api/client";
import { getEtablissements } from "@/api/etablissements";
import { getPlans, Plan } from "@/api/plans";
import { FormSheet, SheetModal } from "@/components/ui/FormSheet";
import Input from "@/components/ui/Input";
import Select, { Option } from "@/components/ui/Select";
import { showToast } from "@/components/ui/Toast";
import { fcfa } from "@/data/finances";
import { useEffect, useState } from "react";
import { Text } from "react-native";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Envoie l'abonnement ; renvoie le message du serveur */
  onSave: (input: AbonnementInput) => Promise<string>;
};

/** Nouvel abonnement (POST /abonnements) : les dates sont calculées par le serveur */
export default function AddAbonnementModal({ visible, onClose, onSave }: Props) {
  return (
    <SheetModal visible={visible} onClose={onClose}>
      <AbonnementForm onClose={onClose} onSave={onSave} />
    </SheetModal>
  );
}

type Errors = Partial<Record<keyof AbonnementInput, string>>;

function AbonnementForm({ onClose, onSave }: Omit<Props, "visible">) {
  const [etablissement, setEtablissement] = useState("");
  const [plan, setPlan] = useState("");
  const [statut, setStatut] = useState("actif");
  const [montant, setMontant] = useState("0");
  const [mode, setMode] = useState("wave");
  const [reference, setReference] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  // Listes de la base
  const [schools, setSchools] = useState<Option[] | null>(null);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [failed, setFailed] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    getEtablissements()
      .then((all) =>
        active &&
        setSchools(
          all
            .filter((e) => e.public_key)
            .map((e) => ({ value: e.public_key, label: e.name }))
            .sort((a, b) => a.label.localeCompare(b.label, "fr")),
        ),
      )
      .catch(() => {
        if (!active) return;
        setSchools([]);
        setFailed((f) => [...f, "établissements"]);
      });
    getPlans()
      .then((all) => active && setPlans(all.filter((p) => p.actif)))
      .catch(() => {
        if (!active) return;
        setPlans([]);
        setFailed((f) => [...f, "plans"]);
      });
    return () => {
      active = false;
    };
  }, []);

  const chosenPlan = plans?.find((p) => p.public_key === plan) ?? null;

  const clear = (k: keyof AbonnementInput) => setErrors((e) => ({ ...e, [k]: undefined }));
  const listError = (what: string) => (failed.includes(what) ? `Impossible de charger les ${what}.` : undefined);

  // Choisir un plan : son prix devient le montant (modifiable)
  const choosePlan = (key: string) => {
    setPlan(key);
    clear("plan");
    const p = plans?.find((x) => x.public_key === key);
    if (p) {
      setMontant(String(p.prix));
      clear("montant");
    }
  };

  const submit = () => {
    if (saving) return;
    const next: Errors = {};
    if (!etablissement) next.etablissement = "Choisissez l'établissement";
    if (!plan) next.plan = "Choisissez le plan";
    if (!statut) next.statut = "Choisissez le statut";
    if (!/^\d+([.,]\d{1,2})?$/.test(montant.trim())) next.montant = "Le montant doit être un nombre (0 si gratuit)";
    if (!mode) next.mode_paiement = "Choisissez le mode de paiement";
    setErrors(next);
    if (Object.keys(next).length > 0) return false;

    setSaving(true);
    onSave({
      etablissement,
      plan,
      statut,
      montant: Number(montant.trim().replace(",", ".")),
      mode_paiement: mode,
      reference: reference.trim(),
    })
      .then((message) => {
        showToast(message);
        onClose();
      })
      .catch((error) => {
        showToast(apiErrorMessage(error), "error");
        setSaving(false);
      });
    return true;
  };

  return (
    <FormSheet
      title="Nouvel abonnement"
      subtitle="Les dates de début et de fin sont calculées d'après la validité du plan"
      submitLabel={saving ? "Envoi…" : "Finaliser l'abonnement"}
      showError={Object.values(errors).some(Boolean)}
      onClose={onClose}
      onSubmit={submit}
    >
      <Select
        label="Établissement *"
        icon="business-outline"
        placeholder={schools ? "Sélectionner un établissement" : "Chargement…"}
        value={etablissement}
        options={schools ?? []}
        searchable
        onChange={(v) => {
          setEtablissement(v);
          clear("etablissement");
        }}
        error={errors.etablissement ?? listError("établissements")}
      />
      <Select
        label="Plan *"
        icon="clipboard-outline"
        placeholder={plans ? "Sélectionner un plan" : "Chargement…"}
        value={plan}
        options={(plans ?? []).map((p) => ({
          value: p.public_key,
          label: `${p.name} · ${p.prix > 0 ? fcfa(p.prix) : "Gratuit"}`,
        }))}
        onChange={choosePlan}
        error={errors.plan ?? listError("plans")}
      />
      {chosenPlan && (
        <Text className="-mt-2 mb-3 font-inter text-xs text-muted">
          Valable {chosenPlan.validite ?? 30} jours à partir d&apos;aujourd&apos;hui ·{" "}
          {chosenPlan.max_eleves ? `jusqu'à ${chosenPlan.max_eleves} élèves` : "élèves illimités"}
        </Text>
      )}
      <Select
        label="Statut *"
        icon="pulse-outline"
        value={statut}
        options={STATUTS_ABONNEMENT}
        onChange={(v) => {
          setStatut(v);
          clear("statut");
        }}
        error={errors.statut}
      />
      <Input
        label="Montant (FCFA) *"
        icon="cash-outline"
        placeholder="0"
        keyboardType="decimal-pad"
        value={montant}
        onChangeText={(t) => {
          setMontant(t.replace(/[^\d.,]/g, ""));
          clear("montant");
        }}
        error={errors.montant}
      />
      <Select
        label="Mode de paiement *"
        icon="card-outline"
        value={mode}
        options={MODES_PAIEMENT}
        onChange={(v) => {
          setMode(v);
          clear("mode_paiement");
        }}
        error={errors.mode_paiement}
      />
      <Input
        label="Référence paiement"
        icon="document-text-outline"
        placeholder="Ex. numéro de transaction"
        autoCapitalize="characters"
        value={reference}
        onChangeText={setReference}
      />
    </FormSheet>
  );
}
