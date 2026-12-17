import PendingApiScreen from "@/components/gestion/PendingApiScreen";

/** Candidatures aux examens du censeur : en attente de la route API, sans données fictives */
export default function Screen() {
  return <PendingApiScreen title="Candidatures aux examens" icon="documents-outline" />;
}
