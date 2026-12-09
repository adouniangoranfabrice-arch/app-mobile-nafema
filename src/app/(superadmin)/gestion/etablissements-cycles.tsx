import { apiErrorMessage } from "@/api/client";
import { EtablissementCycle, getEtablissementCyclesPage } from "@/api/etablissementCycles";
import FixedHeader from "@/components/ui/FixedHeader";
import PageBar from "@/components/ui/PageBar";
import SearchBar from "@/components/ui/SearchBar";
import { SkeletonList } from "@/components/ui/Skeleton";
import { useTheme } from "@/theme/theme";
import { normalize } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

const plural = (n: number) => (n > 1 ? "s" : "");

/** Établissements & Cycles : GET /etablissement-cycles, page par page (Précédent / Suivant) */
export default function EtablissementsCycles() {
  const router = useRouter();
  const { colors } = useTheme();
  const listRef = useRef<FlatList<EtablissementCycle>>(null);

  const [items, setItems] = useState<EtablissementCycle[]>([]);
  const [page, setPage] = useState(1);
  const [nextQuery, setNextQuery] = useState<string | null>(null);
  const [prevQuery, setPrevQuery] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "paging" | "refreshing" | "idle" | "failed">("loading");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState(""); // recherche envoyée au serveur (après une courte pause)
  const lastRequest = useRef(0);

  const load = useCallback(
    async (cursor: string | null, nextPage: number, mode: "loading" | "paging" | "refreshing") => {
      const request = ++lastRequest.current;
      setStatus(mode);
      try {
        const r = await getEtablissementCyclesPage(cursor, search);
        if (request !== lastRequest.current) return;
        setItems(r.items);
        setNextQuery(r.nextQuery);
        setPrevQuery(r.prevQuery);
        setPage(nextPage);
        setStatus("idle");
        listRef.current?.scrollToOffset({ offset: 0, animated: false });
      } catch (e) {
        if (request !== lastRequest.current) return;
        setError(apiErrorMessage(e));
        setStatus("failed");
      }
    },
    [search],
  );

  // Première page, et à chaque nouvelle recherche
  useEffect(() => {
    load(null, 1, "loading");
  }, [load]);

  // La recherche part au serveur 400 ms après la dernière frappe
  useEffect(() => {
    const t = setTimeout(() => setSearch(query), 400);
    return () => clearTimeout(t);
  }, [query]);

  // Filtre aussi la page affichée (si le serveur ignore la recherche)
  const q = normalize(query);
  const visible = q
    ? items.filter((i) => normalize(`${i.etab_name} ${i.cycle_name} ${i.cycle_code}`).includes(q))
    : items;

  const busy = status === "paging";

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
        onRefresh={() => load(null, 1, "refreshing")}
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
                  <Pressable onPress={() => load(null, 1, "loading")} className="active:opacity-70">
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
        hasPrevious={!!prevQuery || page > 1}
        hasNext={!!nextQuery}
        busy={busy}
        onPrevious={() => load(page - 1 <= 1 ? null : prevQuery, Math.max(1, page - 1), "paging")}
        onNext={() => load(nextQuery, page + 1, "paging")}
      />
    </View>
  );
}
