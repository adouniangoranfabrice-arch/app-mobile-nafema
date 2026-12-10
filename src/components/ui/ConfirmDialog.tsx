// Fenêtre de confirmation comme sur le site : titre, message, boutons Annuler et Confirmer
import { useState, useSyncExternalStore } from "react";
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";

/** primary : violet (ouvrir…) ; danger : rouge (supprimer) */
type Tone = "primary" | "danger";

const CONFIRM_BOX: Record<Tone, string> = {
  primary: "bg-[#5238F5]",
  danger: "bg-red-600",
};

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: Tone;
  /** Envoi en cours : boutons désactivés, indicateur sur Confirmer */
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export default function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = "Confirmer",
  tone = "primary",
  busy = false,
  onCancel,
  onConfirm,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={busy ? undefined : onCancel}
    >
      <Pressable
        onPress={busy ? undefined : onCancel}
        className="flex-1 items-center justify-center bg-black/50 px-6"
      >
        {/* Le contenu absorbe le toucher : seul le fond ferme la fenêtre */}
        <Pressable className="w-full max-w-[420px] rounded-2xl bg-white p-6">
          <Text className="font-inter-bold text-[18px] text-ink">{title}</Text>
          <Text className="mt-3 font-inter text-[14px] leading-5 text-muted">
            {message}
          </Text>

          <View className="mt-6 flex-row justify-end gap-3">
            <Pressable
              onPress={onCancel}
              disabled={busy}
              accessibilityRole="button"
              className="h-11 items-center justify-center rounded-lg bg-slate-100 px-5 active:opacity-70"
            >
              <Text className="font-inter-semibold text-[14px] text-ink">
                Annuler
              </Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={busy}
              accessibilityRole="button"
              className={`h-11 min-w-[110px] items-center justify-center rounded-lg px-5 active:opacity-80 ${CONFIRM_BOX[tone]}`}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="font-inter-semibold text-[14px] text-white">
                  {confirmLabel}
                </Text>
              )}
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Fenêtre globale : appelée de n'importe où avec showConfirm(), affichée par <ConfirmHost />

type ConfirmRequest = {
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: Tone;
  /** Si l'action renvoie une promesse, la fenêtre reste ouverte (chargement) jusqu'à la fin */
  onConfirm: () => void | Promise<unknown>;
};

let current: (ConfirmRequest & { id: number }) | null = null;
let nextId = 0;
const listeners = new Set<() => void>();

const setCurrent = (req: typeof current) => {
  current = req;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Ouvre la fenêtre de confirmation globale */
export function showConfirm(req: ConfirmRequest) {
  setCurrent({ ...req, id: ++nextId });
}

/** Confirmation de suppression : bouton Supprimer rouge */
export function showDeleteConfirm(
  title: string,
  message: string,
  onConfirm: ConfirmRequest["onConfirm"],
) {
  showConfirm({ title, message, confirmLabel: "Supprimer", tone: "danger", onConfirm });
}

/** L'endroit où la fenêtre globale s'affiche : une seule fois, à la racine */
export function ConfirmHost() {
  const req = useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (!busy) setCurrent(null);
  };

  const confirm = async () => {
    if (!req) return;
    setBusy(true);
    try {
      await req.onConfirm();
    } finally {
      setBusy(false);
      // Une autre confirmation a pu être ouverte entre-temps : on ne ferme que celle-ci
      if (current?.id === req.id) setCurrent(null);
    }
  };

  return (
    <ConfirmDialog
      visible={req !== null}
      title={req?.title ?? ""}
      message={req?.message ?? ""}
      confirmLabel={req?.confirmLabel}
      tone={req?.tone}
      busy={busy}
      onCancel={close}
      onConfirm={confirm}
    />
  );
}
