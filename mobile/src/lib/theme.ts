export const PASTEL = {
  paper: '#FFFFFF',
  calendarPaper: '#F9F4E8',
  ink: '#3A2A38',
  muted: '#7A6A74',
  line: '#E7DDE3',
  primary: '#E36B8A',
  green: '#BBF7D0',
  greenInk: '#14532D',
  danger: '#DC2626',
} as const;

export const MONTH_COLORS = [
  '#a10b56',
  '#a260ff',
  '#09a953',
  '#40e0d0',
  '#FA008A',
  '#0212ee',
  '#edb900',
  '#9db812',
  '#6b270d',
  '#ff7b30',
  '#2c9fc7',
  '#d20001',
] as const;

export const MEMBER_HEX: Record<string, string> = {
  'pastel-blue': MONTH_COLORS[5],
  'pastel-peach': MONTH_COLORS[9],
  'pastel-lavender': MONTH_COLORS[1],
  'pastel-mint': MONTH_COLORS[3],
  'pastel-rose': MONTH_COLORS[4],
  'pastel-yellow': MONTH_COLORS[6],
};

export const COLOR_TOKEN_OPTIONS = [
  'pastel-blue',
  'pastel-peach',
  'pastel-lavender',
  'pastel-mint',
  'pastel-rose',
  'pastel-yellow',
] as const;

export function memberColor(token: string | null | undefined): string {
  return MEMBER_HEX[token ?? ''] ?? MEMBER_HEX['pastel-blue'];
}

export function monthAccent(date: Date): string {
  return MONTH_COLORS[date.getMonth()] ?? MONTH_COLORS[0];
}

export function sundayAccent(monthIndex: number): string {
  return monthIndex === 11 ? MONTH_COLORS[6] : MONTH_COLORS[11];
}

export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function channelLuminance(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function contrastRatio(a: string, b: string): number {
  const luma = (hex: string) => {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const bl = n & 255;
    return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(bl);
  };
  const hi = Math.max(luma(a), luma(b));
  const lo = Math.min(luma(a), luma(b));
  return (hi + 0.05) / (lo + 0.05);
}

function mixHex(hexA: string, hexB: string, amount: number): string {
  const parse = (hex: string) => {
    const n = parseInt(hex.replace('#', ''), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  };
  const a = parse(hexA);
  const b = parse(hexB);
  const t = Math.max(0, Math.min(1, amount));
  const to = (v: number) => Math.round(v).toString(16).padStart(2, '0');
  return `#${to(a.r + (b.r - a.r) * t)}${to(a.g + (b.g - a.g) * t)}${to(a.b + (b.b - a.b) * t)}`;
}

/** White when it stays readable, otherwise ink darkened until it clears 4.5:1. */
export function textOnStrong(fill: string): string {
  if (contrastRatio(fill, '#FFFFFF') >= 4.5) return '#FFFFFF';
  if (contrastRatio(fill, PASTEL.ink) >= 4.5) return PASTEL.ink;
  for (let t = 0.2; t <= 1; t += 0.1) {
    const next = mixHex(PASTEL.ink, '#000000', t);
    if (contrastRatio(fill, next) >= 4.5) return next;
  }
  return '#000000';
}

export const fonts = {
  display: 'Nunito_800ExtraBold',
  displaySemi: 'Nunito_700Bold',
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodyBold: 'DMSans_700Bold',
  calendar: 'Montserrat_900Black',
  digits: 'Inter_600SemiBold',
} as const;
