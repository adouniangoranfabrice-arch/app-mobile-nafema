import PendingApiScreen from "@/components/gestion/PendingApiScreen";

/** Absences du censeur : en attente de la route API, sans données fictives */
export default function Screen() {
  return <PendingApiScreen title="Absences" icon="calendar-outline" />;
}
