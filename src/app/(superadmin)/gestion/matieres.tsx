import { categorieLabel, getMatieresPage, Matiere } from "@/api/matieres";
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

/** Matières : GET /matieres, page par page (Précédent / Suivant) */
export default function Matieres() {
  const router = useRouter();
  const { colors } = useTheme();
  const listRef = useRef<FlatList<Matiere>>(null);
  const list = useCursorPages(getMatieresPage);

  // Chaque page s'ouvre en haut de la liste
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [list.page]);

  // Filtre aussi la page affichée (si le serveur ignore la recherche)
  const q = normalize(list.query);
  const visible = q
    ? list.items.filter((m) => normalize(`${m.name} ${m.code} ${m.abreviation} ${categorieLabel(m.categorie)}`).includes(q))
    : list.items;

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
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">Matières</Text>
            <Text className="font-inter text-[13px] text-muted">
              {list.status === "loading"
                ? "Chargement…"
                : `${visible.length} matière${plural(visible.length)} affichée${plural(visible.length)}`}
            </Text>
          </View>
        </View>

        <SearchBar
          value={list.query}
          onChangeText={list.setQuery}
          placeholder="Rechercher par nom, code ou catégorie…"
        />
      </FixedHeader>

      <FlatList
        ref={listRef}
        className="flex-1"
        data={list.status === "loading" ? [] : visible}
        keyExtractor={(m, i) => m.public_key || `${m.code}-${i}`}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshing={list.status === "refreshing"}
        onRefresh={list.refresh}
        renderItem={({ item }) => (
          <View className="w-full max-w-[640px] self-center px-5 pb-3">
            <View className="flex-row items-center gap-3 rounded-3xl bg-white p-4 shadow-sm">
              <View className="h-11 w-11 items-center justify-center rounded-xl bg-soft">
                <Text className="font-inter-bold text-[12px] text-primary" numberOfLines={1}>
                  {item.abreviation || item.name.slice(0, 3)}
                </Text>
              </View>
              <View className="flex-1">
                <Text numberOfLines={1} className="font-inter-bold text-[15px] text-ink">
                  {item.name || "Matière sans nom"}
                </Text>
                <Text numberOfLines={1} className="mt-0.5 font-inter-semibold text-xs text-primary">
                  {categorieLabel(item.categorie)}
                </Text>
                {!!item.abreviation && (
                  <Text className="mt-0.5 font-inter text-xs text-muted">Abréviation : {item.abreviation}</Text>
                )}
              </View>
              {!!item.code && (
                <View className="rounded-full bg-soft px-2.5 py-1">
                  <Text className="font-inter-semibold text-[11px] text-primary">{item.code}</Text>
                </View>
              )}
            </View>
          </View>
        )}
        ListEmptyComponent={
          list.status === "loading" ? (
            <SkeletonList />
          ) : (
            <View className="w-full max-w-[640px] self-center px-5">
              <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
                {list.status === "failed" && <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />}
                <Text className="text-center font-inter-semibold text-[14px] text-ink">
                  {list.status === "failed"
                    ? "Impossible de charger les matières"
                    : q
                      ? "Aucun résultat pour cette recherche."
                      : "Aucune matière enregistrée."}
                </Text>
                {list.status === "failed" && !!list.error && (
                  <Text className="text-center font-inter text-xs text-muted">{list.error}</Text>
                )}
                {list.status === "failed" && (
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
        page={list.page}
        hasPrevious={list.hasPrevious}
        hasNext={list.hasNext}
        busy={list.status === "paging"}
        onPrevious={list.previous}
        onNext={list.next}
      />
    </View>
  );
}
