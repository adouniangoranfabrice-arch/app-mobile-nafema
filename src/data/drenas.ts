export type Drena = {
  id?: number; // seulement si l'API le renvoie : nécessaire pour drena_id
  public_key: string;
  slug: string;
  name: string;
};

// Liste vide : à remplir par l’API (aucune donnée d’exemple)
export const INITIAL_DRENAS: Drena[] = [];

/** La DRENA telle qu'elle est renvoyée à l'intérieur d'une IEPP */
export type IeppDren = {
  public_key: string;
  code: string;
  name: string;
};

export type Iepp = {
  public_key: string;
  code: string; // facultatif : peut être vide
  name: string;
  dren: IeppDren; // DRENA de rattachement
};

/** Ce que le formulaire envoie : drena_id contient le public_key de la DRENA */
export type IeppData = {
  drena_id: string;
  code: string;
  nom: string;
};

export const toIeppDren = (d: Drena): IeppDren => ({
  public_key: d.public_key,
  code: d.slug,
  name: d.name,
});

// Liste vide : à remplir par l’API (aucune donnée d’exemple)
export const INITIAL_IEPPS: Iepp[] = [];
