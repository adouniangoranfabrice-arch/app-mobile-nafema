import { api, okMessage } from "@/api/client";
import { fetchAllPages } from "@/api/pages";
import { findPassword, hidePasswords } from "@/utils/passwords";
import { Platform } from "react-native";

/** Photo choisie sur le téléphone (facultative) */
export type PhotoFile = { uri: string; name: string; type: string };

/** Corps attendu par POST /personnels (multipart/form-data) */
export type PersonnelInput = {
  name: string;
  firstname: string;
  adresse_email: string;
  phone: string;
  birth_day: string; // AAAA-MM-JJ
  birth_of: string;
  residence: string;
  /** Absent du formulaire du site ; facultatif */
  city?: string;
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

export type CreatedPersonnel = {
  message: string;
  /** Mot de passe du compte, généré et renvoyé par le serveur ("" s’il ne le renvoie pas) */
  password: string;
};

/** Crée un membre du personnel (admin école : rattaché à son établissement par le serveur) */
export async function createPersonnel(
  input: PersonnelInput,
  photo: PhotoFile | null,
): Promise<CreatedPersonnel> {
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
      console.log("Personnel : réponse", JSON.stringify(hidePasswords(data), null, 2)); // jamais le mot de passe en clair
    return { message: okMessage(data, "Personnel créé avec succès."), password: findPassword(data) };
  } catch (error) {
    if (__DEV__) {
      const e = error as { response?: { status?: number; data?: unknown } };
      console.log(
        "Personnel : échec",
        JSON.stringify(
          { statut: e.response?.status, reponse: hidePasswords(e.response?.data) },
          null,
          2,
        ),
      );
    }
    throw error;
  }
}

/* ---------- Liste : GET /personnels ---------- */

export type Personnel = {
  public_key: string;
  user_key: string;
  name: string; // « ADOU Jules »
  sexe: string;
  birth_day: string;
  birth_of: string;
  nationality: string;
  phone: string;
  photo: string;
  profession: string;
  matricule: string;
  statut: string;
  grade: string;
  speciality: string;
  recrute_le: string;
  cree_le: string;
  active: boolean;
  etab_name: string;
  etab_key: string;
  /** Rôles du compte (« enseignant »…), vides si la liste ne les donne pas */
  roles: string[];
};

type RawPersonnel = Record<string, unknown>;

const txt = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());

function toPersonnel(p: RawPersonnel): Personnel {
  const etab = p.etablissement && typeof p.etablissement === "object" ? (p.etablissement as Record<string, unknown>) : null;
  return {
    public_key: txt(p.public_key),
    user_key: txt(p.user_public_key),
    name: txt(p.full_name) || [txt(p.name), txt(p.firstname)].filter(Boolean).join(" "),
    sexe: txt(p.sexe).toUpperCase().slice(0, 1),
    birth_day: txt(p.birth_day),
    birth_of: txt(p.birth_of),
    nationality: txt(p.nationality),
    phone: txt(p.phone),
    photo: txt(p.photo),
    profession: txt(p.profession),
    matricule: txt(p.numero_matricule ?? p.matricule),
    statut: txt(p.statut),
    grade: txt(p.pers_grade ?? p.grade),
    speciality: txt(p.speciality),
    recrute_le: txt(p.recrute_le),
    cree_le: txt(p.cree_le),
    active: [true, 1, "1", "true"].includes(p.active as never),
    etab_name: txt(p.etablissement_nom ?? p.etab_name) || txt(etab?.name),
    etab_key: txt(p.etablissement_public_key) || txt(etab?.public_key),
    roles: rolesOf(p),
  };
}

/** Rôles lus à plat ou dans « user » : chaînes ou objets { name } */
function rolesOf(p: RawPersonnel): string[] {
  const user = p.user && typeof p.user === "object" ? (p.user as Record<string, unknown>) : null;
  const raw = p.roles ?? user?.roles ?? p.role ?? user?.role;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return list
    .map((r) => (r && typeof r === "object" ? txt((r as Record<string, unknown>).name) : txt(r)))
    .filter(Boolean);
}

/** Personnel au rôle enseignant ; si la liste ne donne pas les rôles, sa profession « Enseignant » */
export const isEnseignant = (p: Personnel) =>
  p.roles.length > 0
    ? p.roles.some((r) => r.toLowerCase() === "enseignant")
    : p.profession.toLowerCase().startsWith("enseignant");

/** Tous les personnels, page après page : la recherche se fait dans l'application */
export async function getPersonnels() {
  const raw = await fetchAllPages<RawPersonnel>("/personnels", (p) => txt(p.public_key) || JSON.stringify(p));
  if (__DEV__ && raw[0]) console.log("Personnel reçu (exemple) :", JSON.stringify(raw[0])); // pour caler les champs
  return raw.map(toPersonnel);
}

/* ---------- Détail : GET /personnels/{personnel} ---------- */

export type PersonnelDetail = Personnel & {
  /** Nom et prénoms séparés (formulaire de modification) */
  nom: string;
  prenoms: string;
  email: string;
  civility: string;
  sang: string;
  residence: string;
  city: string;
  device: string;
  modifie_le: string;
  /** Compte de connexion actif (user_active) ; null si la réponse ne le dit pas */
  user_active: boolean | null;
  /** Dernière connexion ("" : jamais connecté) */
  connected_at: string;
};

/** Un personnel : champs de la liste + ceux du formulaire (lus à plat ou dans un objet « user ») */
export async function getPersonnel(publicKey: string): Promise<PersonnelDetail> {
  const { data } = await api.get<{ data?: RawPersonnel } & RawPersonnel>(
    `/personnels/${encodeURIComponent(publicKey)}`,
  );
  const body = (data?.data ?? data) as RawPersonnel;
  if (__DEV__) console.log("Personnel reçu (détail) :", JSON.stringify(body)); // pour caler les champs
  // Le compte utilisateur peut être imbriqué : ses champs complètent ceux du personnel
  const user = body.user && typeof body.user === "object" ? (body.user as RawPersonnel) : {};
  const raw: RawPersonnel = { ...user, ...body, public_key: body.public_key ?? publicKey };
  const pick = (...keys: string[]) => keys.map((k) => txt(raw[k])).find(Boolean) ?? "";
  return {
    ...toPersonnel(raw),
    nom: pick("name", "nom"),
    prenoms: pick("firstname", "prenoms"),
    email: pick("adresse_email", "email", "user_email"),
    civility: pick("civility", "civilite"),
    sang: pick("sang", "groupe_sang"),
    residence: pick("residence"),
    city: pick("city", "ville"),
    device: pick("device"),
    modifie_le: pick("modifie_le", "updated_at"),
    user_active:
      raw.user_active === undefined || raw.user_active === null
        ? null
        : [true, 1, "1", "true"].includes(raw.user_active as never),
    connected_at: pick("connected_at", "last_login"),
  };
}

/** Supprimer un membre du personnel : DELETE /personnels/{personnel} */
export async function deletePersonnel(publicKey: string) {
  const { data } = await api.delete<{ success?: boolean; message?: string }>(
    `/personnels/${encodeURIComponent(publicKey)}`,
  );
  return okMessage(data, "Personnel supprimé avec succès.");
}

/**
 * Modifier un membre du personnel : PUT /personnels/{personnel} (mêmes champs que la création, supposés).
 * Multipart pour la photo : envoyé en POST avec _method=PUT (PHP ne lit pas un multipart en PUT).
 */
export async function updatePersonnel(publicKey: string, input: PersonnelInput, photo: PhotoFile | null) {
  const form = await toFormData(input, photo);
  form.append("_method", "PUT");
  const { data } = await api.post<{ success?: boolean; message?: string }>(
    `/personnels/${encodeURIComponent(publicKey)}`,
    form,
    { headers: { "Content-Type": "multipart/form-data" }, timeout: photo ? 60000 : undefined },
  );
  return okMessage(data, "Personnel modifié avec succès.");
}
