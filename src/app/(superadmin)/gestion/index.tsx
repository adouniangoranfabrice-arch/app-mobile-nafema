import { getMe } from "@/api/auth";
import FixedHeader from "@/components/ui/FixedHeader";
import { Stagger } from "@/components/ui/MotionView";
import { useCompetences } from "@/context/CompetencesContext";
import { useEvaluations } from "@/context/EvaluationsContext";
import { usePedagogie } from "@/context/PedagogieContext";
import { useStudents } from "@/context/StudentsContext";
import { ABSENCES } from "@/data/absences";
import { CREANCES, enRetard, PAIEMENTS, reste } from "@/data/finances";
import { NOTES } from "@/data/notes";
import { BULLETINS } from "@/data/pedagogie";
import { useGestion } from "@/hooks/use-gestion";
import { useLogout } from "@/hooks/use-logout";
import { useOrganisation } from "@/organisation/OrganisationContext";
import { ENTITIES, ENTITY_KEYS } from "@/organisation/entities";
import type { EntityKey } from "@/organisation/types";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useEffect, useState } from "react";
import {
  LayoutAnimation,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

const plural = (n: number) => (n > 1 ? "s" : "");

/* ---------- Écran ---------- */

export default function gestion() {
  const signOut = useLogout();
  const { canOpen, canUse } = useGestion();
  // Super admin : « Paramètres » (le profil), puis seulement DREN & IEPP, Organisation scolaire, Finances & abonnements, Administration.
  // Les autres espaces (admin école, enseignant) gardent tous leurs cadres.
  const space = useSegments()[0];
  const others = space !== "(superadmin)";
  // Super admin, admin école et enseignant : « Paramètres » (Profil, Sécurité, Apparence)
  const settings =
    space === "(superadmin)" ||
    space === "(adminschool)" ||
    space === "(teacher)" ||
    space === "(educateur)" ||
    space === "(econome)" ||
    space === "(secretaire)" ||
    space === "(censeur)" ||
    space === "(nounou)";
  const censeur = space === "(censeur)";

  return (
    <View className="flex-1 bg-page">
      <StatusBar style="auto" />

      <FixedHeader>
        <View>
          <Text className="font-inter-bold text-[28px] leading-9 text-ink">
            gestion
          </Text>
          <Text className="mt-1 font-inter text-[13px] text-muted">
            Pilotage et paramètres de la plateforme
          </Text>
        </View>
      </FixedHeader>

      <ScrollView
        contentContainerStyle={{
          paddingTop: 12,
          paddingBottom: 32,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[640px] gap-4 self-center px-5">
          <Stagger>
            <PersonalInformation settings={settings} />
            {others && canOpen("periodes") && <AcademicManagement />}
            {others && space !== "(econome)" && <SchoolingManagement />}
            {(space === "(teacher)" || censeur) && <TeacherOrganisation censeur={censeur} />}
            {others && canOpen("familles") && <FamilyManagement />}
            {(canOpen("drenas") || canOpen("iepps")) && <DrenasManagement />}
            {ENTITY_KEYS.some(canUse) && <OrganisationManagement />}
            {others && canOpen("evaluations") && (censeur ? <CenseurPedagogy /> : <PedagogyManagement />)}
            {!canOpen("evaluations") && canOpen("bulletins") && <BulletinsManagement />}
            {canOpen("finances") && <FinanceManagement />}
            {others && (canOpen("echeances") || canOpen("absences")) && (
              <SchoolLifeManagement />
            )}
            {(canUse("personnels") || canOpen("personnels")) && <AdministrationManagement />}

            <Pressable
              onPress={signOut}
              className="rounded-3xl bg-red-200 p-8 shadow-sm mt-2 flex-row items-center justify-center gap-2 py-6 active:opacity-70 border-red-600"
            >
              {/* <Ionicons name="log-out-outline" size={18} color="#ef4444" /> */}
              <Text className="font-inter-semibold text-[14px] text-red-500">
                Se déconnecter
              </Text>
            </Pressable>
          </Stagger>
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------- Cadre « Informations personnelles » ---------- */

/** settings : le super admin le voit sous le nom « Paramètres » */
function PersonalInformation({ settings = false }: { settings?: boolean }) {
  const router = useRouter();
  const { href } = useGestion();

  return (
    <Pressable
      onPress={() =>
        router.push(href(settings ? "parametres" : "informations"))
      }
      accessibilityRole="button"
      className="flex-row items-center gap-3.5 rounded-3xl bg-white p-4 shadow-sm active:opacity-80"
    >
      <View className="h-12 w-12 items-center justify-center rounded-xl bg-primary">
        <Ionicons
          name={settings ? "settings-outline" : "person-outline"}
          size={24}
          color="#FFE600"
        />
      </View>
      <View className="flex-1">
        <Text className="font-inter-bold text-[17px] text-ink">
          {settings ? "Paramètres" : "Informations personnelles"}
        </Text>
        <Text numberOfLines={1} className="font-inter text-xs text-muted">
          {settings ? "Profil, sécurité et apparence" : "Consulter mon profil"}
        </Text>
      </View>
      <View className="h-9 w-9 items-center justify-center rounded-full bg-soft">
        <Ionicons name="chevron-forward" size={18} color="#2B5EA8" />
      </View>
    </Pressable>
  );
}

/* ---------- Cadre « Pédagogie & évaluations » (enseignant) ---------- */

function PedagogyManagement() {
  const router = useRouter();
  const { href } = useGestion();
  const { evaluations } = useEvaluations();
  const { competences } = useCompetences();
  const { evaluationsCompetences, appreciations, examens } = usePedagogie();
  const summary = `${evaluations.length} évaluation${plural(evaluations.length)}`;

  return (
    <AccordionCard
      icon="checkmark-done-outline"
      title="Pédagogie & évaluations"
      subtitle="Évaluations, notes, compétences, bulletins, examens"
    >
      {/* Une ligne par rubrique, comme les autres cadres : la création se fait depuis chaque liste */}
      <LinkRow
        icon="checkmark-done-outline"
        title="Évaluations"
        summary={summary}
        onPress={() => router.push(href("evaluations"))}
      />
      <LinkRow
        icon="keypad-outline"
        title="Notes"
        summary={`${NOTES.length} note${plural(NOTES.length)}`}
        onPress={() => router.push(href("notes"))}
      />
      <LinkRow
        icon="locate-outline"
        title="Compétences"
        summary={`${competences.length} compétence${plural(competences.length)}`}
        onPress={() => router.push(href("competences"))}
      />
      <LinkRow
        icon="list-outline"
        title="Évaluations-compétences"
        summary={`${evaluationsCompetences.length} évaluation${plural(evaluationsCompetences.length)}`}
        onPress={() => router.push(href("evaluations-competences"))}
      />
      <LinkRow
        icon="chatbox-ellipses-outline"
        title="Appréciations-matières"
        summary={`${appreciations.length} appréciation${plural(appreciations.length)}`}
        onPress={() => router.push(href("appreciations"))}
      />
      <LinkRow
        icon="document-text-outline"
        title="Bulletins"
        summary={`${BULLETINS.length} bulletin${plural(BULLETINS.length)}`}
        onPress={() => router.push(href("bulletins"))}
      />
      <LinkRow
        icon="document-outline"
        title="Examens"
        summary={`${examens.length} examen${plural(examens.length)}`}
        onPress={() => router.push(href("examens"))}
      />
      <LinkRow
        icon="document-attach-outline"
        title="Types d'examens"
        summary="Bientôt disponible"
        onPress={() => router.push(href("types-examens"))}
      />
    </AccordionCard>
  );
}

/* ---------- Cadre « Pédagogie & évaluations » (censeur) ---------- */

/** Comme le menu du site du censeur : les évaluations viennent de l'API, le reste attend ses routes */
function CenseurPedagogy() {
  const router = useRouter();
  const { href } = useGestion();
  const { evaluations } = useEvaluations();
  const rows: { icon: IconName; title: string; screen: string }[] = [
    { icon: "keypad-outline", title: "Notes", screen: "notes" },
    { icon: "locate-outline", title: "Compétences", screen: "competences" },
    { icon: "list-outline", title: "Évaluations-compétences", screen: "evaluations-competences" },
    { icon: "chatbox-ellipses-outline", title: "Appréciations-matières", screen: "appreciations" },
    { icon: "document-text-outline", title: "Bulletins", screen: "bulletins" },
    { icon: "ribbon-outline", title: "Décisions annuelles", screen: "decisions-annuelles" },
    { icon: "document-outline", title: "Examens", screen: "examens" },
    { icon: "documents-outline", title: "Candidatures aux examens", screen: "candidatures-examens" },
    { icon: "document-attach-outline", title: "Types d'examens", screen: "types-examens" },
  ];

  return (
    <AccordionCard
      icon="checkmark-done-outline"
      title="Pédagogie & évaluations"
      subtitle="Évaluations, notes, compétences, bulletins, examens"
    >
      <LinkRow
        icon="checkmark-done-outline"
        title="Évaluations"
        summary={`${evaluations.length} évaluation${plural(evaluations.length)}`}
        onPress={() => router.push(href("evaluations"))}
      />
      {rows.map((row) => (
        <LinkRow
          key={row.screen}
          icon={row.icon}
          title={row.title}
          summary="Bientôt disponible"
          onPress={() => router.push(href(row.screen))}
        />
      ))}
    </AccordionCard>
  );
}

/* ---------- Cadre « Pédagogie & évaluations » (secrétaire) ---------- */

/** Comme le menu du site du secrétaire : seulement les bulletins */
function BulletinsManagement() {
  const router = useRouter();
  const { href } = useGestion();

  return (
    <AccordionCard icon="checkmark-done-outline" title="Pédagogie & évaluations" subtitle="Bulletins">
      <LinkRow
        icon="document-text-outline"
        title="Bulletins"
        summary="Bientôt disponible"
        onPress={() => router.push(href("bulletins"))}
      />
    </AccordionCard>
  );
}

/* ---------- Cadre « Élèves & familles » ---------- */

function FamilyManagement() {
  const router = useRouter();
  const { href } = useGestion();

  return (
    <AccordionCard
      icon="people-outline"
      title="Élèves & familles"
      subtitle="Parents et liens avec les élèves"
    >
      <LinkRow
        icon="person-outline"
        title="Parents"
        summary="Liste des parents"
        onPress={() => router.push(href("parents"))}
      />
      <LinkRow
        icon="people-outline"
        title="Parents - Élèves"
        summary="Liens entre parents et élèves"
        onPress={() => router.push(href("parents-eleves"))}
      />
    </AccordionCard>
  );
}

/* ---------- Cadre « Vie scolaire » (enseignant) ---------- */

function SchoolLifeManagement() {
  const router = useRouter();
  const { href, canOpen } = useGestion();
  // Éducateur : absences en attente de l'API, sans données fictives
  const absences =
    ["(educateur)", "(secretaire)", "(censeur)", "(nounou)"].includes(useSegments()[0])
      ? "Bientôt disponible"
      : `${ABSENCES.length} absence${plural(ABSENCES.length)}`;
  const subtitle = [
    canOpen("echeances") && "Échéances",
    canOpen("absences") && "Absences",
  ]
    .filter(Boolean)
    .join(", ");

  // Une ligne par rubrique, comme Finances & abonnements
  return (
    <AccordionCard
      icon="calendar-outline"
      title="Vie scolaire"
      subtitle={subtitle}
    >
      {canOpen("echeances") && (
        <LinkRow
          icon="hourglass-outline"
          title="Échéances"
          summary="Liste des échéances"
          onPress={() => router.push(href("echeances"))}
        />
      )}
      {canOpen("absences") && (
        <LinkRow
          icon="calendar-outline"
          title="Absences"
          summary={absences}
          onPress={() => router.push(href("absences"))}
        />
      )}
    </AccordionCard>
  );
}

/* ---------- Cadre « Organisation scolaire » (enseignant) ---------- */

/** Comme le menu du site de l'enseignant : emploi du temps, classes, matières, programmes, enseignements.
 *  Censeur : en plus, niveaux, séries et salles en tête. */
function TeacherOrganisation({ censeur = false }: { censeur?: boolean }) {
  const router = useRouter();
  const { href } = useGestion();

  return (
    <AccordionCard
      icon="git-network-outline"
      title="Organisation scolaire"
      subtitle={
        censeur
          ? "Niveaux, séries, salles, emploi du temps, classes, matières…"
          : "Emploi du temps, classes, matières, programmes, enseignements"
      }
    >
      {censeur && (
        <>
          <LinkRow
            icon="layers-outline"
            title="Niveaux"
            summary="Liste des niveaux"
            onPress={() => router.push(href("niveaux"))}
          />
          <LinkRow
            icon="git-branch-outline"
            title="Séries"
            summary="Liste des séries"
            onPress={() => router.push(href("series"))}
          />
          <LinkRow
            icon="easel-outline"
            title="Salles"
            summary="Liste des salles"
            onPress={() => router.push(href("salles"))}
          />
        </>
      )}
      <LinkRow
        icon="calendar-outline"
        title="Emploi du temps"
        summary="Créneaux de vos cours"
        onPress={() => router.push(href("emploi-du-temps"))}
      />
      <LinkRow
        icon="people-outline"
        title="Classes"
        summary="Liste des classes"
        onPress={() => router.push(href("classes"))}
      />
      <LinkRow
        icon="book-outline"
        title="Matières"
        summary="Liste des matières"
        onPress={() => router.push(href("matieres"))}
      />
      <LinkRow
        icon="reader-outline"
        title="Programmes"
        summary="Coefficients et volumes horaires"
        onPress={() => router.push(href("programmes"))}
      />
      <LinkRow
        icon="library-outline"
        title="Enseignements"
        summary="Matières par classe"
        onPress={() => router.push(href("enseignements"))}
      />
    </AccordionCard>
  );
}

/* ---------- Cadre « gestion académique » ---------- */

function AcademicManagement() {
  const router = useRouter();
  const { canOpen, href } = useGestion();

  return (
    <AccordionCard
      icon="library-outline"
      title="gestion académique"
      subtitle="Années scolaires et périodes"
    >
      {canOpen("annees") && (
        <LinkRow
          icon="calendar-outline"
          title="Années scolaires"
          summary="Liste des années par établissement"
          onPress={() => router.push(href("annees"))}
        />
      )}
      <LinkRow
        icon="layers-outline"
        title="Périodes"
        summary="Liste des périodes"
        onPress={() => router.push(href("periodes"))}
      />
    </AccordionCard>
  );
}

/* ---------- Cadre « gestion de la scolarité » ---------- */

function SchoolingManagement() {
  const router = useRouter();
  const { students } = useStudents();
  const { canOpen, href } = useGestion();
  const activeCount = students.filter((s) => s.active).length;
  // Enseignant et censeur : « Liste des élèves », comme sur le site
  const teacher = ["(teacher)", "(censeur)"].includes(useSegments()[0]);

  return (
    <AccordionCard
      icon="school-outline"
      title="gestion de la scolarité"
      subtitle={`${students.length} élève${plural(students.length)} · ${activeCount} actif${plural(activeCount)}`}
    >
      {canOpen("inscriptions") && (
        <LinkRow
          icon="create-outline"
          title="Inscriptions"
          summary="Liste des inscriptions et nouvelle inscription"
          onPress={() => router.push(href("inscriptions"))}
        />
      )}
      <LinkRow
        icon="people-outline"
        // Enseignant : « Liste des élèves », comme sur le site
        title={canOpen("inscriptions") && !teacher ? "Élèves" : "Liste des élèves"}
        summary="Liste des élèves enregistrés"
        onPress={() => router.push(href("eleves"))}
      />
    </AccordionCard>
  );
}

/* ---------- Cadre « Finances & abonnements » ---------- */

function FinanceManagement() {
  const router = useRouter();
  const { href, school } = useGestion();
  const mine = <T extends { school: string }>(list: T[]) =>
    list.filter((x) => !school || x.school === school);

  const paiements = mine(PAIEMENTS);
  const creances = mine(CREANCES).filter((c) => reste(c) > 0);
  const retard = creances.filter((c) => enRetard(c));
  // Super admin : seulement Créances, Plans et Abonnements ; l’admin école garde aussi Frais et Paiements
  const superAdmin = useSegments()[0] === "(superadmin)";
  // Économe : seulement Frais, Paiements et Créances, comme son menu sur le site
  const econome = useSegments()[0] === "(econome)";

  return (
    <AccordionCard
      icon="cash-outline"
      title="Finances & abonnements"
      subtitle={
        superAdmin
          ? "Créances, plans, abonnements"
          : econome
            ? "Frais, paiements, créances"
            : "Frais, paiements, créances, plans, abonnements"
      }
    >
      {!superAdmin && (
        <LinkRow
          icon="cash-outline"
          title="Frais"
          summary="Liste des frais"
          onPress={() => router.push(href("frais"))}
        />
      )}
      {!superAdmin && (
        <LinkRow
          icon="card-outline"
          title="Paiements"
          summary={`${paiements.length} paiement${plural(paiements.length)}`}
          onPress={() => router.push(href("paiements"))}
        />
      )}
      <ExpandRow
        icon="wallet-outline"
        title="Créances"
        summary={`${creances.length} en cours · ${retard.length} en retard`}
      >
        <SubLink
          title="Toutes les créances"
          onPress={() => router.push(href("creances"))}
        />
        <SubLink
          title="Créances en retard"
          onPress={() => router.push(href("creances", { filtre: "retard" }))}
        />
      </ExpandRow>
      {!econome && (
      <LinkRow
        icon="clipboard-outline"
        title="Plans"
        summary={
          superAdmin
            ? "Liste des plans d’abonnement"
            : "Choisir le plan de votre établissement"
        }
        onPress={() => router.push(href("plans"))}
      />
      )}
      {/* Super admin : un seul lien vers la liste complète ; admin école : actifs / expirés */}
      {econome ? null : superAdmin ? (
        <LinkRow
          icon="repeat-outline"
          title="Abonnements"
          summary="Abonnements des établissements"
          onPress={() => router.push(href("abonnements"))}
        />
      ) : (
        <ExpandRow
          icon="repeat-outline"
          title="Abonnements"
          summary="Abonnements des établissements"
        >
          <SubLink
            title="Abonnements actifs"
            onPress={() =>
              router.push(href("abonnements", { filtre: "actifs" }))
            }
          />
          <SubLink
            title="Abonnements expirés"
            onPress={() =>
              router.push(href("abonnements", { filtre: "expires" }))
            }
          />
        </ExpandRow>
      )}
    </AccordionCard>
  );
}

/* ---------- Cadre « gestion DREN & IEPP » ---------- */

function DrenasManagement() {
  const router = useRouter();
  const { canOpen, href } = useGestion();

  return (
    <AccordionCard
      icon="map-outline"
      title="gestion DREN & IEPP"
      subtitle={canOpen("drenas") ? "DRENA · IEPP" : "IEPP"}
    >
      {canOpen("drenas") && (
        <LinkRow
          icon="map-outline"
          title="DRENs"
          summary="Liste des DRENA"
          onPress={() => router.push(href("drenas"))}
        />
      )}
      {canOpen("iepps") && (
        <LinkRow
          icon="business-outline"
          title="IEPPs"
          summary="Liste des IEPP"
          onPress={() => router.push(href("iepps"))}
        />
      )}
    </AccordionCard>
  );
}

/* ---------- Cadre « Organisation scolaire » ---------- */

/** Rubriques d’« Organisation scolaire » gardées pour le super admin */
const SUPER_ADMIN_ORGANISATION: EntityKey[] = [
  "etablissements",
  "niveaux",
  "cycles",
  "series",
  "etablissementsCycles",
  "matieres",
];

/** Admin école : le menu « Organisation scolaire » du site, dans le même ordre */
function AdminSchoolOrganisation() {
  const router = useRouter();
  const { href } = useGestion();
  const [school, setSchool] = useState<{ public_key: string; name: string } | null>(null);
  useEffect(() => {
    getMe()
      .then((me) => setSchool(me?.etablissement ?? null))
      .catch(() => setSchool(null));
  }, []);

  const rows: { icon: keyof typeof Ionicons.glyphMap; title: string; summary: string; screen: string; params?: Record<string, string> }[] = [
    {
      icon: "business-outline",
      title: "Établissements",
      summary: school?.name || "Votre établissement",
      screen: "etablissement-detail",
      params: school ? { public_key: school.public_key, name: school.name } : undefined,
    },
    { icon: "layers-outline", title: "Niveaux", summary: "Liste des niveaux", screen: "niveaux" },
    { icon: "list-outline", title: "Cycles", summary: "Liste des cycles", screen: "cycles" },
    { icon: "git-branch-outline", title: "Séries", summary: "Liste des séries", screen: "series" },
    {
      icon: "git-network-outline",
      title: "Établissements & Cycles",
      summary: "Cycles de l'établissement",
      screen: "etablissements-cycles",
    },
    { icon: "easel-outline", title: "Salles", summary: "Liste des salles", screen: "salles" },
    { icon: "calendar-outline", title: "Emploi du temps", summary: "Bientôt disponible", screen: "emploi-du-temps" },
    { icon: "people-outline", title: "Classes", summary: "Liste des classes", screen: "classes" },
    { icon: "book-outline", title: "Matières", summary: "Liste des matières", screen: "matieres" },
    { icon: "reader-outline", title: "Programmes", summary: "Coefficients et volumes horaires", screen: "programmes" },
    { icon: "library-outline", title: "Enseignements", summary: "Matières par classe et enseignant", screen: "enseignements" },
  ];

  return (
    <AccordionCard icon="git-network-outline" title="Organisation scolaire" subtitle={`${rows.length} rubriques`}>
      {rows.map((row) => (
        <LinkRow
          key={row.screen}
          icon={row.icon}
          title={row.title}
          summary={row.summary}
          onPress={() => {
            if (row.screen === "etablissement-detail" && !row.params) return;
            router.push(href(row.screen, row.params));
          }}
        />
      ))}
    </AccordionCard>
  );
}

function OrganisationManagement() {
  const router = useRouter();
  const { records } = useOrganisation();
  const { canOpen, canUse, href } = useGestion();
  // Super admin : seulement ces rubriques (salles et classes restent à l’admin école, qui garde tout)
  const superAdmin = useSegments()[0] === "(superadmin)";
  const adminSchool = useSegments()[0] === "(adminschool)";
  const keys = ENTITY_KEYS.filter(canUse).filter(
    (k) => !superAdmin || SUPER_ADMIN_ORGANISATION.includes(k),
  );
  if (adminSchool) return <AdminSchoolOrganisation />;

  return (
    <AccordionCard
      icon="git-network-outline"
      title="Organisation scolaire"
      subtitle={`${keys.length} rubriques`}
    >
      {keys.map((key) => {
        const config = ENTITIES[key];
        // Établissements : l'onglet branché sur la base, avec le formulaire en 4 étapes
        if (key === "etablissements") {
          return (
            <LinkRow
              key={key}
              icon={config.icon}
              title={config.title}
              summary="Liste des établissements"
              onPress={() => router.push("/(superadmin)/ecoles")}
            />
          );
        }
        // Super admin : les liens établissement ↔ cycle de la base (GET /etablissement-cycles)
        // Super admin : les matières de la base (GET /matieres)
        if (key === "matieres" && superAdmin) {
          return (
            <LinkRow
              key={key}
              icon={config.icon}
              title={config.title}
              summary="Liste des matières"
              onPress={() => router.push(href("matieres"))}
            />
          );
        }
        if (key === "etablissementsCycles" && superAdmin) {
          return (
            <LinkRow
              key={key}
              icon={config.icon}
              title={config.title}
              summary="Cycles de chaque établissement"
              onPress={() => router.push(href("etablissements-cycles"))}
            />
          );
        }
        // Ces rubriques viennent de l'API : elles ont leur propre écran
        if (
          key === "cycles" ||
          key === "niveaux" ||
          key === "series" ||
          key === "salles" ||
          // côté admin école, les classes viennent aussi de l'API
          (key === "classes" && canOpen("classes-api"))
        ) {
          return (
            <LinkRow
              key={key}
              icon={config.icon}
              title={config.title}
              summary={`Liste des ${config.title.toLowerCase()}`}
              onPress={() => router.push(href(key))}
            />
          );
        }
        return (
          <LinkRow
            key={key}
            icon={config.icon}
            title={config.title}
            summary={`${records(key).length} ${config.countLabel}`}
            onPress={() => router.push(href("organisation", { entity: key }))}
          />
        );
      })}
    </AccordionCard>
  );
}

/* ---------- Cadre « Administration » ---------- */

function AdministrationManagement() {
  const router = useRouter();
  const { records } = useOrganisation();
  const { canUse, href } = useGestion();

  const open = (entity: string) =>
    router.push(href("organisation", { entity }));

  const staff = records("personnels").length;
  // Admin école : la liste réelle (GET /personnels) ; super admin : la rubrique Organisation
  const adminSchool = ["(adminschool)", "(censeur)"].includes(useSegments()[0]);

  return (
    <AccordionCard
      icon="shield-checkmark-outline"
      title="Administration"
      subtitle={
        adminSchool
          ? `${canUse("utilisateurs") ? "Utilisateurs · " : ""}Personnels`
          : `${canUse("utilisateurs") ? "Utilisateurs · " : ""}${staff} personnel${plural(staff)}`
      }
    >
      {canUse("utilisateurs") && (
        <LinkRow
          icon="people-outline"
          title="Utilisateurs"
          summary="Liste des utilisateurs"
          onPress={() => router.push(href("utilisateurs"))}
        />
      )}
      <LinkRow
        icon="briefcase-outline"
        title="Personnels"
        summary={adminSchool ? "Liste des personnels" : `${staff} personnel(s)`}
        onPress={() =>
          adminSchool ? router.push(href("personnels")) : open("personnels")
        }
      />

      {/* Rôles & Permissions : comme sur le site, quatre accès */}
      {canUse("roles") && (
        <ExpandRow
          icon="shield-checkmark-outline"
          title="Rôles & Permissions"
          summary="Permissions, rôles et attributions"
        >
          <SubLink title="Permissions" onPress={() => open("permissions")} />
          <SubLink title="Rôles" onPress={() => open("roles")} />
          <SubLink
            title="Rôle-Permissions"
            onPress={() => router.push(href("attribution"))}
          />
          <SubLink
            title="User-Roles"
            onPress={() => router.push(href("user-roles"))}
          />
        </ExpandRow>
      )}
    </AccordionCard>
  );
}

function ExpandRow({
  icon,
  title,
  summary,
  children,
}: {
  icon: IconName;
  title: string;
  summary: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen((v) => !v);
  };

  return (
    <View className="rounded-2xl bg-page">
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="flex-row items-center gap-3 px-3 py-3 active:opacity-80"
      >
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-soft">
          <Ionicons name={icon} size={18} color="#2B5EA8" />
        </View>
        <View className="flex-1">
          <Text className="font-inter-semibold text-[15px] text-ink">
            {title}
          </Text>
          <Text numberOfLines={1} className="font-inter text-xs text-muted">
            {summary}
          </Text>
        </View>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          color="#6B7A90"
        />
      </Pressable>

      {open && <View className="gap-2 px-3 pb-3">{children}</View>}
    </View>
  );
}

function SubLink({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-row items-center justify-between rounded-xl bg-white px-3.5 py-3 active:opacity-80"
    >
      <View className="flex-1 flex-row items-center gap-2.5">
        <Ionicons name="list-outline" size={16} color="#6B7A90" />
        <Text className="flex-1 font-inter-semibold text-[14px] text-ink">
          {title}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color="#6B7A90" />
    </Pressable>
  );
}

/* ---------- Composants ---------- */

function AccordionCard({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen((v) => !v);
  };

  return (
    <View className="rounded-3xl bg-white p-4 shadow-sm">
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="flex-row items-center gap-3.5 active:opacity-80"
      >
        <View className="h-12 w-12 items-center justify-center rounded-xl bg-primary">
          <Ionicons name={icon} size={24} color="#FFE600" />
        </View>
        <View className="flex-1">
          <Text className="font-inter-bold text-[17px] text-ink">{title}</Text>
          <Text numberOfLines={1} className="font-inter text-xs text-muted">
            {subtitle}
          </Text>
        </View>
        <View className="h-9 w-9 items-center justify-center rounded-full bg-soft">
          <Ionicons
            name={open ? "chevron-up" : "chevron-down"}
            size={18}
            color="#2B5EA8"
          />
        </View>
      </Pressable>

      {open && (
        <View className="mt-4 gap-3">
          <View className="h-px bg-line" />
          {children}
        </View>
      )}
    </View>
  );
}

function LinkRow({
  icon,
  title,
  summary,
  onPress,
}: {
  icon: IconName;
  title: string;
  summary: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-2xl bg-page px-3 py-3 active:opacity-80"
    >
      <View className="h-9 w-9 items-center justify-center rounded-xl bg-soft">
        <Ionicons name={icon} size={18} color="#2B5EA8" />
      </View>
      <View className="flex-1">
        <Text className="font-inter-semibold text-[15px] text-ink">
          {title}
        </Text>
        <Text numberOfLines={1} className="font-inter text-xs text-muted">
          {summary}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#6B7A90" />
    </Pressable>
  );
}
