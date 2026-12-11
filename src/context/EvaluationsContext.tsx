import { apiErrorMessage } from "@/api/client";
import { getEvaluations } from "@/api/evaluations";
import { Evaluation } from "@/data/evaluations";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Status = "loading" | "refreshing" | "idle" | "failed";

type EvaluationsContextValue = {
  /** Les évaluations de GET /evaluations */
  evaluations: Evaluation[];
  status: Status;
  error: string;
  /** Recharge depuis l'API (tirer pour actualiser, réessayer) */
  refresh: () => void;
  addEvaluation: (data: Omit<Evaluation, "id">) => void;
};

const EvaluationsContext = createContext<EvaluationsContextValue | null>(null);

export function EvaluationsProvider({ children }: { children: ReactNode }) {
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const lastRequest = useRef(0);

  const load = useCallback(async (next: "loading" | "refreshing") => {
    const request = ++lastRequest.current;
    setStatus(next);
    try {
      const list = await getEvaluations();
      if (request !== lastRequest.current) return; // une requête plus récente a pris le relais
      setEvaluations(list);
      setStatus("idle");
    } catch (e) {
      if (request !== lastRequest.current) return;
      setError(apiErrorMessage(e));
      setStatus("failed");
    }
  }, []);

  useEffect(() => {
    load("loading");
  }, [load]);

  const refresh = useCallback(() => {
    load("refreshing");
  }, [load]);

  // Création encore locale (route POST à venir) : visible jusqu'au prochain rechargement
  const addEvaluation = useCallback((data: Omit<Evaluation, "id">) => {
    setEvaluations((prev) => [{ ...data, id: `ev${Date.now()}` }, ...prev]);
  }, []);

  const value = useMemo(
    () => ({ evaluations, status, error, refresh, addEvaluation }),
    [evaluations, status, error, refresh, addEvaluation],
  );

  return (
    <EvaluationsContext.Provider value={value}>
      {children}
    </EvaluationsContext.Provider>
  );
}

export function useEvaluations() {
  const ctx = useContext(EvaluationsContext);
  if (!ctx)
    throw new Error(
      "useEvaluations doit être utilisé dans un EvaluationsProvider",
    );
  return ctx;
}
