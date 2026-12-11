import { api } from "@/api/client";
import { normalize } from "@/utils/text";

/**
 * Nom de clé comparable : « total_eleves », « nb_élèves », « eleves_count » → « eleves ».
 * "" quand la clé ne dit que « total » ou « count » (le nom vient alors de l'objet parent).
 */
const clean = (key: string) =>
  normalize(key)
    .replace(/[^a-z0-9]/g, "")
    .replace(/^(total|nombre|nb|count)/, "")
    .replace(/(count|total)$/, "");

/** Lit tous les nombres de la réponse, à plat ou imbriqués ; une liste compte pour sa longueur */
function collect(value: unknown, parent: string, out: Record<string, number>) {
  if (!value || typeof value !== "object") return;
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    const name = clean(key) || clean(parent);
    if (!name) continue;
    const n = typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null;
    if (n !== null) out[name] ??= n;
    else if (Array.isArray(v)) out[name] ??= v.length;
    else collect(v, key, out);
  }
}

/**
 * Les compteurs du tableau de bord du site : GET /dashboard.
 * Le format exact n'est pas encore connu : les nombres sont lus par nom de clé (voir clean).
 */
export async function getDashboardCounts() {
  const { data } = await api.get("/dashboard");
  if (__DEV__) console.log("Tableau de bord reçu :", JSON.stringify(data)); // pour caler les champs
  const counts: Record<string, number> = {};
  collect(data, "", counts);
  return counts;
}

/** Le premier compteur trouvé parmi ces noms (déjà nettoyés), sinon undefined */
export const countOf = (counts: Record<string, number>, names: string[]) =>
  names.map((n) => counts[n]).find((n) => n !== undefined);
