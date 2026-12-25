import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { nb } from 'date-fns/locale';

export const WEEK_STARTS_ON = 1 as const;

export function formatYmd(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function ymdToDate(ymd: string): Date {
  const [year, month, day] = ymd.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function monthGrid(date: Date): Date[] {
  const start = startOfWeek(startOfMonth(date), { weekStartsOn: WEEK_STARTS_ON });
  return eachDayOfInterval({ start, end: addDays(start, 41) });
}

export function monthRange(date: Date): { start: string; end: string } {
  return {
    start: formatYmd(startOfMonth(date)),
    end: formatYmd(endOfMonth(date)),
  };
}

export function shiftMonth(date: Date, delta: number): Date {
  const next = addMonths(startOfMonth(date), delta);
  const day = Math.min(date.getDate(), endOfMonth(next).getDate());
  return new Date(next.getFullYear(), next.getMonth(), day);
}

export function monthTitle(date: Date): string {
  return format(date, 'LLLL', { locale: nb });
}

export function weekdayLabels(): string[] {
  const monday = startOfWeek(new Date(), { weekStartsOn: WEEK_STARTS_ON });
  return Array.from({ length: 7 }, (_, index) => format(addDays(monday, index), 'EEEEEE', { locale: nb }));
}

export function longDayLabel(date: Date): string {
  return format(date, 'EEEE d. MMMM', { locale: nb });
}

export function eventOccursOn(
  event: { event_date: string; end_date: string | null },
  ymd: string,
): boolean {
  const end = event.end_date || event.event_date;
  return event.event_date <= ymd && end >= ymd;
}

export function dayPartFromTime(time: string | null): string {
  if (!time) return 'morning';
  const hour = Number(time.split(':')[0]);
  if (Number.isNaN(hour)) return 'afternoon';
  if (hour < 6) return 'night';
  if (hour < 9) return 'morning';
  if (hour < 12) return 'late_morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

export const DAY_PART_LABELS: Record<string, string> = {
  morning: 'Morgen',
  late_morning: 'Formiddag',
  afternoon: 'Ettermiddag',
  evening: 'Kveld',
  night: 'Natt',
  full_diem: 'Hele døgnet',
  all_day: 'Hele dagen',
};

export function eventTimeLabel(event: {
  start_time: string | null;
  end_time: string | null;
  day_part: string;
  day_part_start: string | null;
}): string {
  if (event.start_time) {
    const start = event.start_time.slice(0, 5);
    const end = event.end_time ? event.end_time.slice(0, 5) : null;
    return end ? `${start}–${end}` : start;
  }
  const part = event.day_part_start || event.day_part;
  return DAY_PART_LABELS[part] ?? 'Hele dagen';
}
