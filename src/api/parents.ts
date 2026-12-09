import { api, okMessage } from "@/api/client";
import { fetchAllPages } from "@/api/pages";
import { ofSchool, SchoolRef } from "@/utils/school";

/*
 * Lecture tolérante : le format exact de /parents n'est pas fixé.
 * Chaque valeur est cherchée par le nom de son champ (motif), à plat ou dans un objet imbriqué
 * (ex. { tuteur: { email } } ou { etablissement: { name } }).
 */

type Raw = Record<string, unknown>;

/** Toutes les valeurs texte de l'objet, avec leur chemin : « tuteur.email » → « a@b.ci » */
function flatten(value: unknown, prefix = "", depth = 0, out: [string, string][] = []) {
  if (!value || typeof value !== "object" || depth > 3) return out;
  for (const [k, v] of Object.entries(value as Raw)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v === null || v === undefined) continue;
    if (typeof v === "string" || typeof v === "number") {
      const text = String(v).trim();
      if (text) out.push([path.toLowerCase(), text]);
    } else if (typeof v === "object" && !Array.isArray(v)) flatten(v, path, depth + 1, out);
  }
  return out;
}

/** La première valeur dont le chemin correspond au motif (et pas à `not`) */
const pick = (fields: [string, string][], re: RegExp, not?: RegExp) =>
  fields.find(([k]) => re.test(k) && !(not && not.test(k)))?.[1] ?? "";

const yes = (v: unknown) => v === true || v === 1 || v === "1" || v === "true" || v === "oui";
const join = (...parts: string[]) => parts.filter(Boolean).join(" ");

// Ce qui n'est pas un libellé : clés, identifiants, dates
const NOT_TEXT = /(public_key|pubkey|(^|[._])id$|_id$|uuid|cree|modifi|created|updated|date)/;
const ELEVE = /eleve|enfant|student/;

/** Nom et prénoms du parent (tuteur_nom, nom, name, parent.nom…) */
function parentNames(f: [string, string][]) {
  const nom = pick(f, /(tuteur|parent)?[._]?(nom|name|lastname)$/, new RegExp(`${ELEVE.source}|etab|ecole|prenom|first|full|profession|${NOT_TEXT.source}`));
  const prenoms = pick(f, /(prenom|firstname)/, ELEVE);
  const full = pick(f, /(full_?name|nom_complet)/, ELEVE);
  return join(nom, prenoms) || full;
}

/* ---------- Parents : GET /parents ---------- */

export type Parent = {
  public_key: string;
  name: string; // « YAPO Jules »
  profession: string;
  email: string;
  phone: string;
  phone2: string;
  etab_name: string;
  etab_key: string;
  /** Ses enfants, si la liste les donne (« YAPO ASTE FRANCK ») */
  eleves: string[];
};

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());

/**
 * Format de GET /parents : public_key, profession, phone2, user_nom, user_prenoms, user_email,
 * etablissement_nom (+ clés). Les autres noms possibles sont cherchés ensuite, par motif.
 */
function toParent(raw: Raw): Parent {
  const f = flatten(raw);
  const phones = f.filter(([k]) => /(phone|tel|contact|mobile|portable|cel)/.test(k) && !ELEVE.test(k) && !/urgent/.test(k));
  const isSecond = (k: string) => /(2|second|secondaire|two|autre|fixe|bureau)/.test(k);
  return {
    // Ligne venant de /parents-eleve : le parent est identifié par tuteur_public_key
    public_key: str(raw.tuteur_public_key ?? raw.public_key ?? raw.pubkey ?? raw.id),
    name: join(str(raw.user_nom), str(raw.user_prenoms)) || parentNames(f),
    profession: str(raw.profession) || pick(f, /(profession|metier|job|emploi|fonction)/, ELEVE),
    email: str(raw.user_email) || pick(f, /mail/, ELEVE),
    phone: str(raw.user_phone ?? raw.phone) || (phones.find(([k]) => !isSecond(k))?.[1] ?? ""),
    phone2: str(raw.phone2) || (phones.find(([k]) => isSecond(k))?.[1] ?? ""),
    etab_name:
      str(raw.etablissement_nom) ||
      pick(f, /(etab|etablissement|ecole|school)/, new RegExp(`${NOT_TEXT.source}|abbr|abrev|sigle|slug|type|catego`)),
    etab_key: str(raw.etablissement_public_key ?? raw.etab_public_key),
    eleves: [join(pick(f, /eleve[._]?nom$/), pick(f, /eleve[._]?prenom/))].filter(Boolean),
  };
}

/**
 * Tous les parents, page après page : la recherche se fait dans l'application.
 * Leurs enfants viennent de GET /parents-eleves (facultatif : sans réponse, la liste s'affiche sans eux).
 */
export async function getParents(school?: SchoolRef | null) {
  const [raw, links] = await Promise.all([
    fetchAllPages<Raw>("/parents", (p) => String(p.public_key ?? p.id ?? JSON.stringify(p))),
    getParentsEleves().catch(() => [] as ParentEleve[]),
  ]);
  if (__DEV__ && raw[0]) console.log("Parent reçu (exemple) :", JSON.stringify(raw[0])); // pour caler les champs

  // Les enfants de chaque parent (clé du parent, sinon son nom)
  const children = new Map<string, string[]>();
  for (const l of links) {
    for (const id of [l.parent_key, l.parent_name]) {
      if (!id || !l.eleve_name) continue;
      const list = children.get(id) ?? [];
      if (!list.includes(l.eleve_name)) list.push(l.eleve_name);
      children.set(id, list);
    }
  }

  // Un même parent n'apparaît qu'une fois
  const byParent = new Map<string, Parent>();
  for (const parsed of raw.map(toParent)) {
    const p = {
      ...parsed,
      eleves: [...parsed.eleves, ...(children.get(parsed.public_key) ?? children.get(parsed.name) ?? [])].filter(
        (e, i, all) => all.indexOf(e) === i,
      ),
    };
    const id = p.public_key || p.name;
    const known = byParent.get(id);
    if (!known) {
      byParent.set(id, p);
      continue;
    }
    for (const e of p.eleves) if (!known.eleves.includes(e)) known.eleves.push(e);
    known.email ||= p.email;
    known.phone ||= p.phone;
    known.phone2 ||= p.phone2;
    known.etab_name ||= p.etab_name;
    known.profession ||= p.profession;
  }
  // Admin école : seulement les parents de son établissement
  return ofSchool([...byParent.values()], school);
}

/* ---------- Parents - Élèves : GET /parents-eleves ---------- */

export type ParentEleve = {
  public_key: string;
  /** public_key du parent (tuteur_public_key), pour retrouver ses enfants */
  parent_key: string;
  /** public_key de l'élève (eleve_public_key) */
  eleve_key: string;
  parent_name: string;
  eleve_name: string;
  matricule: string;
  /** PERE | MERE | TUTEUR | AUTRE */
  lien: string;
  profession: string;
  payeur: boolean;
  contact_urgent: boolean;
};

/**
 * Format de GET /parents-eleves : public_key, type_parent, payeur, contact_urgent,
 * eleve_public_key, eleve_nom, eleve_prenoms, tuteur_public_key, tuteur_profession, tuteur_nom, tuteur_prenoms.
 * Les autres noms possibles sont cherchés ensuite, par motif.
 */
function toParentEleve(raw: Raw): ParentEleve {
  const f = flatten(raw);
  return {
    public_key: str(raw.public_key ?? raw.pubkey ?? raw.id),
    parent_key: str(raw.tuteur_public_key),
    eleve_key: str(raw.eleve_public_key),
    parent_name: join(str(raw.tuteur_nom), str(raw.tuteur_prenoms)) || parentNames(f),
    eleve_name:
      join(str(raw.eleve_nom), str(raw.eleve_prenoms)) ||
      join(pick(f, /eleve[._]?(nom|name)$/), pick(f, /eleve[._]?(prenom|firstname)/)) ||
      pick(f, /eleve[._]?(full_?name|nom_complet)/),
    matricule: str(raw.eleve_matricule) || pick(f, /matricul/),
    lien: (str(raw.type_parent) || pick(f, /(lien|relation|parente)/)).toUpperCase(),
    profession: str(raw.tuteur_profession) || pick(f, /(profession|metier|job)/, ELEVE),
    payeur: yes(raw.payeur ?? raw.resp_financier ?? raw.responsable_financier),
    contact_urgent: yes(raw.contact_urgent ?? raw.contact_urgence ?? raw.urgence),
  };
}

/**
 * Les associations parent - élève. Avec une école (admin école) : seulement celles des parents
 * de cet établissement (la ligne ne donne pas l'établissement : on passe par GET /parents).
 */
export async function getParentsEleves(school?: SchoolRef | null): Promise<ParentEleve[]> {
  if (school) {
    const [links, parents] = await Promise.all([getParentsEleves(), getParents(school).catch(() => null)]);
    if (!parents || parents.length === 0) return links; // sans liste de parents, le serveur a déjà filtré
    const keys = new Set(parents.map((p) => p.public_key));
    const mine = links.filter((l) => keys.has(l.parent_key));
    return mine.length > 0 ? mine : links;
  }
  const raw = await fetchAllPages<Raw>("/parents-eleves", (p) => String(p.public_key ?? p.id ?? JSON.stringify(p)));
  if (__DEV__ && raw[0]) console.log("Parent - élève reçu (exemple) :", JSON.stringify(raw[0]));
  lastLinks = raw.map(toParentEleve);
  return lastLinks;
}

/** La dernière liste lue, pour ouvrir une fiche sans route de détail */
let lastLinks: ParentEleve[] = [];

/** Une association : GET /parents-eleves/{pk}, sinon reprise de la liste */
export async function getParentEleve(publicKey: string): Promise<ParentEleve> {
  try {
    const { data } = await api.get<{ data?: Raw } & Raw>(`/parents-eleves/${encodeURIComponent(publicKey)}`);
    const raw = (data?.data ?? data) as Raw;
    if (raw && (raw.tuteur_public_key || raw.eleve_public_key || raw.type_parent)) {
      return toParentEleve({ ...raw, public_key: raw.public_key ?? publicKey });
    }
  } catch {
    // route de détail absente : on se rabat sur la liste
  }
  const known =
    lastLinks.find((l) => l.public_key === publicKey) ??
    (await getParentsEleves()).find((l) => l.public_key === publicKey);
  if (!known) throw new Error("Association introuvable");
  return known;
}

/** Supprimer une association : DELETE /parents-eleves/{pk} */
export async function deleteParentEleve(publicKey: string) {
  const { data } = await api.delete<{ success?: boolean; message?: string }>(
    `/parents-eleves/${encodeURIComponent(publicKey)}`,
  );
  return okMessage(data, "Association supprimée avec succès.");
}

/** « PERE » → « Père » */
export const lienLabel = (lien: string) =>
  ({ PERE: "Père", MERE: "Mère", TUTEUR: "Tuteur", TUTRICE: "Tutrice", AUTRE: "Autre" })[lien.toUpperCase()] ??
  (lien ? lien.charAt(0) + lien.slice(1).toLowerCase() : "Lien non précisé");
