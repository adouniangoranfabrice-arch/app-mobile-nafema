import { getMe } from "@/api/auth";
import { Eleve, genderLabel, getAllEleves } from "@/api/eleves";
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

/** Élèves : GET /eleves (nom, sexe, naissance, matricule national, ville, téléphone, nationalité) */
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
  const [filter, setFilter] = useState("all");

  const activeCount = eleves.filter((e) => e.active).length;

  // Recherche par nom, prénoms, matricules ou téléphone
  const visible = useMemo(() => {
    const q = normalize(query);
    return [...eleves]
      .sort((a, b) => fullName(a).localeCompare(fullName(b), "fr"))
      .filter((e) => {
        if (filter === "active" && !e.active) return false;
        if (filter === "inactive" && e.active) return false;
        if (!q) return true;
        return normalize(`${e.nom} ${e.prenoms} ${e.matricule} ${e.national_mat} ${e.phone}`).includes(q);
      });
  }, [eleves, query, filter]);

  const { shown, scrollProps } = usePaged(visible, `${query}|${filter}`);

  const openDetail = (e: Eleve) =>
    router.push(href("eleves-detail", { public_key: e.public_key, name: fullName(e) }));

  return (
    <View className="flex-1 bg-page">
      <StatusBar style="dark" />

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
                : `${visible.length} élève${plural(visible.length)} affiché${plural(visible.length)}`}
            </Text>
          </View>
        </View>

        <SearchBar value={query} onChangeText={setQuery} placeholder="Rechercher par nom ou prénom…" />
        <FilterChips
          selected={filter}
          onSelect={setFilter}
          chips={[
            { key: "all", label: "Tous", count: eleves.length },
            { key: "active", label: "Actifs", count: activeCount },
            { key: "inactive", label: "Inactifs", count: eleves.length - activeCount },
          ]}
        />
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
            shown.map((e) => <EleveCard key={e.public_key} eleve={e} onPress={() => openDetail(e)} />)
          )}

          {status === "idle" && <PagedHint shown={shown.length} total={visible.length} />}
        </View>
      </ScrollView>
    </View>
  );
}

/** Une ligne du tableau du site, en carte : nom, sexe, naissance, matricule national, ville, téléphone, nationalité */
function EleveCard({ eleve: e, onPress }: { eleve: Eleve; onPress: () => void }) {
  const naissance = e.birth_day ? `${e.birth_day}${e.birth_of ? ` à ${e.birth_of}` : ""}` : "—";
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
        <View className={`rounded-full px-3 py-1 ${e.gender ? "bg-ink" : "bg-slate-100"}`}>
          <Text className={`font-inter-semibold text-xs ${e.gender ? "text-white" : "text-muted"}`}>
            {genderLabel(e.gender)}
          </Text>
        </View>
      </View>

      <View className="h-px bg-line" />

      <View className="flex-row flex-wrap gap-y-2">
        <Info label="Naissance" value={naissance} />
        <Info label="Matricule national" value={e.national_mat || "—"} />
        <Info label="Ville" value={e.city || "—"} />
        <Info label="Téléphone" value={e.phone || "—"} />
        <Info label="Nationalité" value={e.nationality || "—"} />
        <Info label="Statut" value={e.active ? "Actif" : "Inactif"} />
      </View>

      <View className="flex-row items-center justify-end gap-1">
        <Text className="font-inter-semibold text-[13px] text-primary">Voir la fiche</Text>
        <Ionicons name="chevron-forward" size={16} color="#2B5EA8" />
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
