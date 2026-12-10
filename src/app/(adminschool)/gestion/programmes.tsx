import { apiErrorMessage } from "@/api/client";
import { createProgramme, deleteProgramme, getProgrammes, Programme, updateProgramme } from "@/api/programmes";
import EditProgrammeModal from "@/components/gestion/EditProgrammeModal";
import PedagogyList from "@/components/gestion/PedagogyList";
import { showToast } from "@/components/ui/Toast";
import { useApiList } from "@/hooks/use-api-list";
import { useGestion } from "@/hooks/use-gestion";
import { confirmDelete } from "@/utils/confirm";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

const plural = (n: number) => (n > 1 ? "s" : "");
/** 1 → « 1 », 1.5 → « 1,5 » */
const num = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

/** Programmes : GET /programmes (matière, niveau, série, coefficient, volume horaire), avec voir / modifier / supprimer */
export default function Programmes() {
  const router = useRouter();
  const { href, canEdit } = useGestion();
  const { items: programmes, status, refreshing, error, retry, refresh } = useApiList(getProgrammes, {
    reloadOnFocus: true,
  });
  // Formulaire : null fermé, "new" nouveau programme, sinon le programme à modifier
  const [editing, setEditing] = useState<Programme | "new" | null>(null);

  const open = (p: Programme) =>
    router.push(href("programme-detail", { public_key: p.public_key, name: p.matiere }));

  const remove = (p: Programme) =>
    confirmDelete("Supprimer ce programme ?", [p.matiere, p.niveau, p.serie].filter(Boolean).join(" · "), async () => {
      try {
        showToast(await deleteProgramme(p.public_key));
        refresh();
      } catch (e) {
        showToast(apiErrorMessage(e), "error");
      }
    });

  const items = [...programmes]
    .sort((a, b) => a.niveau.localeCompare(b.niveau, "fr") || a.matiere.localeCompare(b.matiere, "fr"))
    .map((p) => ({
      id: p.public_key || `${p.matiere}-${p.niveau}-${p.serie}`,
      title: p.matiere || "Matière non renseignée",
      highlight: p.niveau || "Niveau non renseigné",
      lines: [
        `Coefficient : ${p.coefficient !== null ? num(p.coefficient) : "—"}`,
        `Volume horaire : ${p.volume_horaire !== null ? `${num(p.volume_horaire)} h / semaine` : "—"}`,
      ],
      tags: [
        ...(p.matiere_code ? [{ label: p.matiere_code, tone: "slate" as const }] : []),
        { label: p.serie ? `Série ${p.serie}` : "Sans série", tone: "blue" as const },
      ],
      onPress: () => open(p),
      // Comme sur le site : voir, modifier, supprimer
      actions: [
        { icon: "eye-outline" as const, label: "Voir", onPress: () => open(p) },
        ...(canEdit
          ? [
              { icon: "create-outline" as const, label: "Modifier", tone: "primary" as const, onPress: () => setEditing(p) },
              { icon: "trash-outline" as const, label: "Supprimer", tone: "danger" as const, onPress: () => remove(p) },
            ]
          : []),
      ],
    }));

  return (
    <View className="flex-1">
      <PedagogyList
        title="Programmes"
        summary={
          status === "loading"
            ? "Chargement…"
            : `${items.length} programme${plural(items.length)} affiché${plural(items.length)}`
        }
        items={items}
        icon="reader-outline"
        searchPlaceholder="Rechercher par matière…"
        emptyLabel="Aucun programme enregistré."
        status={status}
        onRetry={retry}
        errorMessage={error}
        refreshing={refreshing}
        onRefresh={refresh}
        {...(canEdit ? { addLabel: "Nouveau programme", onAdd: () => setEditing("new") } : {})}
      />

      <EditProgrammeModal
        visible={editing !== null}
        programme={editing === "new" ? null : editing}
        onClose={() => setEditing(null)}
        onSave={async (publicKey, input) => {
          const message = publicKey ? await updateProgramme(publicKey, input) : await createProgramme(input);
          refresh();
          return message;
        }}
      />
    </View>
  );
}
