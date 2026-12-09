import { getMe } from "@/api/auth";
import { Eleve, getAllEleves } from "@/api/eleves";
import { humanize, typeLabel } from "@/api/inscriptions";
import FilterChips from "@/components/ui/FilterChips";
import FixedHeader from "@/components/ui/FixedHeader";
import PagedHint from "@/components/ui/PagedHint";
import SearchBar from "@/components/ui/SearchBar";
import { SkeletonList } from "@/components/ui/Skeleton";
import { useApiList } from "@/hooks/use-api-list";
import { useGestion } from "@/hooks/use-gestion";
import { usePaged } from "@/hooks/use-paged";
import { ofSchool } from "@/utils/school";
import { initials, normalize } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

const plural = (n: number) => (n > 1 ? "s" : "");
const fullName = (e: Eleve) => `${e.nom} ${e.prenoms}`.trim() || "Élève sans nom";

/** Élèves : GET /eleves, une ligne par inscription (matricule, élève, classe, année, type, statut, date, redoublant) */
export default function Eleves() {
  const router = useRouter();
  const { href } = useGestion();
  const adminSchool = useSegments()[0] === "(adminschool)";

  const { items: eleves, status, refreshing, error, retry, refresh } = useApiList(async () => {
    const list = await getAllEleves();
    if (!adminSchool) return list;
    // Admin école : les élèves de son établissement
    const me = await getMe().catch(() => null);
    return ofSchool(list, me?.etablissement ?? null);
  });

  const [query, setQuery] = useState("");
  // Filtre par année scolaire, comme le sélecteur du site
  const [filter, setFilter] = useState("all");
  const annees = useMemo(
    () => [...new Set(eleves.map((e) => e.annee_name).filter(Boolean))].sort().reverse(),
    [eleves],
  );

  // Recherche par nom, prénoms ou matricule
  const visible = useMemo(() => {
    const q = normalize(query);
    return [...eleves]
      .sort((a, b) => fullName(a).localeCompare(fullName(b), "fr"))
      .filter((e) => {
        if (filter !== "all" && e.annee_name !== filter) return false;
        if (!q) return true;
        return normalize(`${e.nom} ${e.prenoms} ${e.matricule}`).includes(q);
      });
  }, [eleves, query, filter]);

  const { shown, scrollProps } = usePaged(visible, `${query}|${filter}`);

  // Voir : la fiche de l'inscription (identité, scolarité, créances, dossier), sinon la fiche de l'élève
  const openDetail = (e: Eleve) =>
    router.push(
      e.inscription_key
        ? href("inscription-detail", {
            public_key: e.inscription_key,
            eleve_key: e.public_key,
            eleve_name: fullName(e),
            matricule: e.matricule,
            classe_name: e.classe_name,
            annee_name: e.annee_name,
            type: e.type,
            statut: e.statut,
            date: e.inscrit_le,
            est_redoublant: e.redoublant ? "1" : "0",
          })
        : href("eleves-detail", { public_key: e.public_key, name: fullName(e) }),
    );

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
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">Élèves</Text>
            <Text className="font-inter text-[13px] text-muted">
              {status === "loading"
                ? "Chargement…"
                : `${visible.length} inscription${plural(visible.length)} affichée${plural(visible.length)}`}
            </Text>
          </View>
        </View>

        <SearchBar value={query} onChangeText={setQuery} placeholder="Rechercher par nom, prénom ou matricule…" />
        {annees.length > 0 && (
          <FilterChips
            selected={filter}
            onSelect={setFilter}
            chips={[
              { key: "all", label: "Toutes les années", count: eleves.length },
              ...annees.map((a) => ({ key: a, label: a, count: eleves.filter((e) => e.annee_name === a).length })),
            ]}
          />
        )}
      </FixedHeader>

      <ScrollView
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#2B5EA8" colors={["#2B5EA8"]} />
        }
        {...scrollProps}
      >
        <View className="w-full max-w-[640px] gap-3 self-center px-5">
          {status === "loading" ? (
            <SkeletonList />
          ) : status === "failed" ? (
            <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
              <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">
                Impossible de charger les élèves
              </Text>
              {!!error && <Text className="text-center font-inter text-xs text-muted">{error}</Text>}
              <Pressable onPress={retry} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
              </Pressable>
            </View>
          ) : visible.length === 0 ? (
            <View className="items-center gap-2 rounded-3xl bg-white py-12">
              <Ionicons name="people-outline" size={28} color="#9AA7B8" />
              <Text className="font-inter-semibold text-[15px] text-ink">Aucun élève trouvé</Text>
              <Text className="font-inter text-[13px] text-muted">
                {query ? "Essayez une autre recherche." : "Aucun élève enregistré."}
              </Text>
            </View>
          ) : (
            shown.map((e) => (
              <EleveCard key={e.inscription_key || e.public_key} eleve={e} onPress={() => openDetail(e)} />
            ))
          )}

          {status === "idle" && <PagedHint shown={shown.length} total={visible.length} />}
        </View>
      </ScrollView>
    </View>
  );
}

/** Une ligne du tableau du site, en carte : matricule, élève, classe, année, type, statut, date, redoublant */
function EleveCard({ eleve: e, onPress }: { eleve: Eleve; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${fullName(e)}, voir la fiche`}
      className="gap-3 rounded-3xl bg-white p-4 shadow-sm active:opacity-80"
    >
      <View className="flex-row items-center gap-3">
        <View className="h-12 w-12 items-center justify-center rounded-full bg-soft">
          <Text className="font-inter-bold text-[15px] text-primary">{initials(`${e.prenoms} ${e.nom}`)}</Text>
        </View>
        <View className="flex-1">
          <Text numberOfLines={1} className="font-inter-bold text-[16px] text-ink">
            {fullName(e)}
          </Text>
          <Text numberOfLines={1} className="font-inter-semibold text-xs text-primary">
            {e.matricule || "Sans matricule"}
          </Text>
        </View>
        {!!e.type && (
          <View className="rounded-full border border-line px-3 py-1">
            <Text className="font-inter-semibold text-xs text-ink">{typeLabel(e.type.toUpperCase())}</Text>
          </View>
        )}
      </View>

      {!!e.statut && (
        <View className="self-start rounded-full bg-slate-100 px-3 py-1">
          <Text className="font-inter-semibold text-xs text-muted">{humanize(e.statut)}</Text>
        </View>
      )}

      <View className="h-px bg-line" />

      <View className="flex-row flex-wrap gap-y-2">
        <Info label="Classe" value={e.classe_name || "Non attribuée"} />
        <Info label="Année scolaire" value={e.annee_name || "—"} />
        <Info label="Date d'inscription" value={e.inscrit_le || "—"} />
        <Info label="Redoublant" value={e.redoublant ? "Oui" : "Non"} />
      </View>

      <View className="flex-row items-center justify-end gap-1">
        <Ionicons name="eye-outline" size={16} color="#2B5EA8" />
        <Text className="font-inter-semibold text-[13px] text-primary">Voir</Text>
      </View>
    </Pressable>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-1/2 pr-2">
      <Text className="font-inter text-[11px] text-muted">{label}</Text>
      <Text numberOfLines={1} className="font-inter-semibold text-[13px] text-ink">
        {value}
      </Text>
    </View>
  );
}
