// Fenêtre de confirmation comme sur le site : titre, message, boutons Annuler et Confirmer
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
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
              className="h-11 min-w-[110px] items-center justify-center rounded-lg bg-[#5238F5] px-5 active:opacity-80"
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
