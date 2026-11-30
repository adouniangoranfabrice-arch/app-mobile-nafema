import { apiErrorMessage } from "@/api/client";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

/** Une liste chargée depuis l'API : chargement, échec, tirer pour actualiser */
export function useApiList<T>(load: () => Promise<T[]>, options: { reloadOnFocus?: boolean } = {}) {
  const reloadOnFocus = !!options.reloadOnFocus;
  const [items, setItems] = useState<T[]>([]);
  const [status, setStatus] = useState<"loading" | "failed" | "idle">("loading");
  const [refreshing, setRefreshing] = useState(false);
  // Raison de l’échec, affichée sous « Impossible de charger la liste »
  const [error, setError] = useState("");
  const lastRequest = useRef(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  // silent : mise à jour discrète au retour sur l’écran (un élément a pu être ajouté)
  const run = useCallback(async (mode: "loading" | "refreshing" | "silent") => {
    const request = ++lastRequest.current;
    if (mode === "loading") setStatus("loading");
    else if (mode === "refreshing") setRefreshing(true);
    try {
      const list = await loadRef.current();
      if (request !== lastRequest.current) return;
      setItems(list);
      setError("");
      setStatus("idle");
    } catch (e) {
      if (__DEV__) console.log("Chargement de liste : échec", e);
      if (request === lastRequest.current) setError(apiErrorMessage(e));
      if (request === lastRequest.current) setStatus((st) => (mode !== "loading" && st === "idle" ? st : "failed"));
    } finally {
      if (request === lastRequest.current) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    run("loading");
    return () => {
      lastRequest.current++; // écran quitté : la réponse en cours est ignorée
    };
  }, [run]);

  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (reloadOnFocus && focusedOnce.current) run("silent");
      focusedOnce.current = true;
    }, [reloadOnFocus, run]),
  );

  return {
    items,
    status,
    refreshing,
    error,
    retry: () => run("loading"),
    refresh: () => run("refreshing"),
  };
}
