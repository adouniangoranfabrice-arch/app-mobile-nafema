import { api, okMessage } from "@/api/client";
import { fetchAllPages } from "@/api/pages";
import { normalize } from "@/utils/text";

/** L'abonnement d'un établissement à un plan (GET /abonnements) */
export type Abonnement = {
  public_key: string;
  debut: string; // AAAA-MM-JJ
  fin: string;
  /** Brut de l'API : « actif », « expire »… */
  statut: string;
  montant: number;
  reference: string;
  reference_paiement: string;
  etab_key: string;
  etab_name: string;
  plan_key: string;
  plan_code: string;
  plan_name: string;
};

type Ref = { public_key?: string; name?: string; nom?: string; code?: string } | null | undefined;

type Raw = {
  public_key?: string;
  debut?: string | null;
  fin?: string | null;
  statut?: string | null;
  status?: string | null;
  montant?: string | number | null;
  reference?: string | null;
  reference_paiement?: string | null;
  etablissement?: Ref;
  etab_name?: string | null;
  plan?: Ref;
  plan_name?: string | null;
};

const txt = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());

const toAbonnement = (r: Raw): Abonnement => ({
  public_key: txt(r.public_key),
  debut: txt(r.debut).slice(0, 10),
  fin: txt(r.fin).slice(0, 10),
  statut: txt(r.statut ?? r.status),
  montant: Number(r.montant) || 0,
  reference: txt(r.reference),
  reference_paiement: txt(r.reference_paiement),
  etab_key: txt(r.etablissement?.public_key),
  etab_name: txt(r.etablissement?.name ?? r.etablissement?.nom ?? r.etab_name),
  plan_key: txt(r.plan?.public_key),
  plan_code: txt(r.plan?.code),
  plan_name: txt(r.plan?.name ?? r.plan?.nom ?? r.plan_name),
});

// Dernière liste chargée : la fiche s'ouvre sans tout recharger
let last: Abonnement[] = [];

/** Tous les abonnements, page après page */
export async function getAbonnements() {
  const raw = await fetchAllPages<Raw>("/abonnements", (a) => a.public_key ?? JSON.stringify(a));
  if (__DEV__ && raw[0]) console.log("Abonnement reçu (exemple) :", JSON.stringify(raw[0])); // pour caler les champs
  last = raw.map(toAbonnement);
  return last;
}

/** Un abonnement : GET /abonnements/{abonnement}, sinon la dernière liste chargée */
export async function getAbonnement(publicKey: string): Promise<Abonnement> {
  try {
    const { data } = await api.get<{ data?: Raw } & Raw>(`/abonnements/${encodeURIComponent(publicKey)}`);
    const raw = (data?.data ?? data) as Raw;
    if (raw && (raw.debut || raw.plan || raw.etablissement)) {
      return toAbonnement({ ...raw, public_key: raw.public_key ?? publicKey });
    }
  } catch {
    // route de détail absente : on se rabat sur la liste
  }
  const known = last.find((a) => a.public_key === publicKey) ??
    (await getAbonnements()).find((a) => a.public_key === publicKey);
  if (!known) throw new Error("Abonnement introuvable");
  return known;
}

export async function deleteAbonnement(publicKey: string) {
  const { data } = await api.delete<{ success?: boolean; message?: string }>(
    `/abonnements/${encodeURIComponent(publicKey)}`,
  );
  return okMessage(data, "Abonnement supprimé avec succès.");
}

/** Aujourd'hui au format AAAA-MM-JJ (heure locale) */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Actif : statut « actif » et date de fin pas encore passée */
export const isActif = (a: Abonnement) =>
  normalize(a.statut).startsWith("actif") && (!a.fin || a.fin >= today());

/** Libellé du statut : « actif » → « Actif », date passée → « Expiré » */
export const statutLabel = (a: Abonnement) => {
  if (isActif(a)) return "Actif";
  const s = normalize(a.statut);
  if (!s || s.startsWith("actif") || s.startsWith("expir")) return "Expiré";
  return a.statut.charAt(0).toUpperCase() + a.statut.slice(1).toLowerCase().replace(/_/g, " ");
};

/* ---------- Création : POST /abonnements ---------- */

/** Corps attendu par POST /abonnements (dates calculées par le serveur d'après la validité du plan) */
export type AbonnementInput = {
  etablissement: string; // public_key
  plan: string; // public_key
  statut: string;
  montant: number;
  mode_paiement: string;
  reference: string;
};

export const STATUTS_ABONNEMENT = [
  { value: "actif", label: "Actif" },
  { value: "en_attente", label: "En attente" },
  { value: "suspendu", label: "Suspendu" },
];

export const MODES_PAIEMENT = [
  { value: "wave", label: "Wave" },
  { value: "orange_money", label: "Orange Money" },
  { value: "mtn_money", label: "MTN Money" },
  { value: "moov_money", label: "Moov Money" },
  { value: "especes", label: "Espèces" },
  { value: "virement", label: "Virement bancaire" },
  { value: "cheque", label: "Chèque" },
];

export async function createAbonnement(input: AbonnementInput) {
  // Référence vide : la clé n'est pas envoyée
  const body = { ...input, reference: input.reference.trim() || undefined };
  if (__DEV__) console.log("Abonnement : création", JSON.stringify(body));
  const { data } = await api.post<{ success?: boolean; message?: string }>("/abonnements", body);
  return okMessage(data, "Abonnement créé avec succès.");
}

/* ---------- Modification : PUT /abonnements/{abonnement} ---------- */

/** Corps attendu par PUT (pas de mode de paiement ; les dates restent gérées par le serveur) */
export type AbonnementUpdate = Omit<AbonnementInput, "mode_paiement">;

export async function updateAbonnement(publicKey: string, input: AbonnementUpdate) {
  const body = { ...input, reference: input.reference.trim() || undefined };
  if (__DEV__) console.log("Abonnement : modification", JSON.stringify(body));
  const { data } = await api.put<{ success?: boolean; message?: string }>(
    `/abonnements/${encodeURIComponent(publicKey)}`,
    body,
  );
  return okMessage(data, "Abonnement modifié avec succès.");
}
