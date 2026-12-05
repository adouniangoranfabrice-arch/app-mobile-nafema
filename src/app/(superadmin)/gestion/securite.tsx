import { changePassword } from "@/api/auth";
import { apiErrorMessage } from "@/api/client";
import FixedHeader from "@/components/ui/FixedHeader";
import Input from "@/components/ui/Input";
import { showToast } from "@/components/ui/Toast";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

const MIN_LENGTH = 8;

type Form = { current: string; next: string; confirm: string };
type Errors = Partial<Record<keyof Form, string>>;

/** Règles affichées sous le nouveau mot de passe, cochées au fil de la saisie */
const RULES: { label: string; ok: (p: string) => boolean }[] = [
  { label: `Au moins ${MIN_LENGTH} caractères`, ok: (p) => p.length >= MIN_LENGTH },
  { label: "Une lettre et un chiffre", ok: (p) => /[a-zA-Z]/.test(p) && /\d/.test(p) },
];

function validate(f: Form): Errors {
  const e: Errors = {};
  if (!f.current) e.current = "Saisissez votre mot de passe actuel";
  if (!f.next) e.next = "Saisissez le nouveau mot de passe";
  else if (RULES.some((r) => !r.ok(f.next))) e.next = "Le nouveau mot de passe ne respecte pas les règles";
  else if (f.next === f.current) e.next = "Le nouveau mot de passe doit être différent de l'actuel";
  if (!f.confirm) e.confirm = "Confirmez le nouveau mot de passe";
  else if (f.confirm !== f.next) e.confirm = "Les deux mots de passe ne correspondent pas";
  return e;
}

/** Sécurité : changer son mot de passe */
export default function Securite() {
  const router = useRouter();
  const [form, setForm] = useState<Form>({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const set = (key: keyof Form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = async () => {
    if (saving) return;
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setSaving(true);
    try {
      showToast(await changePassword(form.current, form.next, form.confirm));
      router.back();
    } catch (error) {
      showToast(apiErrorMessage(error), "error");
      setSaving(false);
    }
  };

  return (
    <View className="flex-1 bg-page">
      <StatusBar style="auto" />

      <FixedHeader>
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Retour"
            className="h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm active:opacity-80"
          >
            <Ionicons name="chevron-back" size={22} color="#2B5EA8" />
          </Pressable>
          <View className="flex-1">
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">Sécurité</Text>
            <Text className="font-inter text-[13px] text-muted">Changer mon mot de passe</Text>
          </View>
        </View>
      </FixedHeader>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="w-full max-w-[640px] gap-4 self-center px-5">
            <View className="gap-1 rounded-3xl bg-white p-5 shadow-sm">
              <Input
                label="Mot de passe actuel *"
                icon="lock-closed-outline"
                isPassword
                autoCapitalize="none"
                autoComplete="current-password"
                value={form.current}
                onChangeText={(t) => set("current", t)}
                error={errors.current}
              />
              <Input
                label="Nouveau mot de passe *"
                icon="key-outline"
                isPassword
                autoCapitalize="none"
                autoComplete="new-password"
                value={form.next}
                onChangeText={(t) => set("next", t)}
                error={errors.next}
              />
              {/* Règles cochées au fil de la saisie */}
              <View className="mb-3 gap-1">
                {RULES.map((r) => {
                  const ok = r.ok(form.next);
                  return (
                    <View key={r.label} className="flex-row items-center gap-2">
                      <Ionicons
                        name={ok ? "checkmark-circle" : "ellipse-outline"}
                        size={16}
                        color={ok ? "#15803D" : "#9AA7B8"}
                      />
                      <Text className={`font-inter text-xs ${ok ? "text-ink" : "text-muted"}`}>{r.label}</Text>
                    </View>
                  );
                })}
              </View>
              <Input
                label="Confirmer le nouveau mot de passe *"
                icon="key-outline"
                isPassword
                autoCapitalize="none"
                autoComplete="new-password"
                value={form.confirm}
                onChangeText={(t) => set("confirm", t)}
                error={errors.confirm}
              />
            </View>

            <Pressable
              onPress={submit}
              disabled={saving}
              className={`h-[54px] flex-row items-center justify-center gap-2 rounded-2xl bg-primary active:opacity-80 ${saving ? "opacity-70" : ""}`}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="save-outline" size={18} color="#FFFFFF" />
                  <Text className="font-inter-semibold text-base text-white">Modifier le mot de passe</Text>
                </>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
