import { apiErrorMessage } from "@/api/client";
import { Salle, SalleInput } from "@/api/salles";
import { FormSheet, SheetModal } from "@/components/ui/FormSheet";
import Input from "@/components/ui/Input";
import { showToast } from "@/components/ui/Toast";
import { useState } from "react";
import { Text } from "react-native";

/** Ce dont le formulaire a besoin pour se pré-remplir en modification */
export type SalleToEdit = Pick<
  Salle,
  "public_key" | "code" | "name" | "capacite" | "type_salle"
>;

type Props = {
  visible: boolean;
  salle?: SalleToEdit | null; // si fournie : mode modification
  onClose: () => void;
  onSave: (salle: SalleInput) => Promise<void>;
};

export default function AddSalleModal({ visible, salle, onClose, onSave }: Props) {
  return (
    <SheetModal visible={visible} onClose={onClose}>
      <SalleForm
        key={salle?.public_key ?? "new"}
        salle={salle ?? null}
        onClose={onClose}
        onSave={onSave}
      />
    </SheetModal>
  );
}

type Errors = Partial<Record<keyof SalleInput, string>>;

function SalleForm({
  salle,
  onClose,
  onSave,
}: Omit<Props, "visible" | "salle"> & { salle: SalleToEdit | null }) {
  const isEdit = !!salle;
  const [slug, setSlug] = useState(salle?.code ?? "");
  const [name, setName] = useState(salle?.name ?? "");
  const [capacity, setCapacity] = useState(
    salle?.capacite != null ? String(salle.capacite) : "",
  );
  const [typeSalle, setTypeSalle] = useState(salle?.type_salle ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const hasErrors = Object.values(errors).some(Boolean);
  const clear = (key: keyof Errors) =>
    setErrors((e) => ({ ...e, [key]: undefined }));

  const save = async (data: SalleInput) => {
    setSaving(true);
    setSaveError("");
    try {
      await onSave(data);
    } catch (error) {
      const message = apiErrorMessage(error);
      setSaveError(message);
      showToast(message, "error");
      setSaving(false);
    }
  };

  const submit = () => {
    if (saving) return;
    const next: Errors = {};
    const places = capacity.trim();
    const type = typeSalle.trim();

    // Comme sur le site : seul le nom est demandé ; code vide = généré par le système
    if (!name.trim()) next.name = "Le nom est obligatoire";
    if (places && !/^\d+$/.test(places))
      next.capacity = "La capacité doit être un nombre entier";

    setErrors(next);
    if (Object.keys(next).length > 0) return false;

    save({
      name: name.trim(),
      ...(slug.trim() ? { slug: slug.trim() } : {}),
      ...(places ? { capacity: Number(places) } : {}),
      ...(type ? { type_salle: type } : {}),
    });
    return true;
  };

  return (
    <FormSheet
      title={isEdit ? "Modifier la salle" : "Nouvelle salle"}
      subtitle={isEdit && salle ? salle.name : "Créez une nouvelle salle de classe"}
      submitLabel={saving ? "Envoi…" : isEdit ? "Enregistrer" : "Créer"}
      showError={hasErrors}
      onClose={onClose}
      onSubmit={submit}
    >
      <Input
        label="Nom de la salle *"
        icon="text-outline"
        placeholder="Ex. Salle de Physique, Bâtiment B…"
        value={name}
        onChangeText={(t) => {
          setName(t);
          clear("name");
        }}
        error={errors.name}
      />

      <Input
        label="Code de la salle"
        icon="barcode-outline"
        placeholder="Ex. LABO-01, S-102…"
        value={slug}
        onChangeText={(t) => {
          setSlug(t.toUpperCase());
          clear("slug");
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        error={errors.slug}
      />
      <Text className="-mt-2 mb-4 font-inter text-xs italic text-muted">
        Laissez vide si vous voulez que le système génère
      </Text>

      <Input
        label="Type de salle"
        icon="pricetag-outline"
        placeholder="Ex. Réunion, Salle de classe…"
        value={typeSalle}
        onChangeText={(t) => {
          setTypeSalle(t);
          clear("type_salle");
        }}
        error={errors.type_salle}
      />

      <Input
        label="Capacité de la salle (places)"
        icon="people-outline"
        placeholder="Ex. 30"
        value={capacity}
        onChangeText={(t) => {
          setCapacity(t);
          clear("capacity");
        }}
        keyboardType="number-pad"
        error={errors.capacity}
      />

      {saveError ? (
        <Text className="font-inter text-[13px] text-red-500">{saveError}</Text>
      ) : null}
    </FormSheet>
  );
}
