import { api, okMessage } from "@/api/client";
import { Platform } from "react-native";

/** Photo choisie sur le téléphone (facultative) */
export type PhotoFile = { uri: string; name: string; type: string };

/** Corps attendu par POST /personnels (multipart/form-data) */
export type PersonnelInput = {
  name: string;
  firstname: string;
  adresse_email: string;
  device: string;
  phone: string;
  birth_day: string; // AAAA-MM-JJ
  birth_of: string;
  residence: string;
  city: string;
  sexe: string; // M | F
  civility: string; // M | Mme | Mlle | Dr | Pr
  sang: string;
  nationality: string;
  profession: string;
  numero_matricule: string;
  statut: string;
  pers_grade: string;
  speciality: string;
  recrute_le: string; // AAAA-MM-JJ
  actif: boolean;
};

/** Professions proposées (valeur envoyée telle quelle) */
export const PROFESSIONS = [
  "Censeur",
  "Économe",
  "Éducateur",
  "Enseignant",
  "Nounou",
  "Parent",
  "Secrétaire",
  "Surveillant général",
].map((p) => ({ value: p, label: p }));

/** Corps multipart : booléens en 1/0, champs vides omis, photo en fichier */
async function toFormData(input: PersonnelInput, photo: PhotoFile | null) {
  const form = new FormData();
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "boolean") form.append(key, value ? "1" : "0");
    else if (String(value).trim() !== "")
      form.append(key, String(value).trim());
  }
  if (photo) {
    if (Platform.OS === "web") {
      // Sur le web, l'image choisie est une URL locale : on envoie son contenu
      const blob = await (await fetch(photo.uri)).blob();
      form.append("photo", blob, photo.name);
    } else {
      // Sur Android / iOS, React Native lit le fichier à partir de son uri
      form.append("photo", photo as unknown as Blob);
    }
  }
  return form;
}

/** Crée un membre du personnel (admin école : rattaché à son établissement par le serveur) */
export async function createPersonnel(
  input: PersonnelInput,
  photo: PhotoFile | null,
) {
  if (__DEV__)
    console.log(
      "Personnel : envoi",
      JSON.stringify({ ...input, photo: photo ? photo.name : null }, null, 2),
    );
  try {
    const { data } = await api.post<{ success?: boolean; message?: string }>(
      "/personnels",
      await toFormData(input, photo),
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: photo ? 60000 : undefined,
      },
    );
    if (__DEV__)
      console.log("Personnel : réponse", JSON.stringify(data, null, 2));
    return okMessage(data, "Personnel créé avec succès.");
  } catch (error) {
    if (__DEV__) {
      const e = error as { response?: { status?: number; data?: unknown } };
      console.log(
        "Personnel : échec",
        JSON.stringify(
          { statut: e.response?.status, reponse: e.response?.data },
          null,
          2,
        ),
      );
    }
    throw error;
  }
}
