import { formatDate } from "@/utils/dates";
import { fromISO } from "./helpers";
import { EntityConfig, EntityKey, Field, Option, OrgRecord } from "./types";

const str = (r: OrgRecord, k: string) => String(r[k] ?? "");

/* ================= Établissements (d'après tes captures) ================= */

const etablissements: EntityConfig = {
  key: "etablissements",
  title: "Établissements",
  singular: "établissement",
  feminine: false,
  countLabel: "établissement(s)",
  icon: "business-outline",
  searchPlaceholder: "Rechercher par nom ou code…",
  formSubtitle: "Créez un nouvel établissement scolaire",
  createLabel: "Créer l'établissement",
  filters: [
    { field: "type", allLabel: "Tous les types" },
    { field: "drena_id", allLabel: "Toutes les DRENA" },
  ],
  // Champs de l'API sans place dans le formulaire
  defaults: { logo_path: "", parametres: "", deleted_at: "" },
  fields: [
    {
      key: "code",
      label: "Code (optionnel)",
      type: "code",
      unique: true,
      placeholder: "ex. 000651",
      icon: "barcode-outline",
      section: "Identité",
    },
    {
      key: "type",
      label: "Type",
      type: "select",
      required: true,
      defaultValue: "PUBLIC",
      options: [
        { value: "PUBLIC", label: "Public" },
        { value: "PRIVE", label: "Privé" },
        { value: "SEMI PRIVE", label: "Sémi Privé" },
      ],
      icon: "ribbon-outline",
      section: "Identité",
    },
    {
      key: "nom",
      label: "Nom",
      type: "text",
      required: true,
      placeholder: "ex. Collège Saint-Viateur",
      icon: "business-outline",
      section: "Identité",
    },
    {
      key: "slug",
      label: "Slug",
      type: "slug",
      required: true,
      unique: true,
      slugFrom: "nom",
      placeholder: "ex. college-saint-viateur",
      hint: "Utilisé dans les URLs. Généré automatiquement depuis le nom.",
      icon: "link-outline",
      section: "Identité",
    },
    {
      key: "drena_id",
      label: "DRENA",
      type: "ref",
      ref: "drenas",
      required: true,
      placeholder: "Sélectionner une DRENA",
      icon: "map-outline",
      section: "Rattachement administratif",
    },
    {
      key: "iepp_id",
      label: "IEPP (optionnel)",
      type: "ref",
      ref: "iepps",
      searchable: true,
      placeholder: "Sélectionner une IEPP",
      icon: "git-branch-outline",
      section: "Rattachement administratif",
    },
    {
      key: "adresse",
      label: "Adresse",
      type: "text",
      placeholder: "ex. Rue des Jardins",
      icon: "home-outline",
      section: "Localisation",
    },
    {
      key: "ville",
      label: "Ville",
      type: "text",
      placeholder: "ex. Abidjan",
      icon: "location-outline",
      section: "Localisation",
    },
    {
      key: "commune",
      label: "Commune",
      type: "text",
      placeholder: "ex. Cocody",
      icon: "map-outline",
      section: "Localisation",
    },
    {
      key: "telephone",
      label: "Téléphone",
      type: "phone",
      placeholder: "+225 27 22 00 00 00",
      section: "Contact",
    },
    {
      key: "email",
      label: "Email",
      type: "email",
      placeholder: "contact@ecole.ci",
      section: "Contact",
    },
    {
      key: "numero_autorisation",
      label: "Numéro d'autorisation",
      type: "text",
      placeholder: "ex. 123/MENA/2024",
      icon: "document-text-outline",
      section: "Contact",
    },
    // Le statut apparaît dans ta liste mais pas dans ton formulaire : je l'ai ajouté (coché par défaut)
    {
      key: "actif",
      label: "Actif",
      type: "checkbox",
      defaultValue: true,
      hint: "Décoché : l'établissement est inactif",
      section: "Statut",
    },
  ],
  label: (r) => str(r, "nom"),
  list: {
    title: (r) => str(r, "nom"),
    code: (r) => str(r, "code"),
    subtitle: (r) =>
      [str(r, "ville"), str(r, "telephone")].filter(Boolean).join(" · "),
    badges: (r) => [
      {
        label: r.type === "PRIVE" ? "PRIVE" : "PUBLIC",
        tone: r.type === "PRIVE" ? "purple" : "blue",
      },
      {
        label: r.actif ? "Actif" : "Inactif",
        tone: r.actif ? "dark" : "slate",
      },
    ],
  },
  // `id` reste une chaîne : les autres rubriques s’y rattachent
  seed: [],
};

/* ================= Niveaux ================= */

const niveaux: EntityConfig = {
  key: "niveaux",
  title: "Niveaux",
  singular: "niveau",
  feminine: false,
  countLabel: "niveau(x)",
  icon: "stats-chart-outline",
  searchPlaceholder: "Rechercher par nom ou abréviation…",
  filters: [{ field: "cycle", allLabel: "Tous les cycles" }],
  fields: [
    {
      key: "cycle",
      label: "Cycle",
      type: "ref",
      ref: "cycles",
      required: true,
      noStar: true,
      placeholder: "Sélectionner un cycle",
      icon: "sync-outline",
    },
    {
      key: "abbreviation",
      label: "Abréviation",
      type: "code",
      required: true,
      noStar: true,
      unique: true,
      placeholder: "ex. CP1",
      icon: "barcode-outline",
    },
    {
      key: "name",
      label: "Nom",
      type: "text",
      required: true,
      noStar: true,
      placeholder: "ex. Sixième",
      icon: "text-outline",
    },
    {
      key: "order",
      label: "Ordre",
      type: "number",
      defaultValue: 0,
      icon: "swap-vertical-outline",
    },
  ],
  sortValue: (r) => Number(r.order) || 0,
  label: (r) => str(r, "name"),
  list: {
    title: (r) => str(r, "name"),
    code: (r) => str(r, "abbreviation"),
    subtitle: (r, ctx) =>
      `${ctx.refLabel("cycles", str(r, "cycle"))} · Ordre ${str(r, "order")}`,
  },
  // `cycle` contient l'identifiant du cycle, comme la requête de l'API
  seed: [],
};

/* ================= Cycles  ================= */

const cycles: EntityConfig = {
  key: "cycles",
  title: "Cycles",
  singular: "cycle",
  feminine: false,
  countLabel: "cycle(s)",
  icon: "sync-outline",
  searchPlaceholder: "Rechercher par nom ou abréviation…",
  formSubtitle: "Créez un nouveau cycle scolaire",
  createLabel: "Créer le cycle",
  fields: [
    {
      key: "abbreviation",
      label: "Abréviation",
      type: "text",
      required: true,
      unique: true,
      placeholder: "ex. CP",
      icon: "pricetag-outline",
      section: "Identité",
    },
    {
      key: "name",
      label: "Nom",
      type: "text",
      required: true,
      placeholder: "ex. Cycle Primaire",
      icon: "text-outline",
      section: "Identité",
    },
    {
      key: "order",
      label: "Ordre",
      type: "number",
      required: true,
      defaultValue: 0,
      hint: "L'ordre détermine l'affichage des cycles (du plus petit au plus grand).",
      icon: "swap-vertical-outline",
      section: "Identité",
    },
  ],
  sortValue: (r) => Number(r.order) || 0,
  label: (r) => str(r, "name"),
  list: {
    title: (r) => str(r, "name"),
    code: (r) => str(r, "abbreviation"),
    subtitle: (r) => `Ordre ${str(r, "order")}`,
  },
  // `id` reste à côté de public_key : les autres rubriques s'y rattachent (cy1, cy2…)
  seed: [],
};

/* ================= Séries ================= */

const series: EntityConfig = {
  key: "series",
  title: "Séries",
  singular: "série",
  feminine: true,
  countLabel: "série(s)",
  icon: "git-branch-outline",
  searchPlaceholder: "Rechercher par nom ou code…",
  formSubtitle: "Créez une nouvelle série",
  filters: [{ field: "cycle_id", allLabel: "Tous les cycles" }],
  fields: [
    {
      key: "code",
      label: "Code de la série",
      type: "code",
      required: true,
      noStar: true,
      unique: true,
      placeholder: "Ex: C, D, STI2D…",
      icon: "barcode-outline",
    },
    {
      key: "name",
      label: "Libellé / Nom de la série",
      type: "text",
      required: true,
      noStar: true,
      placeholder: "Ex: Sciences Exactes, Littéraire…",
      icon: "text-outline",
    },
    {
      key: "type",
      label: "Type",
      type: "text",
      placeholder: "Ex: Générale, Technique, Professionnelle…",
      icon: "pricetag-outline",
    },
    {
      key: "cycle_id",
      label: "Cycle associé",
      type: "ref",
      ref: "cycles",
      placeholder: "Sélectionner un cycle",
      icon: "sync-outline",
    },
  ],
  label: (r) => str(r, "name"),
  list: {
    title: (r) => str(r, "name"),
    code: (r) => str(r, "code"),
    subtitle: (r, ctx) =>
      [
        str(r, "type"),
        r.cycle_id ? ctx.refLabel("cycles", str(r, "cycle_id")) : "",
      ]
        .filter(Boolean)
        .join(" · "),
  },
  // `name` suit la réponse de l'API (la requête dit libelle), `cycle_id` garde le lien vers le cycle
  seed: [],
};

/* ================= Établissements & Cycles ================= */

const etablissementsCycles: EntityConfig = {
  key: "etablissementsCycles",
  title: "Établissements & Cycles",
  singular: "association",
  feminine: true,
  countLabel: "association(s)",
  icon: "git-compare-outline",
  searchPlaceholder: "Rechercher par établissement ou cycle…",
  filters: [
    { field: "etablissement_id", allLabel: "Tous les établissements" },
    { field: "cycle_id", allLabel: "Tous les cycles" },
  ],
  uniqueTogether: {
    keys: ["etablissement_id", "cycle_id"],
    message: "Cette association existe déjà",
  },
  fields: [
    {
      key: "etablissement_id",
      label: "Établissement",
      type: "ref",
      ref: "etablissements",
      required: true,
      placeholder: "Sélectionner un établissement",
      icon: "business-outline",
    },
    {
      key: "cycle_id",
      label: "Cycle",
      type: "ref",
      ref: "cycles",
      required: true,
      placeholder: "Sélectionner un cycle",
      icon: "sync-outline",
    },
  ],
  label: (r) => r.id,
  list: {
    title: (r, ctx) =>
      ctx.refLabel("etablissements", str(r, "etablissement_id")),
    subtitle: (r, ctx) => ctx.refLabel("cycles", str(r, "cycle_id")),
  },
  seed: [],
};

/* ================= Salles  ================= */

const salles: EntityConfig = {
  key: "salles",
  title: "Salles",
  singular: "salle",
  feminine: true,
  countLabel: "salle(s)",
  icon: "easel-outline",
  searchPlaceholder: "Rechercher par nom ou code…",
  filters: [{ field: "etablissement_id", allLabel: "Tous les établissements" }],
  uniqueTogether: {
    keys: ["etablissement_id", "name"],
    message: "Cette salle existe déjà dans cet établissement",
  },
  fields: [
    // Absent de la requête de l'API, mais la réponse renvoie l'établissement de la salle
    {
      key: "etablissement_id",
      label: "Établissement",
      type: "ref",
      ref: "etablissements",
      required: true,
      placeholder: "Sélectionner un établissement",
      icon: "business-outline",
    },
    {
      key: "code",
      label: "Code",
      type: "code",
      placeholder: "ex. SALLE-01",
      icon: "barcode-outline",
    },
    {
      key: "name",
      label: "Libellé",
      type: "text",
      required: true,
      placeholder: "ex. Salle 1",
      icon: "text-outline",
    },
    {
      key: "capacite",
      label: "Capacité",
      type: "number",
      placeholder: "ex. 40",
      hint: "Nombre de places",
      icon: "people-outline",
    },
  ],
  label: (r) => str(r, "name"),
  optionLabel: (r, ctx) =>
    `${str(r, "name")} · ${ctx.refLabel("etablissements", str(r, "etablissement_id"))}`,
  list: {
    title: (r) => str(r, "name"),
    code: (r) => str(r, "code"),
    subtitle: (r, ctx) =>
      [
        ctx.refLabel("etablissements", str(r, "etablissement_id")),
        r.capacite !== "" ? `${r.capacite} places` : "",
      ]
        .filter(Boolean)
        .join(" · "),
  },
  seed: [],
};

/* ================= Classes  ================= */

const classes: EntityConfig = {
  key: "classes",
  title: "Classes",
  singular: "classe",
  feminine: true,
  countLabel: "classe(s)",
  icon: "school-outline",
  searchPlaceholder: "Rechercher par nom…",
  formSubtitle: "Créez une nouvelle classe",
  filters: [
    { field: "annee", allLabel: "Toutes les années" },
    { field: "niveau", allLabel: "Tous les niveaux" },
  ],
  uniqueTogether: {
    keys: ["annee", "libelle"],
    message: "Cette classe existe déjà pour cette année scolaire",
  },
  fields: [
    {
      key: "libelle",
      label: "Libellé de la classe",
      type: "text",
      required: true,
      noStar: true,
      placeholder: "Ex: 6ème A, Tle D…",
      icon: "text-outline",
    },
    {
      key: "effectif_max",
      label: "Effectif maximum",
      type: "number",
      placeholder: "Ex: 45",
      icon: "people-outline",
    },
    {
      key: "annee",
      label: "Année scolaire",
      type: "ref",
      ref: "annees",
      required: true,
      noStar: true,
      placeholder: "Sélectionner une année",
      icon: "calendar-outline",
    },
    {
      key: "niveau",
      label: "Niveau",
      type: "ref",
      ref: "niveaux",
      required: true,
      noStar: true,
      placeholder: "Sélectionner un niveau",
      icon: "stats-chart-outline",
    },
    {
      key: "serie",
      label: "Série / Option",
      type: "ref",
      ref: "series",
      placeholder: "Sélectionner une série (Optionnel)",
      icon: "git-branch-outline",
    },
    {
      key: "salle",
      label: "Salle attribuée",
      type: "ref",
      ref: "salles",
      placeholder: "Sélectionner une salle",
      icon: "easel-outline",
    },
    {
      key: "enseignant_principal_id",
      label: "Enseignant principal",
      type: "ref",
      ref: "enseignants",
      searchable: true,
      placeholder: "Rechercher un enseignant…",
      icon: "person-outline",
    },
  ],
  label: (r) => str(r, "libelle"),
  list: {
    title: (r) => str(r, "libelle"),
    subtitle: (r, ctx) =>
      [
        ctx.refLabel("niveaux", str(r, "niveau")),
        r.serie ? ctx.refLabel("series", str(r, "serie")) : "",
        ctx.refLabel("annees", str(r, "annee")),
      ]
        .filter(Boolean)
        .join(" · "),
    badges: (r) =>
      r.effectif_max !== ""
        ? [{ label: `Effectif max. ${r.effectif_max}`, tone: "blue" as const }]
        : [],
  },
  // Les liens contiennent des identifiants ; `libelle` suit la réponse de l'API (la requête dit name)
  seed: [],
};
/* ================= Matières ================= */

const matieres: EntityConfig = {
  key: "matieres",
  title: "Matières",
  singular: "matière",
  feminine: true,
  countLabel: "matière(s)",
  icon: "book-outline",
  searchPlaceholder: "Rechercher par nom…",
  filters: [{ field: "categorie", allLabel: "Toutes les catégories" }],
  // Une même matière peut exister en primaire et en secondaire, mais pas deux fois dans la même catégorie
  uniqueTogether: {
    keys: ["name", "categorie"],
    message: "Cette matière existe déjà dans cette catégorie",
  },
  fields: [
    {
      key: "code",
      label: "Code",
      type: "code",
      required: true,
      unique: true,
      placeholder: "ex. SEC-ANG",
      icon: "barcode-outline",
    },
    {
      key: "name",
      label: "Nom",
      type: "text",
      required: true,
      placeholder: "ex. Anglais",
      icon: "text-outline",
    },
    {
      key: "abreviation",
      label: "Abréviation",
      type: "text",
      placeholder: "ex. Ang",
      icon: "pricetag-outline",
    },
    {
      key: "categorie",
      label: "Catégorie",
      type: "select",
      required: true,
      placeholder: "Sélectionner une catégorie",
      options: [
        { value: "PRIMAIRE", label: "Primaire" },
        { value: "SECONDAIRE", label: "Secondaire" },
      ],
      icon: "layers-outline",
    },
  ],
  label: (r) => str(r, "name"),
  list: {
    title: (r) => str(r, "name"),
    code: (r) => str(r, "code"),
    subtitle: (r) => str(r, "abreviation"),
    badges: (r) =>
      str(r, "categorie")
        ? [{ label: str(r, "categorie"), tone: "slate" as const }]
        : [],
  },
  seed: [],
};

/* ================= Export (dans l'ordre du menu) ================= */

export const ENTITY_KEYS: EntityKey[] = [
  "etablissements",
  "niveaux",
  "cycles",
  "series",
  "etablissementsCycles",
  "salles",
  "classes",
  "matieres",
];

/* ============================== ADMINISTRATION ============================== */

const SEXE_OPTIONS: Option[] = [
  { value: "M", label: "Masculin" },
  { value: "F", label: "Féminin" },
];

const GROUPES_SANGUINS: Option[] = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
].map((g) => ({ value: g, label: g }));

/** Initiales comme sur ta capture : initiale du nom + initiale du dernier prénom (BAKAYOKO Yaya Marc → BM) */
const avatarOf = (r: OrgRecord) =>
  `${str(r, "nom")[0] ?? ""}${(str(r, "prenoms").split(" ").pop() ?? "")[0] ?? ""}`.toUpperCase();

/* ----- Utilisateurs (d'après tes captures) ----- */

const utilisateurs: EntityConfig = {
  key: "utilisateurs",
  title: "Utilisateurs",
  singular: "utilisateur",
  feminine: false,
  countLabel: "utilisateur(s)",
  icon: "people-outline",
  searchPlaceholder: "Rechercher par nom, téléphone ou email…",
  formSubtitle: "Créer un nouvel utilisateur",
  createLabel: "Créer l'utilisateur",
  filters: [
    { field: "sexe", allLabel: "Tous les sexes" },
    { field: "etablissementId", allLabel: "Tous les établissements" },
  ],
  fields: [
    {
      key: "nom",
      label: "Nom",
      type: "text",
      required: true,
      icon: "person-outline",
    },
    {
      key: "prenoms",
      label: "Prénoms",
      type: "text",
      required: true,
      icon: "person-outline",
    },
    {
      key: "sexe",
      label: "Sexe",
      type: "select",
      options: SEXE_OPTIONS,
      placeholder: "—",
      icon: "male-female-outline",
    },
    {
      key: "civilite",
      label: "Civilité",
      type: "select",
      options: [
        { value: "M.", label: "M." },
        { value: "Mme", label: "Mme" },
        { value: "Mlle", label: "Mlle" },
      ],
      placeholder: "—",
      icon: "ribbon-outline",
    },
    { key: "telephone", label: "Téléphone", type: "phone" },
    { key: "email", label: "Email", type: "email" },
    {
      key: "dateNaissance",
      label: "Date de naissance",
      type: "date",
      past: true,
    },
    {
      key: "lieuNaissance",
      label: "Lieu de naissance",
      type: "text",
      icon: "location-outline",
    },
    {
      key: "residence",
      label: "Résidence",
      type: "text",
      icon: "home-outline",
    },
    {
      key: "groupeSanguin",
      label: "Groupe sanguin",
      type: "select",
      options: GROUPES_SANGUINS,
      placeholder: "—",
      icon: "water-outline",
    },
    // L'établissement apparaît dans ta liste mais pas dans ton formulaire : je l'ai ajouté (facultatif)
    {
      key: "etablissementId",
      label: "Établissement",
      type: "ref",
      ref: "etablissements",
      placeholder: "—",
      icon: "business-outline",
    },
    {
      key: "motDePasse",
      label: "Mot de passe",
      type: "password",
      requiredOnCreate: true,
      transient: true,
      editHint: "Laisser vide pour conserver le mot de passe actuel.",
    },
    {
      key: "confirmation",
      label: "Confirmation",
      type: "password",
      requiredOnCreate: true,
      matches: "motDePasse",
      transient: true,
    },
  ],
  label: (r) => `${str(r, "nom")} ${str(r, "prenoms")}`,
  searchText: (r) => str(r, "email"),
  list: {
    title: (r) => `${str(r, "nom").toUpperCase()} ${str(r, "prenoms")}`,
    avatar: avatarOf,
    subtitle: (r, ctx) =>
      [
        str(r, "telephone"),
        r.etablissementId
          ? ctx.refLabel("etablissements", str(r, "etablissementId"))
          : "",
      ]
        .filter(Boolean)
        .join(" · "),
    details: (r) =>
      [
        r.dateNaissance
          ? `Né(e) le ${formatDate(fromISO(str(r, "dateNaissance")))}`
          : "",
        r.lieuNaissance ? `à ${str(r, "lieuNaissance")}` : "",
        str(r, "sexe"),
      ]
        .filter(Boolean)
        .join(" · "),
  },
  seed: [],
};

/* ----- Personnels (proposé : pas de capture) ----- */

const personnels: EntityConfig = {
  key: "personnels",
  title: "Personnels",
  singular: "personnel",
  feminine: false,
  countLabel: "personnel(s)",
  icon: "briefcase-outline",
  searchPlaceholder: "Rechercher par nom, téléphone ou email…",
  formSubtitle: "Créer un nouveau membre du personnel",
  filters: [
    { field: "fonction", allLabel: "Toutes les fonctions" },
    { field: "etablissementId", allLabel: "Tous les établissements" },
  ],
  fields: [
    {
      key: "nom",
      label: "Nom",
      type: "text",
      required: true,
      icon: "person-outline",
      section: "Identité",
    },
    {
      key: "prenoms",
      label: "Prénoms",
      type: "text",
      required: true,
      icon: "person-outline",
      section: "Identité",
    },
    {
      key: "sexe",
      label: "Sexe",
      type: "select",
      options: SEXE_OPTIONS,
      placeholder: "—",
      icon: "male-female-outline",
      section: "Identité",
    },
    {
      key: "fonction",
      label: "Fonction",
      type: "select",
      required: true,
      placeholder: "Sélectionner une fonction",
      options: [
        "Directeur",
        "Censeur",
        "Économe",
        "Éducateur",
        "Surveillant général",
        "Secrétaire",
        "Agent d'entretien",
      ].map((f) => ({ value: f, label: f })),
      icon: "ribbon-outline",
      section: "Poste",
    },
    {
      key: "etablissementId",
      label: "Établissement",
      type: "ref",
      ref: "etablissements",
      placeholder: "Sélectionner un établissement",
      icon: "business-outline",
      section: "Poste",
    },
    {
      key: "dateEmbauche",
      label: "Date d'embauche",
      type: "date",
      past: true,
      section: "Poste",
    },
    { key: "telephone", label: "Téléphone", type: "phone", section: "Contact" },
    { key: "email", label: "Email", type: "email", section: "Contact" },
    {
      key: "active",
      label: "Actif",
      type: "checkbox",
      defaultValue: true,
      hint: "Décoché : le membre du personnel est inactif",
      section: "Statut",
    },
  ],
  label: (r) => `${str(r, "nom")} ${str(r, "prenoms")}`,
  searchText: (r) => str(r, "email"),
  list: {
    title: (r) => `${str(r, "nom").toUpperCase()} ${str(r, "prenoms")}`,
    avatar: avatarOf,
    subtitle: (r, ctx) =>
      [
        str(r, "fonction"),
        r.etablissementId
          ? ctx.refLabel("etablissements", str(r, "etablissementId"))
          : "",
      ]
        .filter(Boolean)
        .join(" · "),
    details: (r) => str(r, "telephone"),
    badges: (r) => [
      {
        label: r.active ? "Actif" : "Inactif",
        tone: r.active ? "dark" : "slate",
      },
    ],
  },
  seed: [],
};

/* ----- Permissions et rôles (d'après tes captures) ----- */

const GUARD_OPTIONS: Option[] = [
  { value: "web", label: "web" },
  { value: "sanctum", label: "sanctum" },
];
const permCount = (r: OrgRecord) =>
  String(r.permissionIds ?? "")
    .split(",")
    .filter(Boolean).length;

const permissions: EntityConfig = {
  key: "permissions",
  title: "Permissions",
  singular: "permission",
  feminine: true,
  countLabel: "permission(s)",
  icon: "key-outline",
  searchPlaceholder: "Rechercher une permission…",
  formSubtitle: "",
  createLabel: "Enregistrer",
  deleteNote: "Elle sera aussi retirée des rôles qui l'utilisent.",
  segment: {
    field: "guard",
    label: "Guard",
    options: GUARD_OPTIONS,
    defaultValue: "web",
  },
  uniqueTogether: {
    keys: ["guard", "name"],
    message: "Cette permission existe déjà pour ce guard",
  },
  fields: [
    {
      key: "name",
      label: "Nom",
      type: "text",
      required: true,
      noStar: true,
      placeholder: "ex. create-classe",
      icon: "key-outline",
    },
    {
      key: "guard",
      label: "Guard",
      type: "select",
      required: true,
      noStar: true,
      options: GUARD_OPTIONS,
      defaultValue: "sanctum",
      icon: "shield-outline",
    },
  ],
  label: (r) => str(r, "name"),
  list: {
    title: (r) => str(r, "name"),
    badges: (r) => [{ label: str(r, "guard"), tone: "slate" as const }],
  },
  seed: [],
};

const roles: EntityConfig = {
  key: "roles",
  title: "Rôles",
  singular: "rôle",
  feminine: false,
  countLabel: "rôle(s)",
  icon: "shield-checkmark-outline",
  searchPlaceholder: "Rechercher un rôle…",
  formSubtitle: "",
  createLabel: "Enregistrer",
  segment: {
    field: "guard",
    label: "Guard",
    options: GUARD_OPTIONS,
    defaultValue: "web",
  },
  defaults: { permissionIds: "" }, // les permissions se gèrent dans l'écran d'attribution
  uniqueTogether: {
    keys: ["guard", "name"],
    message: "Ce rôle existe déjà pour ce guard",
  },
  fields: [
    {
      key: "name",
      label: "Nom",
      type: "text",
      required: true,
      noStar: true,
      placeholder: "ex. enseignant",
      icon: "shield-outline",
    },
    {
      key: "guard",
      label: "Guard",
      type: "select",
      required: true,
      noStar: true,
      options: GUARD_OPTIONS,
      defaultValue: "sanctum",
      icon: "shield-outline",
    },
  ],
  label: (r) => str(r, "name"),
  list: {
    title: (r) => str(r, "name"),
    subtitle: (r) => `${permCount(r)} permission(s)`,
    badges: (r) => [{ label: str(r, "guard"), tone: "slate" as const }],
  },
  seed: [],
};

/* Toutes les rubriques, y compris celles de l'administration */
export const ALL_KEYS: EntityKey[] = [
  ...ENTITY_KEYS,
  "utilisateurs",
  "personnels",
  "permissions",
  "roles",
];

export const ENTITIES: Record<EntityKey, EntityConfig> = {
  etablissements,
  niveaux,
  cycles,
  series,
  etablissementsCycles,
  salles,
  classes,
  matieres,
  utilisateurs,
  personnels,
  permissions,
  roles,
};

export type { Field };
