import { api } from "@/api/client";
import { fetchAllPages } from "@/api/pages";
import type { CursorPage } from "@/hooks/use-cursor-pages";

/** Une matière (GET /matieres) */
export type Matiere = {
  public_key: string;
  code: string;
  name: string;
  abreviation: string;
  /** PRESCOLAIRE | PRIMAIRE | SECONDAIRE */
  categorie: string;
};

type Raw = {
  public_key?: string;
  code?: string | null;
  name?: string | null;
  libelle?: string | null;
  abreviation?: string | null;
  abbreviation?: string | null;
  categorie?: string | null;
};

type PageResponse = {
  data?: Raw[];
  pagination?: { next_page_url?: string | null; prev_page_url?: string | null };
};

const txt = (v: string | null | undefined) => (v ?? "").trim();

const toMatiere = (r: Raw): Matiere => ({
  public_key: txt(r.public_key),
  code: txt(r.code),
  name: txt(r.name ?? r.libelle),
  abreviation: txt(r.abreviation ?? r.abbreviation),
  categorie: txt(r.categorie).toUpperCase(),
});

/** Seule la partie après le « ? » est reprise : le token ne part jamais vers un autre hôte */
const queryOf = (url: string | null | undefined) => url?.split("?")[1] ?? null;

/** Une page de matières (pagination par curseur du serveur) */
export async function getMatieresPage(query: string | null, recherche = ""): Promise<CursorPage<Matiere>> {
  const { data } = await api.get<PageResponse>(query ? `/matieres?${query}` : "/matieres", {
    params: { per_page: 20, recherche: recherche.trim() || undefined },
  });
  if (__DEV__ && data?.data?.[0]) console.log("Matière reçue (exemple) :", JSON.stringify(data.data[0]));
  return {
    items: (data?.data ?? []).map(toMatiere),
    nextQuery: queryOf(data?.pagination?.next_page_url),
    prevQuery: queryOf(data?.pagination?.prev_page_url),
  };
}

/** « PRESCOLAIRE » → « Préscolaire » */
export const categorieLabel = (c: string) =>
  ({ PRESCOLAIRE: "Préscolaire", PRIMAIRE: "Primaire", SECONDAIRE: "Secondaire", COLLEGE: "Collège", LYCEE: "Lycée" })[
    c.toUpperCase()
  ] ?? (c ? c.charAt(0) + c.slice(1).toLowerCase() : "Catégorie non précisée");

/** Toutes les matières (listes de choix) */
export async function getAllMatieres() {
  const raw = await fetchAllPages<Raw>("/matieres", (m) => m.public_key ?? JSON.stringify(m));
  return raw.map(toMatiere);
}
