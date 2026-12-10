import {
  createEnseignement,
  Enseignement,
  getEnseignements,
} from "@/api/enseignements";
import AddEnseignementModal from "@/components/gestion/AddEnseignementModal";
import PedagogyList from "@/components/gestion/PedagogyList";
import { useApiList } from "@/hooks/use-api-list";
import { useGestion } from "@/hooks/use-gestion";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

const plural = (n: number) => (n > 1 ? "s" : "");
/** 1 → « 1 », 1.5 → « 1,5 » */
const num = (n: number) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

/** Enseignements : GET /enseignements (classe, matière, enseignant, coefficient, volume horaire), voir et nouvel enseignement */
export default function Enseignements() {
  const router = useRouter();
  const { href, canEdit } = useGestion();
  const [adding, setAdding] = useState(false);
  const {
    items: enseignements,
    status,
    refreshing,
    error,
    retry,
    refresh,
  } = useApiList(getEnseignements, {
    reloadOnFocus: true,
  });

  const open = (e: Enseignement) =>
    router.push(
      href("enseignement-detail", {
        public_key: e.public_key,
        name: e.matiere,
      }),
    );

  const items = [...enseignements]
    .sort(
      (a, b) =>
        a.classe.localeCompare(b.classe, "fr") ||
        a.matiere.localeCompare(b.matiere, "fr"),
    )
    .map((e) => ({
      id: e.public_key || `${e.classe}-${e.matiere}-${e.enseignant}`,
      // Comme les colonnes du site : matière (code), classe, enseignant, coefficient, vol. horaire
      title: e.matiere || "Matière non renseignée",
      highlight: e.classe ? `Classe ${e.classe}` : "Classe non renseignée",
      lines: [
        `Enseignant : ${e.enseignant || "—"}`,
        `Coefficient : ${e.coefficient !== null ? e.coefficient.toFixed(2) : "—"}`,
        `Vol. horaire : ${e.volume_horaire !== null ? num(e.volume_horaire) : "—"}`,
      ],
      tags: [
        ...(e.matiere_code
          ? [{ label: e.matiere_code, tone: "slate" as const }]
          : []),
        ...(e.is_pp
          ? [{ label: "Professeur principal", tone: "green" as const }]
          : []),
      ],
      onPress: () => open(e),
      // Comme sur le site : seulement voir
      actions: [
        { icon: "eye-outline" as const, label: "Voir", onPress: () => open(e) },
      ],
    }));

  return (
    <View className="flex-1">
      <PedagogyList
        title="Enseignements"
        summary={
          status === "loading"
            ? "Chargement…"
            : `${items.length} enseignement${plural(items.length)} affiché${plural(items.length)}`
        }
        items={items}
        icon="library-outline"
        searchPlaceholder="Rechercher par matière…"
        emptyLabel="Aucun enseignement enregistré."
        status={status}
        onRetry={retry}
        errorMessage={error}
        refreshing={refreshing}
        onRefresh={refresh}
        {...(canEdit
          ? { addLabel: "Nouvel enseignement", onAdd: () => setAdding(true) }
          : {})}
      />

      <AddEnseignementModal
        visible={adding}
        onClose={() => setAdding(false)}
        onSave={async (input) => {
          const message = await createEnseignement(input);
          refresh();
          return message;
        }}
      />
    </View>
  );
}
