import { api, getToken, okMessage } from "@/api/client";
import axios from "axios";
import { File as FsFile, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

/*
 * Dossier scolaire d'un élève : GET /eleves/{eleve}/dossier (?annee=… pour une autre année),
 * dépôt d'une pièce : POST /eleves/{eleve}/dossier (multipart : type, annee, fichier, date_expiration).
 * Le nom des champs du dépôt est supposé.
 */

type Raw = Record<string, unknown>;

const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const yes = (v: unknown) => v === true || v === 1 || v === "1" || v === "true" || v === "oui";

export type DossierDocument = {
  public_key: string;
  type: string;
  libelle: string;
  nom_original: string;
  mime_type: string;
  taille_ko: number;
  /** non_depose | en_attente | valide | rejete */
  statut: string;
  statut_label: string;
  motif_rejet: string;
  date_expiration: string;
  cree_le: string;
  valide_le: string;
  /** Lien du fichier, si le serveur le donne */
  url: string;
};

export type Piece = {
  type: string;
  label: string;
  permanent: boolean;
  obligatoire: boolean;
  fourni: boolean;
  document: DossierDocument | null;
};

/** Un type de document que l'on peut déposer */
export type TypeDocument = { value: string; label: string; permanent: boolean };

/** Les types connus du site, si le serveur ne renvoie pas sa liste (codes supposés, sauf extrait_naissance) */
export const TYPES_DOCUMENT: TypeDocument[] = [
  { value: "extrait_naissance", label: "Extrait d'acte de naissance", permanent: true },
  { value: "carnet_vaccination", label: "Carnet de vaccination", permanent: true },
  { value: "attestation_cepe", label: "Attestation de réussite au CEPE", permanent: true },
  { value: "attestation_bepc", label: "Attestation de réussite au BEPC", permanent: true },
  { value: "piece_identite_parent", label: "Pièce d'identité du parent / tuteur", permanent: true },
  { value: "certificat_scolarite", label: "Certificat de scolarité / fréquentation", permanent: false },
  { value: "exeat", label: "Exeat (attestation de radiation)", permanent: false },
  { value: "bulletins_precedents", label: "Bulletins de l'année précédente", permanent: false },
  { value: "fiche_orientation", label: "Fiche d'orientation (MENA)", permanent: false },
  { value: "certificat_medical", label: "Certificat médical d'aptitude", permanent: false },
  { value: "autre", label: "Autre document", permanent: false },
];

/** Code du type « Autre document » */
export const isAutre = (type: string) => /^autre/i.test(type);

export type Dossier = {
  eleve: { public_key: string; name: string; matricule: string };
  annees: { public_key: string; name: string; active: boolean; cloturee: boolean }[];
  annee: { public_key: string; name: string } | null;
  cycle: string;
  reinscription: boolean;
  pieces: Piece[];
  /** Tous les types déposables (GET … types), sinon les pièces de la liste et les types connus */
  types: TypeDocument[];
  stats: {
    obligatoires: number;
    obligatoires_fournis: number;
    manquants: number;
    valides: number;
    en_attente: number;
    rejetes: number;
    complet: boolean;
  };
  can: { create: boolean; update: boolean; delete: boolean };
};

function toDocument(d: unknown): DossierDocument | null {
  if (!d || typeof d !== "object") return null;
  const r = d as Raw;
  return {
    public_key: str(r.public_key ?? r.pubkey),
    type: str(r.type),
    libelle: str(r.libelle),
    nom_original: str(r.nom_original),
    mime_type: str(r.mime_type),
    taille_ko: num(r.taille_ko),
    statut: str(r.statut).toLowerCase(),
    statut_label: str(r.statut_label),
    motif_rejet: str(r.motif_rejet),
    date_expiration: str(r.date_expiration),
    cree_le: str(r.cree_le ?? r.created_at),
    valide_le: str(r.valide_le),
    url: str(r.url ?? r.fichier_url ?? r.file_url ?? r.lien ?? r.download_url),
  };
}

function toDossier(r: Raw): Dossier {
  const e = (r.eleve ?? {}) as Raw;
  const a = r.annee as Raw | null | undefined;
  const s = (r.stats ?? {}) as Raw;
  const can = (r.can ?? {}) as Raw;
  const pieces = (Array.isArray(r.checklist) ? r.checklist : []).map((c: Raw) => {
    const document = toDocument(c.document);
    return {
      type: str(c.type),
      label: str(c.label) || document?.libelle || str(c.type),
      permanent: yes(c.est_permanent ?? (c.document as Raw | null)?.est_permanent),
      obligatoire: yes(c.obligatoire),
      fourni: yes(c.fourni),
      document,
    };
  });
  // « types » : liste de textes ou d'objets { type|value|code, label|libelle, est_permanent }
  const fromServer = (Array.isArray(r.types) ? r.types : [])
    .map((t: unknown): TypeDocument | null => {
      if (typeof t === "string") return { value: t, label: TYPES_DOCUMENT.find((k) => k.value === t)?.label ?? t, permanent: false };
      if (!t || typeof t !== "object") return null;
      const o = t as Raw;
      const value = str(o.type ?? o.value ?? o.code ?? o.key);
      if (!value) return null;
      return { value, label: str(o.label ?? o.libelle ?? o.name) || value, permanent: yes(o.est_permanent ?? o.permanent) };
    })
    .filter((t): t is TypeDocument => t !== null);
  const types = new Map<string, TypeDocument>();
  for (const t of fromServer.length ? fromServer : TYPES_DOCUMENT) types.set(t.value, t);
  // Les pièces du dossier gardent leur libellé et leur caractère permanent
  for (const p of pieces) types.set(p.type, { value: p.type, label: p.label, permanent: p.permanent });
  if (![...types.keys()].some(isAutre)) types.set("autre", { value: "autre", label: "Autre document", permanent: false });
  const ordered = [...types.values()].sort((a, b) => Number(isAutre(a.value)) - Number(isAutre(b.value)));

  return {
    types: ordered,
    eleve: {
      public_key: str(e.public_key),
      name: [str(e.name), str(e.firstname)].filter(Boolean).join(" "),
      matricule: str(e.matricule),
    },
    annees: (Array.isArray(r.annees) ? r.annees : []).map((y: Raw) => ({
      public_key: str(y.public_key),
      name: str(y.name),
      active: yes(y.active),
      cloturee: yes(y.cloturee),
    })),
    annee: a ? { public_key: str(a.public_key), name: str(a.name) } : null,
    cycle: str(r.cycle),
    reinscription: yes(r.est_reinscription),
    pieces,
    stats: {
      obligatoires: num(s.obligatoires),
      obligatoires_fournis: num(s.obligatoires_fournis),
      manquants: num(s.manquants),
      valides: num(s.valides),
      en_attente: num(s.en_attente),
      rejetes: num(s.rejetes),
      complet: yes(s.complet),
    },
    // Sans indication du serveur, on laisse déposer
    can: {
      create: can.create === undefined ? true : yes(can.create),
      update: can.update === undefined ? true : yes(can.update),
      delete: yes(can.delete),
    },
  };
}

const path = (eleve: string) => `/eleves/${encodeURIComponent(eleve)}/dossier`;

/** Le dossier d'un élève pour une année (par défaut : l'année active) */
export async function getDossier(eleve: string, annee?: string): Promise<Dossier> {
  const { data } = await api.get<Raw>(path(eleve), { params: annee ? { annee } : undefined });
  if (__DEV__) console.log("Dossier reçu :", JSON.stringify(data).slice(0, 1500));
  const inner = (data.dossier ?? (data.data as Raw | undefined)?.dossier ?? data.data ?? data) as Raw;
  return toDossier(inner);
}

export type PickedFile = { uri: string; name: string; type: string; file?: File };

type DepotBody = { type: string; libelle?: string; annee?: string; date_expiration?: string; file: PickedFile };

/** Corps multipart d'un dépôt : type, libelle, annee, date_expiration, fichier */
async function depotForm(input: DepotBody) {
  const form = new FormData();
  form.append("type", input.type);
  if (input.libelle) form.append("libelle", input.libelle);
  if (input.annee) form.append("annee", input.annee);
  if (input.date_expiration) form.append("date_expiration", input.date_expiration);
  if (Platform.OS === "web") {
    // Sur le web, le sélecteur donne directement le fichier
    const blob = input.file.file ?? (await (await fetch(input.file.uri)).blob());
    form.append("fichier", blob, input.file.name);
  } else {
    form.append("fichier", { uri: input.file.uri, name: input.file.name, type: input.file.type } as unknown as Blob);
  }
  return form;
}

const multipart = { headers: { "Content-Type": "multipart/form-data" }, timeout: 60000 };

/** Dépose une pièce du dossier : POST /eleves/{eleve}/dossier */
export async function deposerPiece(eleve: string, input: DepotBody) {
  const { data } = await api.post<{ success?: boolean; message?: string }>(path(eleve), await depotForm(input), multipart);
  return okMessage(data, "Document déposé avec succès.");
}

/**
 * Remplace le fichier d'un document : PATCH /dossier-eleves/{document}.
 * Avec un fichier joint, on envoie un POST avec _method=PATCH (PHP ne lit pas un multipart en PATCH).
 */
export async function remplacerDocument(doc: string, input: DepotBody) {
  const form = await depotForm(input);
  form.append("_method", "PATCH");
  const { data } = await api.post<{ success?: boolean; message?: string }>(docPath(doc), form, multipart);
  // En développement : ce que le serveur dit avoir enregistré (nom du fichier, statut…)
  if (__DEV__) console.log("Remplacement : réponse", JSON.stringify(data));
  return okMessage(data, "Document remplacé avec succès.");
}

/** « en_attente » → « En attente » */
export const statutPiece = (p: Piece) =>
  p.document?.statut_label ||
  ({ non_depose: "Non déposé", en_attente: "En attente", valide: "Validé", rejete: "Rejeté" } as Record<string, string>)[
    p.document?.statut ?? ""
  ] ||
  (p.fourni ? "Déposé" : "Non déposé");

/*
 * Actions sur un document déposé :
 * supprimer DELETE /dossier-eleves/{document}, aperçu GET /dossier-eleves/{document}/preview.
 * Valider / rejeter : POST /eleves/{eleve}/dossier (route donnée ; seules GET et POST y sont acceptées),
 * corps supposé { document, action, statut, motif_rejet }. Si le serveur le refuse (ex. il y attend un fichier),
 * on passe par PATCH /dossier-eleves/{document} { statut, motif_rejet }.
 */
const docPath = (doc: string) => `/dossier-eleves/${encodeURIComponent(doc)}`;

async function decider(eleve: string, doc: string, body: Record<string, string>, fallback: string) {
  try {
    const { data } = await api.post<{ success?: boolean; message?: string }>(path(eleve), { document: doc, ...body });
    return okMessage(data, fallback);
  } catch (err) {
    const status = axios.isAxiosError(err) ? err.response?.status : undefined;
    if (status !== 405 && status !== 422) throw err;
    const { data } = await api.patch<{ success?: boolean; message?: string }>(docPath(doc), {
      statut: body.statut,
      ...(body.motif_rejet ? { motif_rejet: body.motif_rejet } : {}),
    });
    return okMessage(data, fallback);
  }
}

export const validerDocument = (eleve: string, doc: string) =>
  decider(eleve, doc, { action: "valider", statut: "valide" }, "Document validé.");

export const rejeterDocument = (eleve: string, doc: string, motif: string) =>
  decider(eleve, doc, { action: "rejeter", statut: "rejete", motif_rejet: motif }, "Document rejeté.");

export async function supprimerDocument(doc: string) {
  const { data } = await api.delete<{ success?: boolean; message?: string }>(docPath(doc));
  return okMessage(data, "Document supprimé.");
}

export type Apercu = {
  kind: "image" | "pdf" | "autre";
  /** Web : URL locale (blob) ; téléphone : fichier téléchargé dans le cache */
  uri: string;
  /** PDF sur téléphone : contenu en base64, lu par pdf.js dans la WebView */
  base64?: string;
  mime: string;
};

const kindOf = (mime: string, name: string): Apercu["kind"] =>
  /^image\//.test(mime) || /\.(jpe?g|png|webp|gif)$/i.test(name)
    ? "image"
    : /pdf/.test(mime) || /\.pdf$/i.test(name)
      ? "pdf"
      : "autre";

/** Le fichier d'un document, pour l'afficher : GET /dossier-eleves/{document}/preview (avec le jeton) */
export async function chargerApercu(publicKey: string, name: string, mime: string): Promise<Apercu> {
  const url = `${docPath(publicKey)}/preview`;
  if (Platform.OS === "web") {
    const { data } = await api.get<Blob>(url, { responseType: "blob", timeout: 60000 });
    const type = data.type || mime;
    return { kind: kindOf(type, name), uri: URL.createObjectURL(data), mime: type };
  }
  const token = await getToken();
  const safe = (name || `document-${publicKey}`).replace(/[^\w.\-]+/g, "_");
  const file = await FsFile.downloadFileAsync(`${api.defaults.baseURL ?? ""}${url}`, new FsFile(Paths.cache, safe), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    idempotent: true,
  });
  const type = mime || file.type || "";
  const kind = kindOf(type, safe);
  return { kind, uri: file.uri, mime: type, base64: kind === "pdf" ? await file.base64() : undefined };
}

/** Ouvrir le fichier avec une autre application du téléphone */
export async function partagerApercu(a: Apercu, title: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error("Aucune application pour ouvrir ce fichier.");
  await Sharing.shareAsync(a.uri, { mimeType: a.mime || undefined, dialogTitle: title });
}
