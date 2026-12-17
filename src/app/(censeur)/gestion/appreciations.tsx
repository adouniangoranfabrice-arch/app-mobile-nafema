import PendingApiScreen from "@/components/gestion/PendingApiScreen";

/** Appréciations-matières du censeur : en attente de la route API, sans données fictives */
export default function Screen() {
  return <PendingApiScreen title="Appréciations-matières" icon="chatbox-ellipses-outline" />;
}
