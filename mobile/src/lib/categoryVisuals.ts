import { MONTH_COLORS, PASTEL } from '@/lib/theme';

export type CategoryColorToken = 'pink' | 'blue' | 'purple' | 'amber' | 'orange' | 'green' | 'teal' | 'red';

export type CategoryVisuals = {
  soft: string;
  rail: string;
  ink: string;
};

const DEFAULT_CATEGORY_COLOR_MAP: Record<string, CategoryColorToken> = {
  couple: 'pink',
  work: 'blue',
  social: 'purple',
  celebration: 'amber',
  important: 'orange',
  travel: 'teal',
  school: 'green',
  meeting: 'amber',
  production: 'green',
  development: 'blue',
  admin: 'purple',
  personal: 'orange',
  beach: 'teal',
  breakfast: 'amber',
  lunch: 'orange',
  dinner: 'red',
  hotel: 'blue',
  outing: 'purple',
  activity: 'green',
  relaxation: 'pink',
  shopping: 'pink',
  practical: 'teal',
  client: 'teal',
  deadline: 'orange',
  focus: 'purple',
};

const TOKEN_MONTH: Record<CategoryColorToken, string> = {
  pink: MONTH_COLORS[4],
  blue: MONTH_COLORS[5],
  purple: MONTH_COLORS[1],
  amber: MONTH_COLORS[6],
  orange: MONTH_COLORS[9],
  green: MONTH_COLORS[2],
  teal: MONTH_COLORS[3],
  red: MONTH_COLORS[11],
};

function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function tokenVisuals(token: CategoryColorToken): CategoryVisuals {
  const color = TOKEN_MONTH[token];
  return { soft: withAlpha(color, 0.16), rail: color, ink: color };
}

const OTHER_NEUTRAL: CategoryVisuals = {
  soft: 'rgba(122, 106, 116, 0.16)',
  rail: PASTEL.muted,
  ink: PASTEL.muted,
};

export function getMemberColorMap(
  member: { category_color_map?: Record<string, string> | null } | null | undefined,
): Record<string, string> | null {
  const raw = member?.category_color_map;
  if (!raw || typeof raw !== 'object') return null;
  return raw;
}

export function resolveCategoryVisuals(
  category: string | null | undefined,
  memberColorMap?: Record<string, string> | null,
): CategoryVisuals {
  if (!category || category === 'other') return OTHER_NEUTRAL;
  const fallback = DEFAULT_CATEGORY_COLOR_MAP[category];
  if (!fallback) return OTHER_NEUTRAL;
  const token = (memberColorMap?.[category] as CategoryColorToken | undefined) ?? fallback;
  return TOKEN_MONTH[token] ? tokenVisuals(token) : tokenVisuals(fallback);
}
