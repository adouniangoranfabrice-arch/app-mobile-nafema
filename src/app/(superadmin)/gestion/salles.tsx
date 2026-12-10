import { SkeletonList } from "@/components/ui/Skeleton";
import { apiErrorMessage } from "@/api/client";
import {
  createSalle,
  deleteSalle,
  getSalles,
  Salle,
  takeSallesStale,
  updateSalle,
} from "@/api/salles";
import AddSalleModal from "@/components/gestion/AddSalleModal";
import FixedHeader from "@/components/ui/FixedHeader";
import PageBar from "@/components/ui/PageBar";
import SearchBar from "@/components/ui/SearchBar";
import { showToast } from "@/components/ui/Toast";
import { useGestion } from "@/hooks/use-gestion";
import { IconButton } from "@/organisation/ui";
import { confirmDelete } from "@/utils/confirm";
import { normalize } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";

const MONO = Platform.select({ ios: "Menlo", default: "monospace" });
const PAGE_SIZE = 20;

const plural = (n: number) => (n > 1 ? "s" : "");

export default function Salles() {
  const router = useRouter();
  const { canEdit, href } = useGestion();
  const listRef = useRef<FlatList<Salle>>(null);
  const lastRequest = useRef(0);

  const [salles, setSalles] = useState<Salle[]>([]);
  const [status, setStatus] = useState<
    "loading" | "refreshing" | "idle" | "failed"
  >("loading");
  const [query, setQuery] = useState("");
  const [requestedPage, setRequestedPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Salle | null>(null);

  const load = useCallback(async (next: "loading" | "refreshing") => {
    const request = ++lastRequest.current;
    setStatus(next);
    try {
      const all = await getSalles();
      if (request !== lastRequest.current) return; // une requête plus récente a pris le relais
      setSalles(all);
      setStatus("idle");
    } catch {
      if (request === lastRequest.current) setStatus("failed");
    }
  }, []);

  useEffect(() => {
    load("loading");
    return () => {
      lastRequest.current++; // écran quitté : la réponse en cours est ignorée
    };
  }, [load]);

  // Retour d'un détail où la salle a été modifiée : on recharge
  useFocusEffect(
    useCallback(() => {
      if (takeSallesStale()) load("refreshing");
    }, [load]),
  );

  const closeForm = () => {
    setAdding(false);
    setEditing(null);
  };

  const remove = (s: Salle) =>
    confirmDelete("Supprimer la salle", s.name || s.code, async () => {
      try {
        const message = await deleteSalle(s.public_key);
        load("refreshing");
        showToast(message);
      } catch (error) {
        Alert.alert("Suppression impossible", apiErrorMessage(error));
      }
    });

  const openDetail = (s: Salle) =>
    router.push(
      href("salle-detail", {
        code: s.code,
        public_key: s.public_key,
        name: s.name,
        capacite: s.capacite === null ? "" : String(s.capacite),
        type_salle: s.type_salle,
        etab_name: s.etab_name,
        created_at: s.created_at,
        updated_at: s.updated_at,
      }),
    );

  // Recherche par code, nom, type ou établissement (sans tenir compte des accents)
  const q = normalize(query);
  const visible = salles.filter(
    (s) => !q || normalize(`${s.code} ${s.name} ${s.type_salle} ${s.etab_name}`).includes(q),
  );

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount); // la liste a pu raccourcir
  const shown = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Chaque page s'ouvre en haut de la liste
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [page]);

  const loading = status === "loading";
  const failed = status === "failed";

  const summary = loading
    ? "Chargement…"
    : `${visible.length} salle${plural(visible.length)}`;

  return (
    <View className="flex-1 bg-page">
      <StatusBar style="auto" />

      <FixedHeader>
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            className="h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm active:opacity-80"
          >
            <Ionicons name="chevron-back" size={22} color="#2B5EA8" />
          </Pressable>
          <View className="flex-1">
            <Text className="font-inter-bold text-[20px] leading-8 text-ink">
              Salles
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
          placeholder="Rechercher une salle"
        />

        {/* Bouton d'ajout */}
        {canEdit && (
          <Pressable
            onPress={() => setAdding(true)}
            className="h-[54px] flex-row items-center justify-center gap-2 rounded-2xl bg-primary active:opacity-80"
          >
            <Ionicons name="add" size={22} color="#FFFFFF" />
            <Text className="font-inter-semibold text-base text-white">
              Nouvelle salle
            </Text>
          </Pressable>
        )}
      </FixedHeader>

      <FlatList
        ref={listRef}
        className="flex-1"
        data={shown}
        keyExtractor={(s) => s.public_key}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 16 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshing={status === "refreshing"}
        onRefresh={() => load("refreshing")}
        renderItem={({ item }) => (
          <View className="w-full max-w-[640px] self-center px-5 pb-3">
            <View className="flex-row items-center gap-3 rounded-3xl bg-white p-4 shadow-sm">
              <Pressable
                onPress={() => openDetail(item)}
                accessibilityRole="button"
                accessibilityLabel={item.name}
                className="flex-1 active:opacity-70"
              >
                <Text
                  numberOfLines={2}
                  className="font-inter-semibold text-[15px] text-ink"
                >
                  {item.name}
                </Text>
                <Text
                  style={{ fontFamily: MONO }}
                  className="mt-0.5 text-xs text-muted"
                >
                  {item.code}
                  {item.type_salle ? ` · ${item.type_salle}` : ""}
                  {item.capacite !== null ? ` · ${item.capacite} places` : ""}
                </Text>
                <Text
                  numberOfLines={1}
                  className="mt-0.5 font-inter-semibold text-xs text-primary"
                >
                  {item.etab_name}
                </Text>
              </Pressable>

              {/* Actions : voir, modifier, supprimer */}
              <View className="flex-row items-center gap-1.5">
                <IconButton
                  icon="eye-outline"
                  color="#1B2A41"
                  label="Voir"
                  onPress={() => openDetail(item)}
                />
                {canEdit && (
                  <IconButton
                    icon="create-outline"
                    color="#2B5EA8"
                    label="Modifier"
                    onPress={() => setEditing(item)}
                  />
                )}
                {canEdit && (
                  <IconButton
                    icon="trash-outline"
                    color="#DC2626"
                    label="Supprimer"
                    onPress={() => remove(item)}
                  />
                )}
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={
          loading || failed ? undefined : (
            <View className="w-full max-w-[640px] self-center px-5">
              <View className="items-center rounded-3xl bg-white py-12">
                <Text className="font-inter text-[14px] text-muted">
                  Aucune salle trouvée.
                </Text>
              </View>
            </View>
          )
        }
        ListFooterComponent={
          failed ? (
            <View className="w-full max-w-[640px] self-center px-5">
              <View className="items-center gap-3 rounded-3xl bg-white py-8">
                <Ionicons
                  name="cloud-offline-outline"
                  size={28}
                  color="#9AA7B8"
                />
                <Text className="text-center font-inter-semibold text-[15px] text-ink">
                  Impossible de charger les salles
                </Text>
                <Pressable
                  onPress={() => load("loading")}
                  className="active:opacity-70"
                >
                  <Text className="font-inter-semibold text-[14px] text-primary">
                    Réessayer
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : loading ? (
            shown.length === 0 ? (
              <SkeletonList />
            ) : (
              <View className="items-center py-4">
                <ActivityIndicator color="#2B5EA8" />
              </View>
            )
          ) : undefined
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

      {/* Formulaire : ajout ou modification */}
      <AddSalleModal
        visible={adding || editing !== null}
        salle={editing}
        onClose={closeForm}
        onSave={async (data) => {
          const message = editing
            ? await updateSalle(editing.public_key, data)
            : await createSalle(data);
          closeForm();
          load("refreshing");
          showToast(message);
        }}
      />
    </View>
  );
}
