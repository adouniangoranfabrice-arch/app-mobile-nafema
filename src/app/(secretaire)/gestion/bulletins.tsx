import PendingApiScreen from "@/components/gestion/PendingApiScreen";

/** Bulletins du secrétaire : en attente du format de GET /bulletins, sans données fictives */
export default function Bulletins() {
  return <PendingApiScreen title="Bulletins" icon="document-text-outline" />;
}
