import FixedHeader from "@/components/ui/FixedHeader";
import PageBar from "@/components/ui/PageBar";
import SearchBar from "@/components/ui/SearchBar";
import { SkeletonList } from "@/components/ui/Skeleton";
import { Tone } from "@/organisation/types";
import { Badge } from "@/organisation/ui";
import { normalize } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

const PAGE_SIZE = 20;

export type PedagogyItem = {
  id: string;
  title: string;
  highlight: string; // la ligne en couleur sous le titre
  lines: string[];
  badge?: { label: string; tone: Tone };
  /** Petits badges sous le texte (ex. « Resp. financier ») */
  tags?: { label: string; tone: Tone }[];
  initials?: string; // à la place de l'icône
  /** Toucher la carte (ex. ouvrir le détail) : une flèche s’affiche à droite */
  onPress?: () => void;
  /** Boutons-icônes sous la carte (voir, modifier, supprimer…) */
  actions?: ItemAction[];
};

export type ItemAction = {
  icon: keyof typeof Ionicons.glyphMap;
  /** Lu par les lecteurs d’écran */
  label: string;
  /** danger : rouge (suppression) */
  tone?: "default" | "primary" | "danger";
  onPress: () => void;
};

const ACTION_COLORS = { default: "#1B2A41", primary: "#2B5EA8", danger: "#DC2626" };

/** Une liste de l'espace enseignant : titre, recherche et ajout fixes, puis des cartes par pages de 20 */
export default function PedagogyList({
  title,
  summary,
  items,
  icon,
  searchPlaceholder,
  emptyLabel,
  addLabel,
  onAdd,
  status = "idle",
  onRetry,
  errorMessage,
  refreshing = false,
  onRefresh,
}: {
  title: string;
  summary: string;
  items: PedagogyItem[];
  icon: keyof typeof Ionicons.glyphMap;
  searchPlaceholder: string;
  emptyLabel: string;
  addLabel?: string;
  onAdd?: () => void;
  /** Liste chargée depuis l'API : squelette pendant le chargement, message et « Réessayer » en cas d'échec */
  status?: "loading" | "failed" | "idle";
  onRetry?: () => void;
  /** Raison de l’échec (message du serveur) */
  errorMessage?: string;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const router = useRouter();
  const listRef = useRef<FlatList<PedagogyItem>>(null);
  const [query, setQuery] = useState("");
  const [requestedPage, setRequestedPage] = useState(1);

  // Recherche dans tout le texte de la carte (sans tenir compte des accents)
  const q = normalize(query);
  const visible = items.filter(
    (i) =>
      !q ||
      normalize(
        [i.title, i.highlight, ...i.lines, i.badge?.label ?? "", ...(i.tags ?? []).map((t) => t.label)].join(" "),
      ).includes(q),
  );

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount); // la liste a pu raccourcir
  const shown = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Chaque page s'ouvre en haut de la liste
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [page]);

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
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">
              {title}
            </Text>
            <Text className="font-inter text-[13px] text-muted">{summary}</Text>
          </View>
        </View>

        <SearchBar
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            setRequestedPage(1);
          }}
          placeholder={searchPlaceholder}
        />

        {/* Bouton d'ajout */}
        {addLabel && onAdd && (
          <Pressable
            onPress={onAdd}
            className="h-[54px] flex-row items-center justify-center gap-2 rounded-2xl bg-primary active:opacity-80"
          >
            <Ionicons name="add" size={22} color="#FFFFFF" />
            <Text className="font-inter-semibold text-base text-white">
              {addLabel}
            </Text>
          </Pressable>
        )}
      </FixedHeader>

      <FlatList
        ref={listRef}
        className="flex-1"
        data={status === "loading" ? [] : shown}
        keyExtractor={(i) => i.id}
        refreshing={refreshing}
        onRefresh={onRefresh}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View className="w-full max-w-[640px] self-center px-5 pb-3">
            <View className="overflow-hidden rounded-3xl bg-white shadow-sm">
            <Pressable
              onPress={item.onPress}
              disabled={!item.onPress}
              accessibilityRole={item.onPress ? "button" : undefined}
              accessibilityLabel={item.onPress ? `${item.title}, voir le détail` : undefined}
              className="flex-row items-center gap-3 p-4 active:opacity-80"
            >
              {item.initials ? (
                <View className="h-11 w-11 items-center justify-center rounded-full bg-soft">
                  <Text className="font-inter-bold text-[14px] text-primary">
                    {item.initials}
                  </Text>
                </View>
              ) : (
                <View className="h-11 w-11 items-center justify-center rounded-xl bg-soft">
                  <Ionicons name={icon} size={20} color="#2B5EA8" />
                </View>
              )}
              <View className="flex-1">
                <Text
                  numberOfLines={2}
                  className="font-inter-bold text-[15px] text-ink"
                >
                  {item.title}
                </Text>
                <Text
                  numberOfLines={1}
                  className="mt-0.5 font-inter-semibold text-xs text-primary"
                >
                  {item.highlight}
                </Text>
                {item.lines.map((line) => (
                  <Text
                    key={line}
                    className="mt-0.5 font-inter text-xs text-muted"
                  >
                    {line}
                  </Text>
                ))}
                {!!item.tags?.length && (
                  <View className="mt-2 flex-row flex-wrap gap-1.5">
                    {item.tags.map((t) => (
                      <Badge key={t.label} label={t.label} tone={t.tone} />
                    ))}
                  </View>
                )}
              </View>
              {item.badge && (
                <Badge label={item.badge.label} tone={item.badge.tone} />
              )}
              {item.onPress && !item.actions?.length && (
                <Ionicons name="chevron-forward" size={18} color="#6B7A90" />
              )}
            </Pressable>
            {!!item.actions?.length && (
              <View className="flex-row justify-end gap-2 border-t border-line px-4 py-2.5">
                {item.actions.map((a) => (
                  <Pressable
                    key={a.label}
                    onPress={a.onPress}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel={`${a.label} : ${item.title}`}
                    className="h-9 w-9 items-center justify-center rounded-full bg-soft active:opacity-70"
                  >
                    <Ionicons
                      name={a.icon}
                      size={18}
                      color={a.tone === "danger" ? ACTION_COLORS.danger : a.tone === "primary" ? ACTION_COLORS.primary : ACTION_COLORS.default}
                    />
                  </Pressable>
                ))}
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
              <View className="items-center gap-3 rounded-3xl bg-white py-12">
                {status === "failed" && (
                  <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
                )}
                <Text className="text-center font-inter text-[14px] text-muted">
                  {status === "failed"
                    ? "Impossible de charger la liste."
                    : q
                      ? "Aucun résultat pour cette recherche."
                      : emptyLabel}
                </Text>
                {status === "failed" && !!errorMessage && (
                  <Text className="px-6 text-center font-inter text-xs text-muted">
                    {errorMessage}
                  </Text>
                )}
                {status === "failed" && onRetry && (
                  <Pressable onPress={onRetry} className="active:opacity-70">
                    <Text className="font-inter-semibold text-[14px] text-primary">
                      Réessayer
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          )
        }
      />

      <PageBar
        page={page}
        pageCount={pageCount}
        hasPrevious={page > 1}
        hasNext={page < pageCount}
        onPrevious={() => setRequestedPage(page - 1)}
        onNext={() => setRequestedPage(page + 1)}
      />
    </View>
  );
}
