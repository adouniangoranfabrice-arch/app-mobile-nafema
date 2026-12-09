import { EtablissementCycle, getEtablissementCyclesPage } from "@/api/etablissementCycles";
import FixedHeader from "@/components/ui/FixedHeader";
import PageBar from "@/components/ui/PageBar";
import SearchBar from "@/components/ui/SearchBar";
import { SkeletonList } from "@/components/ui/Skeleton";
import { useCursorPages } from "@/hooks/use-cursor-pages";
import { useTheme } from "@/theme/theme";
import { normalize } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

const plural = (n: number) => (n > 1 ? "s" : "");

/** Établissements & Cycles : GET /etablissement-cycles, page par page (Précédent / Suivant) */
export default function EtablissementsCycles() {
  const router = useRouter();
  const { colors } = useTheme();
  const listRef = useRef<FlatList<EtablissementCycle>>(null);

  const list = useCursorPages(getEtablissementCyclesPage);
  const { items, page, status, error, query, setQuery } = list;

  // Chaque page s’ouvre en haut de la liste
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [page]);

  // Filtre aussi la page affichée (si le serveur ignore la recherche)
  const q = normalize(query);
  const visible = q
    ? items.filter((i) => normalize(`${i.etab_name} ${i.cycle_name} ${i.cycle_code}`).includes(q))
    : items;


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
            <Ionicons name="chevron-back" size={22} color={colors.icon} />
          </Pressable>
          <View className="flex-1">
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">Établissement-Cycles</Text>
            <Text className="font-inter text-[13px] text-muted">
              {status === "loading"
                ? "Chargement…"
                : `${visible.length} association${plural(visible.length)} affichée${plural(visible.length)}`}
            </Text>
          </View>
        </View>

        <SearchBar value={query} onChangeText={setQuery} placeholder="Rechercher par établissement ou cycle…" />
      </FixedHeader>

      <FlatList
        ref={listRef}
        className="flex-1"
        data={status === "loading" ? [] : visible}
        keyExtractor={(i, index) => i.public_key || `${i.etab_key}-${i.cycle_key}-${index}`}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshing={status === "refreshing"}
        onRefresh={list.refresh}
        renderItem={({ item }) => (
          <View className="w-full max-w-[640px] self-center px-5 pb-3">
            <View className="flex-row items-center gap-3 rounded-3xl bg-white p-4 shadow-sm">
              <View className="h-11 w-11 items-center justify-center rounded-xl bg-soft">
                <Ionicons name="business-outline" size={20} color={colors.icon} />
              </View>
              <View className="flex-1">
                <Text numberOfLines={2} className="font-inter-bold text-[15px] text-ink">
                  {item.etab_name || "Établissement sans nom"}
                </Text>
                <Text numberOfLines={1} className="mt-0.5 font-inter-semibold text-xs text-primary">
                  {item.cycle_name || "Cycle non précisé"}
                </Text>
              </View>
              {!!item.cycle_code && (
                <View className="rounded-full bg-soft px-2.5 py-1">
                  <Text className="font-inter-semibold text-[11px] text-primary">{item.cycle_code}</Text>
                </View>
              )}
            </View>
          </View>
        )}
        ListEmptyComponent={
          status === "loading" ? (
            <SkeletonList />
          ) : (
            <View className="w-full max-w-[640px] self-center px-5">
              <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
                {status === "failed" && <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />}
                <Text className="text-center font-inter-semibold text-[14px] text-ink">
                  {status === "failed"
                    ? "Impossible de charger les associations"
                    : q
                      ? "Aucun résultat pour cette recherche."
                      : "Aucune association établissement-cycle."}
                </Text>
                {status === "failed" && !!error && (
                  <Text className="text-center font-inter text-xs text-muted">{error}</Text>
                )}
                {status === "failed" && (
                  <Pressable onPress={list.retry} className="active:opacity-70">
                    <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )
        }
      />

      {/* Précédent / Suivant : les pages du serveur */}
      <PageBar
        page={page}
        hasPrevious={list.hasPrevious}
        hasNext={list.hasNext}
        busy={status === "paging"}
        onPrevious={list.previous}
        onNext={list.next}
      />
    </View>
  );
}
