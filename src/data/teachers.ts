export type Teacher = {
  id: string;
  name: string;
  subject: string;
};

export const TEACHERS: Teacher[] = [];

export const teacherLabel = (t: Teacher) => `${t.name} · ${t.subject}`;
