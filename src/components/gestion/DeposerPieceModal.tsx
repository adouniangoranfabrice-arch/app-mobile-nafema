import { apiErrorMessage } from "@/api/client";
import { Dossier, isAutre, PickedFile } from "@/api/dossiers";
import Input from "@/components/ui/Input";
import DateField from "@/components/ui/DateField";
import { FormSheet, SheetModal } from "@/components/ui/FormSheet";
import Select from "@/components/ui/Select";
import { showToast } from "@/components/ui/Toast";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

/** Formats acceptés par le serveur */
const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const MAX_KO = 5 * 1024;

export type DepotInput = { type: string; libelle?: string; annee?: string; date_expiration?: string; file: PickedFile };

const pad = (n: number) => String(n).padStart(2, "0");
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

type Props = {
  visible: boolean;
  dossier: Dossier | null;
  /** Pièce choisie avec « Déposer » ; vide avec « Ajouter un document » */
  type: string;
  annee: string;
  onClose: () => void;
  onSave: (input: DepotInput) => Promise<string>;
};

/** Déposer une pièce du dossier : type, année, fichier, date d'expiration */
export default function DeposerPieceModal(props: Props) {
  return (
    <SheetModal visible={props.visible} onClose={props.onClose}>
      <Form {...props} />
    </SheetModal>
  );
}

function Form({ dossier, type: initialType, annee: initialAnnee, onClose, onSave }: Props) {
  const types = dossier?.types ?? [];
  // « Ajouter un document » : « Autre document » par défaut, comme sur le site
  const [type, setType] = useState(initialType || types.find((t) => isAutre(t.value))?.value || "");
  const [libelle, setLibelle] = useState("");
  const [annee, setAnnee] = useState(initialAnnee);
  const [file, setFile] = useState<(PickedFile & { size: number }) | null>(null);
  const [expiration, setExpiration] = useState<Date | null>(null);
  const [errors, setErrors] = useState<{ type?: string; libelle?: string; file?: string }>({});
  const [saving, setSaving] = useState(false);

  const piece = dossier?.pieces.find((p) => p.type === type);
  const chosen = types.find((t) => t.value === type);
  const permanent = !!chosen?.permanent;
  const autre = isAutre(type);

  const pick = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: TYPES, copyToCacheDirectory: true });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    const mime = a.mimeType || "";
    if (mime && !TYPES.includes(mime)) {
      setErrors((e) => ({ ...e, file: "Format non accepté : PDF, JPG, PNG ou WEBP." }));
      return;
    }
    if (a.size && a.size / 1024 > MAX_KO) {
      setErrors((e) => ({ ...e, file: "Le fichier dépasse 5 Mo." }));
      return;
    }
    setFile({ uri: a.uri, name: a.name, type: mime || "application/octet-stream", file: a.file, size: a.size ?? 0 });
    setErrors((e) => ({ ...e, file: undefined }));
  };

  const submit = () => {
    const next = {
      type: type ? undefined : "Choisissez le type de document.",
      libelle: autre && !libelle.trim() ? "Précisez le nom du document." : undefined,
      file: file ? undefined : "Choisissez un fichier.",
    };
    setErrors(next);
    if (next.type || next.libelle || next.file || !file) return false;
    if (saving) return;
    setSaving(true);
    onSave({
      type,
      libelle: autre ? libelle.trim() : undefined,
      // Une pièce permanente n'est rattachée à aucune année
      annee: permanent ? undefined : annee || undefined,
      date_expiration: expiration ? isoDay(expiration) : undefined,
      file,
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
      title={piece ? `Déposer — ${piece.label}` : "Ajouter un document"}
      subtitle="Formats acceptés : PDF, JPG, PNG, WEBP (5 Mo maximum)."
      submitLabel={saving ? "Envoi…" : "Déposer"}
      showError={Object.values(errors).some(Boolean)}
      onClose={onClose}
      onSubmit={submit}
    >
      <Select
        label="Type de document"
        icon="document-text-outline"
        placeholder="Choisir le type de document"
        value={type}
        options={types.map((t) => ({ value: t.value, label: `${t.label}${t.permanent ? " (permanent)" : ""}` }))}
        onChange={(v) => {
          setType(v);
          setErrors((e) => ({ ...e, type: undefined }));
        }}
        error={errors.type}
      />

      {autre && (
        <Input
          label="Nom du document"
          icon="create-outline"
          placeholder="Ex. : Attestation d'assurance"
          value={libelle}
          onChangeText={(v) => {
            setLibelle(v);
            setErrors((e) => ({ ...e, libelle: undefined }));
          }}
          error={errors.libelle}
        />
      )}

      <Select
        label="Année scolaire"
        icon="calendar-outline"
        value={permanent ? "" : annee}
        placeholder={permanent ? "Aucune (pièce permanente)" : "Choisir l'année"}
        options={(dossier?.annees ?? []).map((y) => ({ value: y.public_key, label: y.name }))}
        onChange={setAnnee}
        disabled={permanent}
        containerClassName="mb-1"
      />
      <Text className="mb-4 font-inter text-xs text-muted">
        {permanent
          ? "Une pièce permanente n'est rattachée à aucune année."
          : "La pièce est rattachée à l'année choisie."}
      </Text>

      {/* Fichier (obligatoire) */}
      <Text className="mb-2 font-inter-semibold text-[14px] text-ink">
        Fichier <Text className="text-red-600">*</Text>
      </Text>
      <Pressable
        onPress={pick}
        accessibilityRole="button"
        accessibilityLabel="Choisir un fichier"
        className={`mb-1 flex-row items-center gap-3 rounded-2xl border bg-white px-4 py-3.5 active:opacity-70 ${
          errors.file ? "border-red-500" : "border-line"
        }`}
      >
        <Ionicons name={file ? "document-attach-outline" : "cloud-upload-outline"} size={20} color="#2B5EA8" />
        <View className="flex-1">
          <Text numberOfLines={1} className="font-inter-semibold text-[14px] text-ink">
            {file ? file.name : "Choisir un fichier"}
          </Text>
          <Text className="font-inter text-xs text-muted">
            {file ? `${Math.max(1, Math.round(file.size / 1024))} Ko · toucher pour changer` : "Aucun fichier choisi"}
          </Text>
        </View>
      </Pressable>
      {errors.file ? (
        <Text className="mb-4 font-inter text-xs text-red-600">{errors.file}</Text>
      ) : (
        <View className="mb-4" />
      )}

      <DateField
        label="Date d'expiration (optionnel)"
        value={expiration}
        onChange={setExpiration}
        minimumDate={new Date()}
      />
    </FormSheet>
  );
}
