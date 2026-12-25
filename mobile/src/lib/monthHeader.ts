import { format } from 'date-fns';
import { nb } from 'date-fns/locale';

const MONTH_DOT_GAP_EM: Record<string, number> = {
  jan: 0.08,
  feb: 0.1,
  aug: 0.04,
  sep: 0.07,
  sept: 0.07,
  okt: 0.1,
  oct: 0.1,
  nov: 0.08,
  des: 0.1,
  dec: 0.1,
};

export const HEADER_YEAR_COL_PX = 36;
export const HEADER_YEAR_STACK_RATIO = 0.96;
export const HEADER_BAND_PX = 7.75 * 16;
const MONTH_CHAR_EM = 0.58;
const HEADER_H_CHROME_PX = 12 + 56 + HEADER_YEAR_COL_PX + 10;

export function formatMonthHeaderLabel(date: Date): { label: string; showDot: boolean; dotGapEm: number } {
  const full = format(date, 'MMMM', { locale: nb });
  if (full.length <= 5) return { label: full, showDot: false, dotGapEm: 0 };
  const label = format(date, 'MMM', { locale: nb }).replace(/\.+$/u, '');
  const key = label.trim().toLowerCase();
  return { label, showDot: true, dotGapEm: MONTH_DOT_GAP_EM[key] ?? 0.1 };
}

export function monthHeaderFontPx(label: string, showDot: boolean, pageWidth: number): number {
  const availW = Math.max((pageWidth || 320) - HEADER_H_CHROME_PX, 80);
  const availH = HEADER_BAND_PX - 16;
  const units = label.length + (showDot ? 0.4 : 0);
  let px = (availW * 0.96) / (units * MONTH_CHAR_EM);
  px = Math.min(px, availH * 0.92);
  return Math.max(22, Math.min(px, 88));
}
