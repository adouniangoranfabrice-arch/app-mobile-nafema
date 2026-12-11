import Logo from "@/components/ui/Logo";
import { Skeleton } from "@/components/ui/Skeleton";
import { getMe, User } from "@/api/auth";
import { getClasses } from "@/api/classes";
import { Enseignement, getEnseignements } from "@/api/enseignements";
import { useGo } from "@/hooks/use-go";
import { useLogout } from "@/hooks/use-logout";
import { useTeacherClasses } from "@/hooks/use-teacher-classes";
import { initials } from "@/utils/text";
import { Ionicons } from "@expo/vector-icons";
import { Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type IconName = keyof typeof Ionicons.glyphMap;

/* ---------- Activité des classes ---------- */

// Appel et devoirs de chaque classe : en attente de l’API (les classes viennent de useTeacherClasses)
type Activity = {
  attendance: { done: boolean; time: string; present: number; note: string };
  task: { title: string; submitted: number; due: string };
};

const NO_ACTIVITY: Activity = {
  attendance: {
    done: false,
    time: "—",
    present: 0,
    note: "L'appel n'a pas encore été fait pour ce cours.",
  },
  task: { title: "Aucun devoir", submitted: 0, due: "—" },
};

const ACTIVITY: Record<string, Activity> = {};

type CourseStatus = "done" | "next" | "todo";

const SCHEDULE: {
  id: string;
  start: string;
  end: string;
  classId: string;
  topic: string;
  status: CourseStatus;
}[] = [
  {
    id: "s1",
    start: "08:00",
    end: "09:00",
    classId: "cl3",
    topic: "Théorème de Thalès",
    status: "done",
  },
  {
    id: "s2",
    start: "10:00",
    end: "11:00",
    classId: "cl1",
    topic: "Équations",
    status: "next",
  },
  {
    id: "s3",
    start: "13:00",
    end: "14:00",
    classId: "cl2",
    topic: "Fonctions affines",
    status: "todo",
  },
];

const STATUS = {
  done: {
    label: "Terminé",
    icon: "checkmark-done-outline",
    badge: "bg-green-100",
    text: "text-green-700",
  },
  next: {
    label: "Prochain",
    icon: "time-outline",
    badge: "bg-soft",
    text: "text-primary",
  },
  todo: {
    label: "À venir",
    icon: "time-outline",
    badge: "bg-slate-100",
    text: "text-muted",
  },
} as const;

const QUICK_ACTIONS: { id: string; label: string; icon: IconName }[] = [
  { id: "q1", label: "Créer un devoir", icon: "add" },
  { id: "q2", label: "Publier un cours", icon: "cloud-upload-outline" },
  { id: "q3", label: "Contacter", icon: "paper-plane-outline" },
];

/* ---------- Écran ---------- */

export default function TeacherHome() {
  const signOut = useLogout();
  const insets = useSafeAreaInsets();
  const go = useGo(); // ouvre aussi les écrans d'un autre onglet, avec sa page principale dessous
  const teacherClasses = useTeacherClasses();
  const [selectedId, setSelectedId] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [meLoading, setMeLoading] = useState(true);
  // Statistiques réelles : les enseignements de l'enseignant (GET /enseignements) et l'effectif de ses classes (GET /classes)
  const [ens, setEns] = useState<Enseignement[] | null>(null);
  const [ensFailed, setEnsFailed] = useState(false);
  const [effectifs, setEffectifs] = useState<Record<string, number | null> | null>(null);

  useEffect(() => {
    let active = true;
    getEnseignements()
      .then((list) => {
        if (active) setEns(list);
      })
      .catch(() => {
        if (active) setEnsFailed(true);
      });
    // Effectifs : si la liste des classes n'est pas accessible, la carte Élèves l'indique
    getClasses()
      .then((all) => {
        if (active)
          setEffectifs(Object.fromEntries(all.map((c) => [c.public_key, c.effectif_actuel])));
      })
      .catch(() => {
        if (active) setEffectifs({});
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getMe()
      .then((me) => {
        if (active) setUser(me);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setMeLoading(false);
      }); // sans profil, l'accueil reste utilisable : « Bonjour » sans nom
    return () => {
      active = false;
    };
  }, []);

  const userDetail = [user?.personnel?.profession, user?.etablissement?.name]
    .filter(Boolean)
    .join(" · ");

  // Les vraies classes ; activité vide tant que l’API ne la donne pas
  const classes = teacherClasses.map((c) => ({
    ...c,
    ...(ACTIVITY[c.id] ?? NO_ACTIVITY),
  }));
  const selected = classes.find((c) => c.id === selectedId) ?? classes[0];

  const schedule = SCHEDULE.flatMap((s) => {
    const classe = classes.find((c) => c.id === s.classId);
    return classe ? [{ ...s, classe }] : [];
  });
  const nextCourse = schedule.find((s) => s.status === "next");


  const plural = (n: number) => (n > 1 ? "s" : "");

  // Chiffres tirés des enseignements : null tant qu'ils chargent
  const ready = ens !== null || ensFailed;
  const list = ens ?? [];
  const myClasses = [...new Set(list.map((e) => e.classe_key || e.classe).filter(Boolean))];
  const ppClasses = [...new Set(list.filter((e) => e.is_pp).map((e) => e.classe).filter(Boolean))];
  const myMatieres = [...new Set(list.map((e) => e.matiere).filter(Boolean))];
  const hours = list.reduce((sum, e) => sum + (e.volume_horaire ?? 0), 0);
  const known = effectifs ? myClasses.filter((k) => effectifs[k] != null) : [];
  const pupils = known.reduce((sum, k) => sum + (effectifs?.[k] ?? 0), 0);
  const stat = (v: number | string) => (!ready ? null : ensFailed ? "—" : String(v));
  const openEns = () => go("/(teacher)/gestion/enseignements" as Href);

  const today = new Date()
    .toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    .toUpperCase();

  return (
    <View className="flex-1 bg-page">
      <StatusBar style="auto" />

      {/* En-tête */}
      <View className=" items-center bg-white py-8">
        <View className="flex-row gap-40 top-5 px-5 py-2">
          <View className="flex-row  gap-4">
            <View className="h-12 w-12 items-center justify-center rounded-xl bg-canvas">
              <Logo
                style={{ width: 36, height: 36 }}
                resizeMode="contain"
              />
            </View>
            <View>
              <Text className="font-inter-bold text-base text-primary">
                NAFEMA
              </Text>
              <Text className="font-inter text-xs text-muted">
                Espace Enseignant
              </Text>
            </View>
          </View>

          <View>
            <Pressable className="h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm active:opacity-80">
              <Ionicons
                name="notifications-outline"
                size={20}
                color="#2B5EA8"
              />
              <View className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-accent" />
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top - 30,
          paddingBottom: 32,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Contenu centré et limité en largeur (tablettes) */}
        <View className="w-full max-w-[640px] gap-5 self-center px-5">
          {/* Bonjour + avatar (touche l'avatar pour revenir au login) */}
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1">
              <Text className="font-inter-semibold text-xs tracking-wide text-muted">
                {today}
              </Text>
              <Text className="mt-1 font-inter-bold text-[26px] leading-8 text-ink">
                Bonjour{user ? `, ${user.full_name}` : ""}
              </Text>
              {meLoading && (
                <View className="mt-2">
                  <Skeleton width="55%" height={12} />
                </View>
              )}
              {!!userDetail && (
                <Text className="mt-1 font-inter text-[13px] text-muted">
                  {userDetail}
                </Text>
              )}
            </View>
            <Pressable
              onPress={signOut}
              className="h-14 w-14 items-center justify-center rounded-full bg-soft active:opacity-80"
            >
              {user ? (
                <Text className="font-inter-bold text-base text-primary">
                  {initials(user.full_name)}
                </Text>
              ) : meLoading ? (
                <Skeleton width={56} height={56} radius={28} />
              ) : (
                <Ionicons name="person-outline" size={22} color="#2B5EA8" />
              )}
            </Pressable>
          </View>

          {/* Prochain cours */}
          {/* {nextCourse && (
            <View className="rounded-3xl bg-primary p-5">
              <View className="flex-row items-start justify-between">
                <Text className="font-inter-bold text-xs tracking-wider text-accent">
                  PROCHAIN COURS · {nextCourse.start}
                </Text>
                <Ionicons name="easel-outline" size={22} color="#FFFFFF" />
              </View>

              <Text className="mt-3 font-inter-bold text-[28px] leading-9 text-white">
                {nextCourse.classe.name} · {nextCourse.topic}
              </Text>
              <Text className="mt-1 font-inter text-[13px] text-white/70">
                {nextCourse.classe.students} élève
                {plural(nextCourse.classe.students)} · {nextCourse.classe.room}{" "}
                · {nextCourse.start} – {nextCourse.end}
              </Text>

              <Pressable className="mt-4 h-[50px] flex-row items-center justify-center gap-2 rounded-2xl bg-white active:opacity-90">
                <MaterialCommunityIcons
                  name="account-check-outline"
                  size={20}
                  color="#2B5EA8"
                />
              </Pressable>
            </View>
          )} */}

          {/* Statistiques : vraies valeurs, tirées des enseignements de l'enseignant */}
          <View className="gap-3">
            <View className="flex-row gap-3">
              <StatCard
                value={stat(myClasses.length)}
                icon={<Ionicons name="people-outline" size={20} color="#6B7A90" />}
                label={`Classe${plural(myClasses.length)}`}
                sub={
                  ensFailed
                    ? "Enseignements indisponibles"
                    : ppClasses.length > 0
                      ? `Professeur principal : ${ppClasses.join(", ")}`
                      : "Professeur principal d'aucune classe"
                }
                onPress={openEns}
              />
              <StatCard
                value={
                  !ready || effectifs === null
                    ? null
                    : ensFailed || (myClasses.length > 0 && known.length === 0)
                      ? "—"
                      : String(pupils)
                }
                icon={<Ionicons name="school-outline" size={20} color="#6B7A90" />}
                label={`Élève${plural(pupils)}`}
                sub={
                  myClasses.length > 0 && known.length === 0
                    ? "Effectifs indisponibles"
                    : `Dans vos ${myClasses.length} classe${plural(myClasses.length)}`
                }
                onPress={() => go("/(teacher)/gestion/eleves" as Href)}
              />
            </View>
            <View className="flex-row gap-3">
              <StatCard
                value={stat(myMatieres.length)}
                icon={<Ionicons name="book-outline" size={20} color="#6B7A90" />}
                label={`Matière${plural(myMatieres.length)}`}
                sub={myMatieres.length > 0 ? myMatieres.join(", ") : "Aucune matière attribuée"}
                onPress={openEns}
              />
              <StatCard
                value={stat(`${hours.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} h`)}
                icon={<Ionicons name="time-outline" size={20} color="#6B7A90" />}
                label="Par semaine"
                sub={`${list.length} enseignement${plural(list.length)}`}
                onPress={openEns}
              />
            </View>
          </View>

          {/* Mes classes */}
          <View className="gap-3">
            <SectionHeader
              title="Mes classes"
              action={`${classes.length} classe${plural(classes.length)}`}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-5"
              contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
            >
              {classes.map((c) => {
                const active = c.id === selected?.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setSelectedId(c.id)}
                    className={`min-w-[104px] rounded-2xl border-[1.5px] px-4 py-3 active:opacity-90 ${
                      active
                        ? "border-primary bg-soft"
                        : "border-transparent bg-white"
                    }`}
                  >
                    <Text
                      className={`font-inter-bold text-base ${active ? "text-primary" : "text-ink"}`}
                    >
                      {c.name}
                    </Text>
                    <Text className="font-inter text-xs text-muted">
                      {c.students} élève{plural(c.students)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Ouvre la liste des élèves de la classe choisie */}
            {selected && (
              <Pressable
                onPress={() =>
                  go({
                    pathname: "/(teacher)/classes/eleves",
                    params: { classe: selected.id },
                  } as Href)
                }
                accessibilityRole="button"
                className="h-[50px] flex-row items-center justify-center gap-2 rounded-2xl bg-soft active:opacity-80"
              >
                <Ionicons name="people-outline" size={18} color="#2B5EA8" />
                <Text className="font-inter-semibold text-[14px] text-primary">
                  Voir les élèves de {selected.name}
                </Text>
              </Pressable>
            )}
          </View>

          {/* Programme du jour */}
          <View className="gap-3">
            <SectionHeader title="Programme du jour" action="Planning" />
            <View className="rounded-3xl bg-white px-4 shadow-sm">
              {schedule.map((s, i) => {
                const st = STATUS[s.status];
                return (
                  <View
                    key={s.id}
                    className={`flex-row items-center gap-3 py-3.5 ${i > 0 ? "border-t border-line" : ""}`}
                  >
                    <IconBox name={st.icon} />
                    <View className="flex-1">
                      <Text className="font-inter-semibold text-[15px] text-ink">
                        {s.start} · {s.classe.name}
                      </Text>
                      <Text className="font-inter text-xs text-muted">
                        {s.topic} · {s.classe.room}
                      </Text>
                    </View>
                    <View className={`rounded-full px-3 py-1 ${st.badge}`}>
                      <Text
                        className={`font-inter-semibold text-xs ${st.text}`}
                      >
                        {st.label}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          {selected && (
            <>
              <Attendance
                name={selected.name}
                attendance={selected.attendance}
                total={selected.students}
              />
            </>
          )}

          {/* Actions rapides */}
          <View className="flex-row gap-3">
            {QUICK_ACTIONS.map((a) => (
              <Pressable
                key={a.id}
                className="flex-1 items-center gap-2.5 rounded-2xl bg-white px-2 py-4 shadow-sm active:opacity-80"
              >
                <Ionicons name={a.icon} size={22} color="#2B5EA8" />
                <Text className="text-center font-inter-semibold text-xs text-ink">
                  {a.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------- Petits composants ---------- */
function Attendance({
  name,
  attendance,
  total,
}: {
  name: string;
  attendance: Activity["attendance"];
  total: number;
}) {
  return (
    <View className="gap-3">
      <SectionHeader title={`Présence · ${name}`} action="Détails" />
      <View className="gap-2 rounded-3xl bg-white p-4 shadow-sm">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="flex-1 font-inter-semibold text-[15px] text-ink">
            Appel de {attendance.time}{" "}
            {attendance.done ? "effectué" : "à faire"}
          </Text>
          <View
            className={`rounded-full px-3 py-1 ${attendance.done ? "bg-green-100" : "bg-soft"}`}
          >
            <Text
              className={`font-inter-semibold text-xs ${attendance.done ? "text-green-700" : "text-primary"}`}
            >
              {attendance.done
                ? `${Math.min(attendance.present, total)}/${total}`
                : "À faire"}
            </Text>
          </View>
        </View>
        <Text className="font-inter text-[13px] leading-5 text-muted">
          {attendance.note}
        </Text>
      </View>
    </View>
  );
}

function SectionHeader({ title, action }: { title: string; action: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="font-inter-bold text-lg text-ink">{title}</Text>
      <Pressable hitSlop={8}>
        <Text className="font-inter-semibold text-[13px] text-primary">
          {action}
        </Text>
      </Pressable>
    </View>
  );
}

function IconBox({ name }: { name: IconName }) {
  return (
    <View className="h-11 w-11 items-center justify-center rounded-xl bg-soft">
      <Ionicons name={name} size={20} color="#2B5EA8" />
    </View>
  );
}

function StatCard({
  value,
  icon,
  label,
  sub,
  onPress,
}: {
  /** null : en chargement */
  value: string | null;
  icon: ReactNode;
  label: string;
  sub: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className="flex-1 rounded-3xl bg-white p-4 shadow-sm active:opacity-80"
    >
      <View className="flex-row items-start justify-between">
        {value === null ? (
          <Skeleton width={56} height={32} />
        ) : (
          <Text className="font-inter-bold text-[32px] leading-9 text-primary">
            {value}
          </Text>
        )}
        {icon}
      </View>
      <Text className="mt-3 font-inter-semibold text-[14px] text-ink">
        {label}
      </Text>
      <Text numberOfLines={2} className="mt-0.5 font-inter text-xs text-muted">
        {value === null ? " " : sub}
      </Text>
    </Pressable>
  );
}
