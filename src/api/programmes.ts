import { api, okMessage } from "@/api/client";
import { fetchAllPages } from "@/api/pages";

/** Un programme : coefficient et volume horaire d'une matière pour un niveau (et une série) */
export type Programme = {
  public_key: string;
  matiere: string;
  matiere_key: string;
  matiere_code: string;
  niveau: string;
  niveau_key: string;
  serie: string;
  serie_key: string;
  /** « 1.00 » → 1 */
  coefficient: number | null;
  /** Heures par semaine */
  volume_horaire: number | null;
};

type Ref = { public_key?: string; name?: string | null; libelle?: string | null; code?: string | null } | null;

type Raw = {
  public_key?: string;
  coefficient?: string | number | null;
  volume_horaire_hebdo?: string | number | null;
  niveau?: Ref;
  serie?: Ref;
  matiere?: Ref;
};

const nameOf = (r: Ref | undefined) => (r?.name ?? r?.libelle ?? "").trim();
const numOf = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const toProgramme = (r: Raw): Programme => ({
  public_key: r.public_key ?? "",
  matiere: nameOf(r.matiere),
  matiere_key: r.matiere?.public_key ?? "",
  matiere_code: (r.matiere?.code ?? "").trim(),
  niveau: nameOf(r.niveau),
  niveau_key: r.niveau?.public_key ?? "",
  serie: nameOf(r.serie),
  serie_key: r.serie?.public_key ?? "",
  coefficient: numOf(r.coefficient),
  volume_horaire: numOf(r.volume_horaire_hebdo),
});

/** Tous les programmes (GET /programmes, page après page) ; l'admin école ne reçoit que ceux de son établissement */
export async function getProgrammes() {
  const raw = await fetchAllPages<Raw>("/programmes", (p) => p.public_key ?? JSON.stringify(p));
  last = raw.map(toProgramme);
  return last;
}

// Dernière liste lue : la fiche s'ouvre sans tout recharger
let last: Programme[] = [];

/** Un programme : GET /programmes/{programme}, sinon la liste */
export async function getProgramme(publicKey: string): Promise<Programme> {
  try {
    const { data } = await api.get<{ data?: Raw } & Raw>(`/programmes/${encodeURIComponent(publicKey)}`);
    const raw = (data?.data ?? data) as Raw;
    if (raw && (raw.matiere || raw.niveau)) return toProgramme({ ...raw, public_key: raw.public_key ?? publicKey });
  } catch {
    // route de détail absente : on se rabat sur la liste
  }
  const known =
    last.find((p) => p.public_key === publicKey) ?? (await getProgrammes()).find((p) => p.public_key === publicKey);
  if (!known) throw new Error("Programme introuvable");
  return known;
}

/** Corps de POST /programmes (et de la modification) : public_key de la matière, du niveau et de la série */
export type ProgrammeInput = {
  niveau: string;
  serie: string | null;
  matiere: string;
  coefficient: number;
  /** Heures par semaine */
  volume_horaire: number;
};

/** Créer un programme : POST /programmes */
export async function createProgramme(input: ProgrammeInput) {
  const { data } = await api.post<{ success?: boolean; message?: string }>("/programmes", input);
  return okMessage(data, "Programme créé avec succès.");
}

/** Modifier un programme : PUT /programmes/{programme} */
export async function updateProgramme(publicKey: string, input: ProgrammeInput) {
  const { data } = await api.put<{ success?: boolean; message?: string }>(
    `/programmes/${encodeURIComponent(publicKey)}`,
    input,
  );
  return okMessage(data, "Programme modifié avec succès.");
}

/** Supprimer un programme : DELETE /programmes/{programme} */
export async function deleteProgramme(publicKey: string) {
  const { data } = await api.delete<{ success?: boolean; message?: string }>(
    `/programmes/${encodeURIComponent(publicKey)}`,
  );
  return okMessage(data, "Programme supprimé avec succès.");
}
