import { apiErrorMessage } from "@/api/client";
import {
  deposerPiece,
  Dossier,
  DossierDocument,
  getDossier,
  Piece,
  rejeterDocument,
  remplacerDocument,
  statutPiece,
  supprimerDocument,
  validerDocument,
} from "@/api/dossiers";
import DeposerPieceModal from "@/components/gestion/DeposerPieceModal";
import FixedHeader from "@/components/ui/FixedHeader";
import { FormSheet, SheetModal } from "@/components/ui/FormSheet";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { SkeletonInfo } from "@/components/ui/Skeleton";
import { showToast } from "@/components/ui/Toast";
import { useGestion } from "@/hooks/use-gestion";
import { Badge } from "@/organisation/ui";
import { Tone } from "@/organisation/types";
import { useTheme } from "@/theme/theme";
import { confirmDelete } from "@/utils/confirm";
import { formatDateTime } from "@/utils/dates";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

const STATUT_TONE: Record<string, Tone> = { valide: "green", en_attente: "amber", rejete: "dark", non_depose: "slate" };

/** Dossier scolaire d'un élève : GET /eleves/{eleve}/dossier, dépôt des pièces */
export default function DossierScolaire() {
  const router = useRouter();
  const { colors } = useTheme();
  const { href } = useGestion();
  const { eleve, name, matricule } = useLocalSearchParams<{ eleve: string; name?: string; matricule?: string }>();
  const [d, setD] = useState<Dossier | null>(null);
  const [annee, setAnnee] = useState("");
  const [status, setStatus] = useState<"loading" | "refreshing" | "idle" | "failed">("loading");
  const [error, setError] = useState("");

  const load = useCallback(
    async (next: "loading" | "refreshing", year?: string) => {
      setStatus(next);
      try {
        const dossier = await getDossier(eleve, year || undefined);
        setD(dossier);
        if (dossier.annee) setAnnee(dossier.annee.public_key);
        setStatus("idle");
      } catch (e) {
        setError(apiErrorMessage(e));
        setStatus("failed");
      }
    },
    [eleve],
  );

  useEffect(() => {
    load("loading");
  }, [load]);

  /** null : formulaire fermé ; "" : Ajouter un document ; sinon la pièce choisie */
  const [depot, setDepot] = useState<string | null>(null);

  // Pièce à rejeter (fenêtre du motif) et document en cours de traitement
  const [rejet, setRejet] = useState<Piece | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  /** Lance une action sur un document, affiche le message et recharge le dossier */
  const run = async (doc: string, action: () => Promise<string>) => {
    setBusy(doc);
    try {
      showToast(await action());
      load("refreshing", annee);
    } catch (e) {
      showToast(apiErrorMessage(e), "error");
    } finally {
      setBusy(null);
    }
  };

  const actions: PieceActions = {
    // Aperçu : le fichier s'affiche dans l'application
    apercu: (doc) =>
      router.push(
        href("apercu-document", {
          document: doc.public_key,
          name: doc.nom_original || doc.libelle || "Document",
          mime: doc.mime_type,
        }),
      ),
    valider: (doc) => run(doc.public_key, () => validerDocument(eleve, doc.public_key)),
    rejeter: (p) => setRejet(p),
    supprimer: (p, doc) =>
      confirmDelete("Supprimer ce document ?", `${p.label} · ${doc.nom_original || "fichier"}`, () =>
        run(doc.public_key, () => supprimerDocument(doc.public_key)),
      ),
  };

  const permanentes = d?.pieces.filter((p) => p.permanent) ?? [];
  const annuelles = d?.pieces.filter((p) => !p.permanent) ?? [];
  const canDepose = d ? d.can.create || d.can.update : false;
  const sub = [d?.eleve.matricule || matricule, d?.cycle].filter(Boolean).join(" · ");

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
          <Text className="flex-1 font-inter-bold text-[20px] leading-8 text-ink">Dossier scolaire</Text>
        </View>
      </FixedHeader>

      <ScrollView
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={status === "refreshing"}
            onRefresh={() => load("refreshing", annee)}
            tintColor="#2B5EA8"
            colors={["#2B5EA8"]}
          />
        }
      >
        <View className="w-full max-w-[640px] gap-4 self-center px-5">
          {/* Élève */}
          <View className="rounded-3xl bg-primary p-5">
            <View className="flex-row items-center gap-3.5">
              <View className="h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                <Ionicons name="document-text-outline" size={24} color="#FFE600" />
              </View>
              <View className="flex-1">
                <Text numberOfLines={2} className="font-inter-bold text-[20px] leading-7 text-white">
                  {d?.eleve.name || name || "Élève"}
                </Text>
                {!!sub && <Text className="font-inter text-[13px] text-white/70">{sub}</Text>}
              </View>
            </View>
          </View>

          {/* Comme sur le site : fiche élève et ajout d'un document */}
          <View className="flex-row gap-3">
            <SmallButton
              icon="person-outline"
              label="Fiche élève"
              onPress={() => router.push(href("eleves-detail", { public_key: eleve, name: d?.eleve.name || name || "" }))}
            />
            {canDepose && (
              <SmallButton icon="add" label="Ajouter un document" primary onPress={() => setDepot("")} />
            )}
          </View>

          {status === "loading" ? (
            <SkeletonInfo rows={5} />
          ) : !d ? (
            <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12">
              <Ionicons name="cloud-offline-outline" size={28} color="#9AA7B8" />
              <Text className="text-center font-inter-semibold text-[15px] text-ink">
                Impossible de charger le dossier
              </Text>
              {!!error && <Text className="text-center font-inter text-xs text-muted">{error}</Text>}
              <Pressable onPress={() => load("loading")} className="active:opacity-70">
                <Text className="font-inter-semibold text-[14px] text-primary">Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Année scolaire */}
              <View className="rounded-3xl bg-white p-4 shadow-sm">
                <Select
                  label="Année scolaire"
                  icon="calendar-outline"
                  value={annee}
                  options={d.annees.map((y) => ({
                    value: y.public_key,
                    label: `${y.name}${y.active ? " (active)" : y.cloturee ? " (clôturée)" : ""}`,
                  }))}
                  onChange={(v) => {
                    setAnnee(v);
                    load("refreshing", v);
                  }}
                  containerClassName="mb-3"
                />
                <View className="flex-row flex-wrap gap-2">
                  <Badge label={d.reinscription ? "Réinscription" : "Nouvelle inscription"} tone="blue" />
                  {d.stats.manquants > 0 ? (
                    <View className="rounded-full bg-red-500 px-2.5 py-0.5">
                      <Text className="font-inter-semibold text-xs text-white">
                        {d.stats.manquants} pièce{d.stats.manquants > 1 ? "s" : ""} obligatoire
                        {d.stats.manquants > 1 ? "s" : ""} manquante{d.stats.manquants > 1 ? "s" : ""}
                      </Text>
                    </View>
                  ) : (
                    d.stats.complet && <Badge label="Dossier complet" tone="green" />
                  )}
                </View>
              </View>

              {/* Compteurs */}
              <View className="flex-row flex-wrap gap-3">
                <Stat
                  label="Pièces obligatoires"
                  value={`${d.stats.obligatoires_fournis} / ${d.stats.obligatoires}`}
                  icon="documents-outline"
                  color="#2B5EA8"
                />
                <Stat label="Validées" value={String(d.stats.valides)} icon="checkmark" color="#16A34A" />
                <Stat label="En attente" value={String(d.stats.en_attente)} icon="time-outline" color="#D97706" />
                <Stat label="Rejetées" value={String(d.stats.rejetes)} icon="alert-circle-outline" color="#DC2626" />
              </View>

              <PieceGroup
                title="Pièces permanentes"
                hint="Fournies une seule fois pour toute la scolarité dans l'établissement."
                pieces={permanentes}
                canDepose={canDepose}
                canValidate={!!d.can.update}
                canDelete={!!d.can.delete}
                busy={busy}
                actions={actions}
                onDepose={setDepot}
              />
              <PieceGroup
                title="Pièces de l'année"
                hint="À fournir pour l'année scolaire sélectionnée."
                pieces={annuelles}
                canDepose={canDepose}
                canValidate={!!d.can.update}
                canDelete={!!d.can.delete}
                busy={busy}
                actions={actions}
                onDepose={setDepot}
              />
            </>
          )}
        </View>
      </ScrollView>

      <SheetModal visible={rejet !== null} onClose={() => setRejet(null)}>
        <RejetForm
          piece={rejet}
          onClose={() => setRejet(null)}
          onSubmit={(motif) => {
            const doc = rejet?.document;
            setRejet(null);
            if (doc) run(doc.public_key, () => rejeterDocument(eleve, doc.public_key, motif));
          }}
        />
      </SheetModal>

      <DeposerPieceModal
        visible={depot !== null}
        dossier={d}
        type={depot ?? ""}
        annee={annee}
        onClose={() => setDepot(null)}
        onSave={async (input) => {
          // Pièce qui a déjà un fichier : on le remplace (PUT /dossier-eleves/{document}), sinon dépôt
          const existing = d?.pieces.find((p) => p.type === input.type)?.document;
          const replace = existing?.public_key && existing.statut !== "non_depose";
          const message = replace
            ? await remplacerDocument(existing.public_key, input)
            : await deposerPiece(eleve, input);
          load("refreshing", annee);
          return message;
        }}
      />
    </View>
  );
}

function SmallButton({
  icon,
  label,
  onPress,
  primary,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`flex-1 flex-row items-center justify-center gap-2 rounded-2xl px-3 py-3 active:opacity-70 ${
        primary ? "bg-primary" : "border border-line bg-white"
      }`}
    >
      <Ionicons name={icon} size={18} color={primary ? "#FFFFFF" : "#1B2A41"} />
      <Text numberOfLines={1} className={`font-inter-semibold text-[14px] ${primary ? "text-white" : "text-ink"}`}>
        {label}
      </Text>
    </Pressable>
  );
}

function Stat({ label, value, icon, color }: { label: string; value: string; icon: IconName; color: string }) {
  return (
    <View className="min-w-[45%] flex-1 gap-1.5 rounded-2xl bg-white p-4 shadow-sm">
      <Text className="font-inter text-xs text-muted">{label}</Text>
      <View className="flex-row items-center gap-2">
        <Ionicons name={icon} size={18} color={color} />
        <Text className="font-inter-bold text-[20px] text-ink">{value}</Text>
      </View>
    </View>
  );
}

function PieceGroup({
  title,
  hint,
  pieces,
  canDepose,
  canValidate,
  canDelete,
  busy,
  actions,
  onDepose,
}: {
  title: string;
  hint: string;
  pieces: Piece[];
  canDepose: boolean;
  canValidate: boolean;
  canDelete: boolean;
  busy: string | null;
  actions: PieceActions;
  onDepose: (type: string) => void;
}) {
  if (pieces.length === 0) return null;
  return (
    <View className="gap-2">
      <View className="px-1">
        <Text className="font-inter-bold text-[16px] text-ink">{title}</Text>
        <Text className="font-inter text-xs text-muted">{hint}</Text>
      </View>
      <View className="rounded-3xl bg-white px-4 shadow-sm">
        {pieces.map((p, n) => {
          const doc = p.document;
          const statut = doc?.statut || (p.fourni ? "en_attente" : "non_depose");
          const hasFile = !!doc?.public_key && statut !== "non_depose";
          const working = !!busy && busy === doc?.public_key;
          return (
            <View key={p.type} className={`gap-2 py-3.5 ${n > 0 ? "border-t border-line" : ""}`}>
              <View className="flex-row items-start gap-3">
                <Ionicons name="document-text-outline" size={20} color="#9AA7B8" style={{ marginTop: 2 }} />
                <View className="flex-1 gap-1.5">
                  <Text className="font-inter-semibold text-[15px] text-ink">{p.label}</Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {p.obligatoire && <Badge label="Obligatoire" tone="slate" />}
                    <Badge label={statutPiece(p)} tone={STATUT_TONE[statut] ?? "slate"} />
                  </View>
                  <Text className="font-inter text-xs text-muted">
                    {doc?.nom_original
                      ? [
                          doc.nom_original,
                          doc.taille_ko ? `${doc.taille_ko} Ko` : "",
                          doc.cree_le ? `déposé le ${formatDateTime(doc.cree_le) || doc.cree_le}` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : "Aucun document fourni."}
                  </Text>
                  {!!doc?.motif_rejet && statut === "rejete" && (
                    <Text className="font-inter text-xs text-red-600">Motif du rejet : {doc.motif_rejet}</Text>
                  )}
                </View>
              </View>
              {/* Fichier déposé : aperçu, valider, rejeter, remplacer, supprimer ; sinon : déposer.
                  Boutons de même largeur, trois par ligne au plus : la dernière ligne se partage la largeur */}
              {working ? (
                <View className="flex-row items-center justify-center gap-2 py-2">
                  <ActivityIndicator size="small" color="#2B5EA8" />
                  <Text className="font-inter text-[13px] text-muted">Traitement…</Text>
                </View>
              ) : (
                <View className="flex-row flex-wrap gap-2">
                  {doc && hasFile && (
                    <ActionChip icon="eye-outline" label="Aperçu" onPress={() => actions.apercu(doc)} />
                  )}
                  {doc && hasFile && canValidate && statut === "en_attente" && (
                    <>
                      <ActionChip
                        icon="checkmark"
                        label="Valider"
                        tone="green"
                        onPress={() => actions.valider(doc)}
                        disabled={!!busy}
                      />
                      <ActionChip icon="close" label="Rejeter" onPress={() => actions.rejeter(p)} disabled={!!busy} />
                    </>
                  )}
                  {canDepose && (
                    <ActionChip
                      icon="cloud-upload-outline"
                      label={hasFile ? "Remplacer" : "Déposer"}
                      tone={hasFile ? "default" : "dark"}
                      onPress={() => onDepose(p.type)}
                      disabled={!!busy}
                    />
                  )}
                  {doc && hasFile && canDelete && (
                    <ActionChip
                      icon="trash-outline"
                      label="Supprimer"
                      tone="danger"
                      onPress={() => actions.supprimer(p, doc)}
                      disabled={!!busy}
                    />
                  )}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

type PieceActions = {
  apercu: (doc: DossierDocument) => void;
  valider: (doc: DossierDocument) => void;
  rejeter: (p: Piece) => void;
  supprimer: (p: Piece, doc: DossierDocument) => void;
};

const CHIP = {
  default: { box: "border border-line bg-white", text: "text-ink", icon: "#1B2A41" },
  green: { box: "bg-green-600", text: "text-white", icon: "#FFFFFF" },
  dark: { box: "bg-[#1B2A41]", text: "text-white", icon: "#FFFFFF" },
  danger: { box: "border border-red-200 bg-red-50", text: "text-red-600", icon: "#DC2626" },
};

function ActionChip({
  icon,
  label,
  onPress,
  tone = "default",
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: keyof typeof CHIP;
  disabled?: boolean;
}) {
  const t = CHIP[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`min-w-[30%] flex-1 flex-row items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 active:opacity-70 ${t.box} ${disabled ? "opacity-50" : ""}`}
    >
      <Ionicons name={icon} size={16} color={t.icon} />
      <Text numberOfLines={1} className={`font-inter-semibold text-[13px] ${t.text}`}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Motif du rejet d'une pièce */
function RejetForm({
  piece,
  onClose,
  onSubmit,
}: {
  piece: Piece | null;
  onClose: () => void;
  onSubmit: (motif: string) => void;
}) {
  const [motif, setMotif] = useState("");
  const [error, setError] = useState("");
  return (
    <FormSheet
      title="Rejeter le document"
      subtitle={piece?.label}
      submitLabel="Rejeter"
      showError={!!error}
      onClose={onClose}
      onSubmit={() => {
        if (!motif.trim()) {
          setError("Indiquez le motif du rejet.");
          return false;
        }
        onSubmit(motif.trim());
      }}
    >
      <Input
        label="Motif du rejet"
        icon="chatbox-ellipses-outline"
        placeholder="Ex. : document illisible"
        value={motif}
        onChangeText={(v) => {
          setMotif(v);
          setError("");
        }}
        multiline
        error={error}
      />
    </FormSheet>
  );
}
