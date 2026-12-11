import PendingApiScreen from "@/components/gestion/PendingApiScreen";

/** Absences de l'éducateur : en attente de la route API, sans données fictives */
export default function Absences() {
  return <PendingApiScreen title="Absences" icon="calendar-outline" />;
}
