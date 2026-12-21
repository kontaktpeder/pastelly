export type EventCategory =
  | 'couple'
  | 'work'
  | 'social'
  | 'celebration'
  | 'important'
  | 'travel'
  | 'school'
  | 'meeting'
  | 'production'
  | 'development'
  | 'admin'
  | 'personal'
  | 'other'
  | string;

export const CATEGORY_LABELS: Record<string, string> = {
  couple: 'Vi to',
  work: 'Jobb',
  social: 'Sosialt',
  celebration: 'Fest',
  important: 'Viktig',
  travel: 'Reise',
  school: 'Skole',
  meeting: 'Møte',
  production: 'Produksjon',
  development: 'Utvikling',
  admin: 'Administrasjon',
  personal: 'Personlig',
  client: 'Kunde',
  deadline: 'Frist',
  focus: 'Fokus',
  beach: 'Strand',
  breakfast: 'Frokost',
  lunch: 'Lunsj',
  dinner: 'Middag',
  hotel: 'Hotell',
  outing: 'Utflukt',
  activity: 'Aktivitet',
  relaxation: 'Avslapning',
  shopping: 'Shopping',
  practical: 'Praktisk',
  other: 'Annet',
};

export const CATEGORY_MARKS: Record<string, string> = {
  couple: '♥',
  work: '▣',
  social: '☺',
  celebration: '✦',
  important: '!',
  travel: '✈',
  school: '✎',
  meeting: '◎',
  production: '▣',
  development: '◇',
  admin: '☰',
  personal: '○',
  other: '·',
};

export const HOME_CATEGORIES = [
  'couple',
  'work',
  'social',
  'celebration',
  'important',
  'travel',
  'school',
  'meeting',
  'other',
] as const;

export const WORK_CATEGORIES = [
  'meeting',
  'production',
  'development',
  'admin',
  'personal',
  'travel',
  'other',
] as const;

export function categoriesForKind(kind: string | null | undefined): readonly string[] {
  return kind === 'work' ? WORK_CATEGORIES : HOME_CATEGORIES;
}

export function categoryLabel(category: string | null | undefined, override?: string | null): string {
  if (override?.trim()) return override.trim();
  if (!category) return 'Annet';
  return CATEGORY_LABELS[category] ?? category;
}

export function categoryMark(category: string | null | undefined): string {
  if (!category) return '·';
  return CATEGORY_MARKS[category] ?? '·';
}
