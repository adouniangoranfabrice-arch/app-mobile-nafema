import PendingApiScreen from "@/components/gestion/PendingApiScreen";

/** Absences de la nounou : en attente de la route API, sans données fictives */
export default function Absences() {
  return <PendingApiScreen title="Absences" icon="calendar-outline" />;
}
