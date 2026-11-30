import { api } from "@/api/client";

type Pagination = { next_page_url?: string | null } | null | undefined;

/** Réponse d'une liste : { data: [...], pagination }, ou { data: { data: [...], next_page_url } } (pagination Laravel), ou [...] */
type PageResponse<T> =
  | { data?: T[] | { data?: T[]; next_page_url?: string | null } | null; pagination?: Pagination; links?: { next?: string | null } }
  | T[];

const PER_PAGE = 20;

/** Les éléments et le lien de la page suivante, quel que soit le format de la réponse */
function readPage<T>(body: PageResponse<T>): { items: T[]; next: string | null } {
  if (Array.isArray(body)) return { items: body, next: null };
  const data = body?.data;
  if (Array.isArray(data)) {
    return { items: data, next: body.pagination?.next_page_url ?? body.links?.next ?? null };
  }
  if (data && typeof data === "object" && Array.isArray(data.data)) {
    return { items: data.data, next: data.next_page_url ?? body.pagination?.next_page_url ?? null };
  }
  return { items: [], next: null };
}

/**
 * Tous les éléments d'une liste de l'API, page après page, sans doublon.
 * Le lien next_page_url décide comment on passe à la suite (page ou curseur) :
 * seule sa partie après le « ? » est reprise, pour que le token ne parte jamais vers un autre hôte.
 */
export async function fetchAllPages<T>(
  path: string,
  keyOf: (item: T) => string,
) {
  const all = new Map<string, T>();
  let query: string | null = null;
  do {
    const response: { data: PageResponse<T> } = await api.get<PageResponse<T>>(
      query ? `${path}?${query}` : path,
      { params: { per_page: PER_PAGE } },
    );
    const { items, next } = readPage(response.data);
    const before = all.size;
    items.forEach((item) => all.set(keyOf(item), item));
    // Une page sans rien de nouveau : on s'arrête, sinon on redemanderait sans fin
    query = all.size > before ? (next?.split("?")[1] ?? null) : null;
  } while (query);
  return [...all.values()];
}
