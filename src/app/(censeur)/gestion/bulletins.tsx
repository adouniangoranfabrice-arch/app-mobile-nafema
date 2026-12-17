import PendingApiScreen from "@/components/gestion/PendingApiScreen";

/** Bulletins du censeur : en attente de la route API, sans données fictives */
export default function Screen() {
  return <PendingApiScreen title="Bulletins" icon="document-text-outline" />;
}
