import { api } from "@/api/client";

/** Un lien établissement ↔ cycle (GET /etablissement-cycles) */
export type EtablissementCycle = {
  public_key: string;
  etab_key: string;
  etab_name: string;
  cycle_key: string;
  cycle_code: string;
  cycle_name: string;
};

type Raw = {
  public_key?: string;
  etab_key?: string | null;
  etab_name?: string | null;
  cycle_key?: string | null;
  cycle_code?: string | null;
  cycle_name?: string | null;
};

type PageResponse = {
  data?: Raw[];
  pagination?: { next_page_url?: string | null; prev_page_url?: string | null; per_page?: number };
};

const txt = (v: string | null | undefined) => (v ?? "").trim();

const toLink = (r: Raw): EtablissementCycle => ({
  public_key: txt(r.public_key),
  etab_key: txt(r.etab_key),
  etab_name: txt(r.etab_name),
  cycle_key: txt(r.cycle_key),
  cycle_code: txt(r.cycle_code),
  cycle_name: txt(r.cycle_name),
});

/** Seule la partie après le « ? » est reprise : le token ne part jamais vers un autre hôte */
const queryOf = (url: string | null | undefined) => url?.split("?")[1] ?? null;

/**
 * Une page de liens établissement ↔ cycle (pagination par curseur du serveur).
 * `query` : la partie après le « ? » de next_page_url ou prev_page_url (null : première page).
 */
export async function getEtablissementCyclesPage(query: string | null, recherche = "") {
  const { data } = await api.get<PageResponse>(
    query ? `/etablissement-cycles?${query}` : "/etablissement-cycles",
    { params: { per_page: 20, recherche: recherche.trim() || undefined } },
  );
  if (__DEV__ && data?.data?.[0]) console.log("Établissement-cycle reçu (exemple) :", JSON.stringify(data.data[0]));
  return {
    items: (data?.data ?? []).map(toLink),
    nextQuery: queryOf(data?.pagination?.next_page_url),
    prevQuery: queryOf(data?.pagination?.prev_page_url),
  };
}
