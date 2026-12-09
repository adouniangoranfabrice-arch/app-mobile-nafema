import { apiErrorMessage } from "@/api/client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Une page renvoyée par l'API, avec les curseurs (partie après le « ? » de next/prev_page_url) */
export type CursorPage<T> = { items: T[]; nextQuery: string | null; prevQuery: string | null };

/**
 * Une liste paginée par le serveur, page par page (Précédent / Suivant).
 * fetchPage(query, recherche) : query null = première page. La recherche part au serveur
 * 400 ms après la dernière frappe et ramène à la première page.
 */
export function useCursorPages<T>(fetchPage: (query: string | null, recherche: string) => Promise<CursorPage<T>>) {
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [nextQuery, setNextQuery] = useState<string | null>(null);
  const [prevQuery, setPrevQuery] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "paging" | "refreshing" | "idle" | "failed">("loading");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const lastRequest = useRef(0);
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;

  const load = useCallback(
    async (cursor: string | null, nextPage: number, mode: "loading" | "paging" | "refreshing") => {
      const request = ++lastRequest.current;
      setStatus(mode);
      try {
        const r = await fetchRef.current(cursor, search);
        if (request !== lastRequest.current) return;
        setItems(r.items);
        setNextQuery(r.nextQuery);
        setPrevQuery(r.prevQuery);
        setPage(nextPage);
        setStatus("idle");
      } catch (e) {
        if (request !== lastRequest.current) return;
        setError(apiErrorMessage(e));
        setStatus("failed");
      }
    },
    [search],
  );

  // Première page, et à chaque nouvelle recherche
  useEffect(() => {
    load(null, 1, "loading");
    return () => {
      lastRequest.current++; // écran quitté : la réponse en cours est ignorée
    };
  }, [load]);

  useEffect(() => {
    const t = setTimeout(() => setSearch(query), 400);
    return () => clearTimeout(t);
  }, [query]);

  return {
    items,
    page,
    status,
    error,
    query,
    setQuery,
    hasPrevious: !!prevQuery || page > 1,
    hasNext: !!nextQuery,
    next: () => load(nextQuery, page + 1, "paging"),
    previous: () => load(page - 1 <= 1 ? null : prevQuery, Math.max(1, page - 1), "paging"),
    refresh: () => load(null, 1, "refreshing"),
    retry: () => load(null, 1, "loading"),
  };
}
