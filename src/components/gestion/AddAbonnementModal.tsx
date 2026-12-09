import { Abonnement, AbonnementInput, AbonnementUpdate, MODES_PAIEMENT, STATUTS_ABONNEMENT } from "@/api/abonnements";
import { apiErrorMessage } from "@/api/client";
import { getEtablissements } from "@/api/etablissements";
import { getPlans, Plan } from "@/api/plans";
import { FormSheet, SheetModal } from "@/components/ui/FormSheet";
import Input from "@/components/ui/Input";
import Select, { Option } from "@/components/ui/Select";
import { showToast } from "@/components/ui/Toast";
import { fcfa } from "@/data/finances";
import { formatDate, ymd } from "@/utils/dates";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

type Props = {
  visible: boolean;
  /** L'abonnement à modifier ; absent : nouvel abonnement */
  abonnement?: Abonnement | null;
  onClose: () => void;
  /** Création : envoie l'abonnement ; renvoie le message du serveur */
  onSave?: (input: AbonnementInput) => Promise<string>;
  /** Modification : envoie les changements de l'abonnement donné */
  onUpdate?: (publicKey: string, input: AbonnementUpdate) => Promise<string>;
};

/** Nouvel abonnement (POST /abonnements) ou modification (PUT) : les dates sont calculées par le serveur */
export default function AddAbonnementModal({ visible, abonnement, onClose, onSave, onUpdate }: Props) {
  return (
    <SheetModal visible={visible} onClose={onClose}>
      <AbonnementForm
        key={abonnement?.public_key ?? "nouveau"}
        abonnement={abonnement ?? null}
        onClose={onClose}
        onSave={onSave}
        onUpdate={onUpdate}
      />
    </SheetModal>
  );
}

/** « 2026-12-09 » → « 9 déc. 2026 » */
const day = (v: string) => {
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? formatDate(ymd(+m[1], +m[2], +m[3])) : v || "—";
};

type Errors = Partial<Record<keyof AbonnementInput, string>>;

function AbonnementForm({
  abonnement,
  onClose,
  onSave,
  onUpdate,
}: Omit<Props, "visible" | "abonnement"> & { abonnement: Abonnement | null }) {
  const isEdit = !!abonnement;
  const [etablissement, setEtablissement] = useState(abonnement?.etab_key ?? "");
  const [plan, setPlan] = useState(abonnement?.plan_key ?? "");
  const [statut, setStatut] = useState(abonnement?.statut || "actif");
  const [montant, setMontant] = useState(abonnement ? String(abonnement.montant) : "0");
  const [mode, setMode] = useState("wave");
  const [reference, setReference] = useState(abonnement?.reference_paiement || abonnement?.reference || "");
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
    if (!isEdit && !mode) next.mode_paiement = "Choisissez le mode de paiement";
    setErrors(next);
    if (Object.keys(next).length > 0) return false;

    const common = {
      etablissement,
      plan,
      statut,
      montant: Number(montant.trim().replace(",", ".")),
      reference: reference.trim(),
    };
    const send =
      isEdit && onUpdate
        ? onUpdate(abonnement.public_key, common)
        : onSave
          ? onSave({ ...common, mode_paiement: mode })
          : Promise.reject(new Error("Enregistrement indisponible"));

    setSaving(true);
    send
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
      title={isEdit ? "Modifier l'abonnement" : "Nouvel abonnement"}
      subtitle={
        isEdit ? abonnement.etab_name : "Les dates de début et de fin sont calculées d'après la validité du plan"
      }
      submitLabel={saving ? "Envoi…" : isEdit ? "Enregistrer" : "Finaliser l'abonnement"}
      showError={Object.values(errors).some(Boolean)}
      onClose={onClose}
      onSubmit={submit}
    >
      <Select
        label="Établissement *"
        icon="business-outline"
        placeholder={schools ? "Sélectionner un établissement" : "Chargement…"}
        value={etablissement}
        options={[
          ...(schools ?? []),
          // L’établissement de l’abonnement reste sélectionné même absent de la liste
          ...(abonnement && abonnement.etab_key && !schools?.some((o) => o.value === abonnement.etab_key)
            ? [{ value: abonnement.etab_key, label: abonnement.etab_name || "Établissement" }]
            : []),
        ]}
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
        options={[
          ...(plans ?? []).map((p) => ({
            value: p.public_key,
            label: `${p.name} (${p.validite ?? 30} jours) · ${p.prix > 0 ? fcfa(p.prix) : "Gratuit"}`,
          })),
          ...(abonnement && abonnement.plan_key && !plans?.some((p) => p.public_key === abonnement.plan_key)
            ? [{ value: abonnement.plan_key, label: abonnement.plan_name || abonnement.plan_code }]
            : []),
        ]}
        onChange={choosePlan}
        error={errors.plan ?? listError("plans")}
      />
      {chosenPlan && !isEdit && (
        <Text className="-mt-2 mb-3 font-inter text-xs text-muted">
          Valable {chosenPlan.validite ?? 30} jours à partir d&apos;aujourd&apos;hui ·{" "}
          {chosenPlan.max_eleves ? `jusqu'à ${chosenPlan.max_eleves} élèves` : "élèves illimités"}
        </Text>
      )}

      {/* Modification : dates en lecture seule, gérées par le serveur */}
      {isEdit && (
        <View className="mb-4 gap-3">
          <ReadOnly label="Début" value={day(abonnement.debut)} hint="Géré automatiquement par le service." />
          <ReadOnly label="Fin" value={day(abonnement.fin)} hint="Calculée selon la validité (jours) du plan." />
        </View>
      )}
      <Select
        label="Statut *"
        icon="pulse-outline"
        value={statut}
        // Un statut venu du serveur et absent de la liste (« expire »…) reste sélectionné
        options={
          STATUTS_ABONNEMENT.some((s) => s.value === statut) || !statut
            ? STATUTS_ABONNEMENT
            : [...STATUTS_ABONNEMENT, { value: statut, label: statut.charAt(0).toUpperCase() + statut.slice(1) }]
        }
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
      {!isEdit && (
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
      )}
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

/** Une valeur affichée mais non modifiable, avec son explication */
function ReadOnly({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <View className="gap-1.5">
      <Text className="font-inter-semibold text-[14px] text-ink">{label}</Text>
      <View className="h-[52px] justify-center rounded-2xl border border-line bg-field px-4">
        <Text className="font-inter text-[15px] text-muted">{value}</Text>
      </View>
      <Text className="font-inter text-xs text-muted">{hint}</Text>
    </View>
  );
}
