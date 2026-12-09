import { api, okMessage } from "@/api/client";
import { fetchAllPages } from "@/api/pages";

/** Un plan d'abonnement à NAFEMA (GET /plans) */
export type Plan = {
  public_key: string;
  code: string;
  name: string;
  /** Prix en FCFA */
  prix: number;
  /** Durée de validité en jours */
  validite: number | null;
  /** null : élèves illimités */
  max_eleves: number | null;
  /** Codes des modules : « eleves », « notes », « sms »… */
  modules: string[];
  version: number | null;
  actif: boolean;
};

type Raw = {
  public_key?: string;
  code?: string | null;
  name?: string | null;
  prix?: string | number | null;
  validite?: string | number | null;
  max_eleves?: string | number | null;
  modules?: string | string[] | null;
  version?: string | number | null;
  actif?: boolean | number | string | null;
};

const num = (v: string | number | null | undefined) => {
  const n = v === null || v === undefined || v === "" ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Les modules arrivent en texte JSON : « ["eleves", "notes"] » */
function toModules(v: Raw["modules"]): string[] {
  if (Array.isArray(v)) return v.map(String);
  if (!v) return [];
  try {
    const parsed = JSON.parse(v);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return v.split(/[,;]/).map((m) => m.replace(/[[\]"]/g, "").trim()).filter(Boolean);
  }
}

const toPlan = (r: Raw): Plan => ({
  public_key: (r.public_key ?? "").trim(),
  code: (r.code ?? "").trim(),
  name: (r.name ?? "").trim(),
  prix: num(r.prix) ?? 0,
  validite: num(r.validite),
  max_eleves: num(r.max_eleves),
  modules: toModules(r.modules),
  version: num(r.version),
  actif: r.actif === true || r.actif === 1 || r.actif === "1",
});

/** Tous les plans, du moins cher au plus cher */
export async function getPlans() {
  const raw = await fetchAllPages<Raw>("/plans", (p) => p.public_key ?? JSON.stringify(p));
  if (__DEV__ && raw[0]) console.log("Plan reçu (exemple) :", JSON.stringify(raw[0])); // pour caler les champs
  return raw.map(toPlan).sort((a, b) => a.prix - b.prix);
}

/** Libellés des modules ; un code inconnu est affiché tel quel */
const MODULES: Record<string, string> = {
  eleves: "Élèves",
  notes: "Notes",
  bulletins: "Bulletins",
  paiements: "Paiements",
  absences: "Absences",
  examens: "Examens",
  sms: "SMS",
  multi_sites: "Multi-sites",
  api: "API",
};

export const moduleLabel = (m: string) =>
  MODULES[m.toLowerCase()] ?? (m ? m.charAt(0).toUpperCase() + m.slice(1).replace(/_/g, " ") : m);

/* ---------- Détail, modification, suppression : /plans/{plan} ---------- */

/** Codes des modules proposés dans le formulaire (ceux du site) */
export const MODULE_CODES = Object.keys(MODULES);

/** Corps de POST /plans et PUT /plans/{plan} */
export type PlanInput = {
  code: string;
  name: string;
  prix: number;
  validite: number;
  /** null : élèves illimités */
  max_eleves: number | null;
  modules: string[];
  version: number;
  actif: boolean;
};

/** Crée un plan (POST /plans) et renvoie le message du serveur */
export async function createPlan(input: PlanInput) {
  if (__DEV__) console.log("Plan : création", JSON.stringify(input));
  const { data } = await api.post<{ success?: boolean; message?: string }>("/plans", input);
  return okMessage(data, "Plan créé avec succès.");
}

/** Un plan : GET /plans/{plan}, enveloppé ou non dans { data } */
export async function getPlan(publicKey: string): Promise<Plan> {
  const { data } = await api.get<{ data?: Raw } & Raw>(`/plans/${encodeURIComponent(publicKey)}`);
  const raw = (data?.data ?? data) as Raw;
  if (__DEV__) console.log("Plan reçu (détail) :", JSON.stringify(raw));
  return toPlan({ ...raw, public_key: raw?.public_key ?? publicKey });
}

export async function updatePlan(publicKey: string, input: PlanInput) {
  if (__DEV__) console.log("Plan : modification", JSON.stringify(input));
  const { data } = await api.put<{ success?: boolean; message?: string }>(
    `/plans/${encodeURIComponent(publicKey)}`,
    input,
  );
  return okMessage(data, "Plan modifié avec succès.");
}

export async function deletePlan(publicKey: string) {
  const { data } = await api.delete<{ success?: boolean; message?: string }>(
    `/plans/${encodeURIComponent(publicKey)}`,
  );
  return okMessage(data, "Plan supprimé avec succès.");
}
