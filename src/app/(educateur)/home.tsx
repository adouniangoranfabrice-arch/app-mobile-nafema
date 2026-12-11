import { getMe, User } from "@/api/auth";
import { getClasses } from "@/api/classes";
import { countOf, getDashboardCounts } from "@/api/dashboard";
import { getAllEleves } from "@/api/eleves";
import { getAbonnements } from "@/api/abonnements";
import { getEvaluations } from "@/api/evaluations";
import { getInscriptions } from "@/api/inscriptions";
import { getParents } from "@/api/parents";
import { getPersonnels } from "@/api/personnels";
import Logo from "@/components/ui/Logo";
import { Skeleton } from "@/components/ui/Skeleton";
import { useGo } from "@/hooks/use-go";
import { useLogout } from "@/hooks/use-logout";
import { ofSchool, SchoolRef } from "@/utils/school";
import { initials } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type IconName = keyof typeof Ionicons.glyphMap;

type Stat = {
  id: string;
  label: string;
  icon: IconName;
  /** Noms possibles du compteur dans GET /dashboard (déjà nettoyés : minuscules, sans accents) */
  names: string[];
  /** Repli quand le tableau de bord ne donne pas ce chiffre : la longueur de la liste de l'API */
  fallback?: (school: SchoolRef | null) => Promise<number>;
  to?: Href;
};

// Les dix cartes du tableau de bord du site, dans le même ordre
const STATS: Stat[] = [
  {
    id: "eleves",
    label: "Élèves",
    icon: "school-outline",
    names: ["eleves", "eleve", "students"],
    fallback: async (school) => ofSchool(await getAllEleves(), school).length,
    to: "/(educateur)/gestion/eleves" as Href,
  },
  {
    id: "classes",
    label: "Classes",
    icon: "business-outline",
    names: ["classes", "classe"],
    fallback: async (school) => ofSchool(await getClasses(), school).length,
    to: "/(educateur)/classes" as Href,
  },
  {
    id: "personnels",
    label: "Personnels",
    icon: "id-card-outline",
    names: ["personnels", "personnel"],
    fallback: async (school) => ofSchool(await getPersonnels(), school).length,
  },
  {
    id: "parents",
    label: "Parents",
    icon: "people-outline",
    names: ["parents", "parent", "tuteurs"],
    fallback: async (school) => (await getParents(school)).length,
  },
  {
    id: "inscriptions",
    label: "Inscriptions",
    icon: "create-outline",
    names: ["inscriptions", "inscription"],
    fallback: async () => (await getInscriptions()).length,
  },
  { id: "paiements", label: "Paiements", icon: "card-outline", names: ["paiements", "paiement", "payments"] },
  { id: "creances", label: "Créances", icon: "wallet-outline", names: ["creances", "creance"] },
  {
    id: "absences",
    label: "Absences",
    icon: "calendar-outline",
    names: ["absences", "absence"],
    to: "/(educateur)/gestion/absences" as Href,
  },
  {
    id: "abonnements",
    label: "Abonnements",
    icon: "ribbon-outline",
    names: ["abonnements", "abonnement"],
    fallback: async () => (await getAbonnements()).length,
  },
  {
    id: "evaluations",
    label: "Évaluations",
    icon: "document-text-outline",
    names: ["evaluations", "evaluation"],
    fallback: async () => (await getEvaluations()).length,
  },
];

/** Accueil de l'éducateur : les compteurs du tableau de bord du site (GET /dashboard) */
export default function EducateurHome() {
  const insets = useSafeAreaInsets();
  const go = useGo();
  const signOut = useLogout();
  const [user, setUser] = useState<User | null>(null);
  const [meLoading, setMeLoading] = useState(true);
  // undefined : en chargement ; null : chiffre indisponible
  const [values, setValues] = useState<Record<string, number | null>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      const [me, counts] = await Promise.all([
        getMe().catch(() => null),
        getDashboardCounts().catch(() => ({}) as Record<string, number>),
      ]);
      if (!active) return;
      setUser(me);
      setMeLoading(false);
      const school = me?.etablissement ?? null;
      // Chaque carte se remplit dès que son chiffre est connu
      STATS.forEach(async (s) => {
        let v: number | null = countOf(counts, s.names) ?? null;
        if (v === null && s.fallback) v = await s.fallback(school).catch(() => null);
        if (active) setValues((prev) => ({ ...prev, [s.id]: v }));
      });
    })();
    return () => {
      active = false;
    };
  }, []);

  const userDetail = [user?.personnel?.profession, user?.etablissement?.name]
    .filter(Boolean)
    .join(" · ");

  const today = new Date()
    .toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .toUpperCase();

  // Deux cartes par ligne
  const rows = STATS.reduce<Stat[][]>((acc, s, i) => {
    if (i % 2 === 0) acc.push([s]);
    else acc[acc.length - 1].push(s);
    return acc;
  }, []);

  return (
    <View className="flex-1 bg-page">
      <StatusBar style="auto" />

      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[640px] gap-5 self-center px-5">
          {/* En-tête */}
          <View className="flex-row items-center gap-3">
            <View className="h-12 w-12 items-center justify-center rounded-xl bg-canvas">
              <Logo style={{ width: 36, height: 36 }} resizeMode="contain" />
            </View>
            <View>
              <Text className="font-inter-bold text-base text-primary">NAFEMA</Text>
              <Text className="font-inter text-xs text-muted">Espace Éducateur</Text>
            </View>
          </View>

          {/* Bonjour + avatar (touchez l'avatar pour vous déconnecter) */}
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1">
              <Text className="font-inter-semibold text-xs tracking-wide text-muted">{today}</Text>
              <Text className="mt-1 font-inter-bold text-[26px] leading-8 text-ink">
                Bonjour{user ? `, ${user.full_name}` : ""}
              </Text>
              {meLoading && (
                <View className="mt-2">
                  <Skeleton width="55%" height={12} />
                </View>
              )}
              {!!userDetail && (
                <Text className="mt-1 font-inter text-[13px] text-muted">{userDetail}</Text>
              )}
            </View>
            <Pressable
              onPress={signOut}
              accessibilityRole="button"
              accessibilityLabel="Se déconnecter"
              className="h-14 w-14 items-center justify-center rounded-full bg-soft active:opacity-80"
            >
              {user ? (
                <Text className="font-inter-bold text-base text-primary">{initials(user.full_name)}</Text>
              ) : meLoading ? (
                <Skeleton width={56} height={56} radius={28} />
              ) : (
                <Ionicons name="person-outline" size={22} color="#2B5EA8" />
              )}
            </Pressable>
          </View>

          {/* Statistiques, comme le tableau de bord du site */}
          <View className="gap-3">
            {rows.map((row) => (
              <View key={row[0].id} className="flex-row gap-3">
                {row.map((s) => {
                  const v = values[s.id];
                  return (
                    <StatCard
                      key={s.id}
                      value={v === undefined ? null : v === null ? "—" : String(v)}
                      icon={s.icon}
                      label={s.label}
                      onPress={s.to ? () => go(s.to!) : undefined}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function StatCard({
  value,
  icon,
  label,
  onPress,
}: {
  /** null : en chargement */
  value: string | null;
  icon: IconName;
  label: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={value === null ? label : `${value} ${label}`}
      className="flex-1 rounded-3xl bg-white p-4 shadow-sm active:opacity-80"
    >
      <View className="flex-row items-start justify-between">
        {value === null ? (
          <Skeleton width={56} height={32} />
        ) : (
          <Text className="font-inter-bold text-[32px] leading-9 text-primary">{value}</Text>
        )}
        <Ionicons name={icon} size={20} color="#6B7A90" />
      </View>
      <Text className="mt-3 font-inter-semibold text-[14px] text-ink">{label}</Text>
    </Pressable>
  );
}

