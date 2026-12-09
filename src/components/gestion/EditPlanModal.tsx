import { apiErrorMessage } from "@/api/client";
import { MODULE_CODES, moduleLabel, Plan, PlanInput } from "@/api/plans";
import CheckboxRow from "@/components/ui/CheckboxRow";
import { FormSheet, SheetModal } from "@/components/ui/FormSheet";
import Input from "@/components/ui/Input";
import { showToast } from "@/components/ui/Toast";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

type Props = {
  visible: boolean;
  /** Le plan à modifier ; null : nouveau plan */
  plan: Plan | null;
  onClose: () => void;
  /** Envoie le plan (publicKey null : création) ; renvoie le message du serveur */
  onSave: (publicKey: string | null, input: PlanInput) => Promise<string>;
};

/** Nouveau plan (POST /plans) ou modification (PUT /plans/{plan}) */
export default function EditPlanModal({ visible, plan, onClose, onSave }: Props) {
  return (
    <SheetModal visible={visible} onClose={onClose}>
      <PlanForm key={plan?.public_key ?? "nouveau"} plan={plan} onClose={onClose} onSave={onSave} />
    </SheetModal>
  );
}

type Errors = Partial<Record<"code" | "name" | "prix" | "validite" | "max_eleves" | "version" | "modules", string>>;

const isInt = (v: string) => /^\d+$/.test(v.trim());
/** Prix : « 45000 », « 45000.50 » ou « 0,00 » */
const toPrice = (v: string) => Number(v.trim().replace(/\s/g, "").replace(",", "."));
const isPrice = (v: string) => /^\d+([.,]\d{1,2})?$/.test(v.trim().replace(/\s/g, ""));

function PlanForm({ plan, onClose, onSave }: { plan: Plan | null } & Omit<Props, "plan" | "visible">) {
  const isEdit = !!plan;
  // Nouveau plan : les valeurs par défaut du site (prix 0, validité 12 jours, version 1, actif)
  const [code, setCode] = useState(plan?.code ?? "");
  const [name, setName] = useState(plan?.name ?? "");
  const [prix, setPrix] = useState(plan ? String(plan.prix) : "0");
  const [validite, setValidite] = useState(plan?.validite != null ? String(plan.validite) : "12");
  const [maxEleves, setMaxEleves] = useState(plan?.max_eleves != null ? String(plan.max_eleves) : "");
  const [version, setVersion] = useState(plan?.version != null ? String(plan.version) : "1");
  const [modules, setModules] = useState<string[]>(plan?.modules ?? []);
  const [actif, setActif] = useState(plan?.actif ?? true);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  // Les modules du plan, plus ceux du formulaire (un module inconnu du formulaire reste cochable)
  const choices = [...new Set([...MODULE_CODES, ...(plan?.modules ?? [])])];

  const toggle = (m: string) => {
    setModules((list) => (list.includes(m) ? list.filter((x) => x !== m) : [...list, m]));
    setErrors((e) => ({ ...e, modules: undefined }));
  };

  const submit = () => {
    if (saving) return;
    const next: Errors = {};
    if (!code.trim()) next.code = "Le code est obligatoire";
    if (!name.trim()) next.name = "Le nom est obligatoire";
    if (!isPrice(prix)) next.prix = "Le prix doit être un montant (0 pour gratuit)";
    if (!isInt(validite) || Number(validite) < 1) next.validite = "La validité doit être un nombre de jours (1 ou plus)";
    if (!isInt(version) || Number(version) < 1) next.version = "La version doit être un nombre entier (1 ou plus)";
    if (maxEleves.trim() && (!isInt(maxEleves) || Number(maxEleves) < 1))
      next.max_eleves = "Le nombre maximum d'élèves doit être un entier (vide : illimité)";
    setErrors(next);
    if (Object.keys(next).length > 0) return false;

    setSaving(true);
    // La clé vient du plan ouvert dans le formulaire : elle ne dépend pas de l’écran derrière
    onSave(plan?.public_key ?? null, {
      code: code.trim().toUpperCase(),
      name: name.trim(),
      prix: toPrice(prix),
      validite: Number(validite),
      max_eleves: maxEleves.trim() ? Number(maxEleves) : null,
      modules,
      version: Number(version),
      actif,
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
      title={isEdit ? "Modifier le plan" : "Nouveau plan"}
      subtitle={isEdit ? plan.name : "Créez un nouveau plan d'abonnement"}
      submitLabel={saving ? "Envoi…" : isEdit ? "Enregistrer" : "Créer"}
      showError={Object.values(errors).some(Boolean)}
      onClose={onClose}
      onSubmit={submit}
    >
      <Input
        label="Code *"
        icon="barcode-outline"
        placeholder="Ex. PRO"
        autoCapitalize="characters"
        value={code}
        onChangeText={(t) => {
          setCode(t);
          setErrors((e) => ({ ...e, code: undefined }));
        }}
        error={errors.code}
      />
      <Input
        label="Nom *"
        icon="pricetag-outline"
        placeholder="Ex. Professionnel"
        value={name}
        onChangeText={(t) => {
          setName(t);
          setErrors((e) => ({ ...e, name: undefined }));
        }}
        error={errors.name}
      />
      <Input
        label="Prix (FCFA) *"
        icon="cash-outline"
        placeholder="0 pour gratuit"
        keyboardType="decimal-pad"
        value={prix}
        onChangeText={(t) => {
          setPrix(t.replace(/[^\d.,]/g, ""));
          setErrors((e) => ({ ...e, prix: undefined }));
        }}
        error={errors.prix}
      />
      <Input
        label="Validité (jours)"
        icon="calendar-outline"
        placeholder="Ex. 30"
        keyboardType="number-pad"
        value={validite}
        onChangeText={(t) => {
          setValidite(t.replace(/\D/g, ""));
          setErrors((e) => ({ ...e, validite: undefined }));
        }}
        error={errors.validite}
      />
      <Input
        label="Nombre maximum d'élèves"
        icon="people-outline"
        placeholder="Vide : illimité"
        keyboardType="number-pad"
        value={maxEleves}
        onChangeText={(t) => {
          setMaxEleves(t.replace(/\D/g, ""));
          setErrors((e) => ({ ...e, max_eleves: undefined }));
        }}
        error={errors.max_eleves}
      />
      <Input
        label="Version"
        icon="git-commit-outline"
        placeholder="Ex. 1"
        keyboardType="number-pad"
        value={version}
        onChangeText={(t) => {
          setVersion(t.replace(/\D/g, ""));
          setErrors((e) => ({ ...e, version: undefined }));
        }}
        error={errors.version}
      />

      {/* Modules : puces à cocher */}
      <View className="mb-4 gap-2">
        <Text className="font-inter-semibold text-[14px] text-ink">Modules</Text>
        <View className="flex-row flex-wrap gap-2">
          {choices.map((m) => {
            const on = modules.includes(m);
            return (
              <Pressable
                key={m}
                onPress={() => toggle(m)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                className={`flex-row items-center gap-1.5 rounded-full border px-3 py-2 active:opacity-70 ${
                  on ? "border-primary bg-primary" : "border-line bg-white"
                }`}
              >
                <Ionicons name={on ? "checkmark" : "add"} size={14} color={on ? "#FFFFFF" : "#6B7A90"} />
                <Text className={`font-inter-semibold text-[13px] ${on ? "text-white" : "text-ink"}`}>
                  {moduleLabel(m)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {errors.modules ? <Text className="font-inter text-[13px] text-red-500">{errors.modules}</Text> : null}
      </View>

      <CheckboxRow
        checked={actif}
        onToggle={() => setActif((v) => !v)}
        title="Actif"
        description="Décoché : le plan ne peut plus être choisi"
      />
    </FormSheet>
  );
}
