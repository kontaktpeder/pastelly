import { format, differenceInCalendarDays } from 'date-fns';
import { nb } from 'date-fns/locale';
import { DAY_PART_LABELS } from '@/lib/dates';
import { isMultiDayEvent } from '@/lib/multiDaySpans';
import type { DisplayEvent } from '@/lib/calendarMarks';

export function sheetTimeLines(event: DisplayEvent): { primary: string; secondary: string | null; clock: boolean } {
  if (event.start_time) {
    return {
      primary: event.start_time.slice(0, 5),
      secondary: event.end_time ? event.end_time.slice(0, 5) : null,
      clock: true,
    };
  }
  const part = event.day_part_start || event.day_part;
  return { primary: DAY_PART_LABELS[part] ?? 'Hele dagen', secondary: null, clock: false };
}

function dayLabel(ymd: string): string {
  return format(new Date(`${ymd}T12:00:00`), 'd. MMM', { locale: nb });
}

export function stayLabel(event: DisplayEvent): string | null {
  const end = event.end_date || event.event_date;
  const startTime = event.start_time?.slice(0, 5);
  const endTime = event.end_time?.slice(0, 5);
  if (event.category === 'hotel') {
    return `Innsjekk ${dayLabel(event.event_date)}${startTime ? ` ${startTime}` : ''} · Utsjekk ${dayLabel(end)}${endTime ? ` ${endTime}` : ''}`;
  }
  if (!isMultiDayEvent(event)) return null;
  return `Første dag ${dayLabel(event.event_date)} · Siste dag ${dayLabel(end)}`;
}

export function multiDayLabel(event: DisplayEvent): string | null {
  const stay = stayLabel(event);
  if (stay) return stay;
  if (!isMultiDayEvent(event) || !event.end_date) return null;
  const start = new Date(`${event.event_date}T12:00:00`);
  const end = new Date(`${event.end_date}T12:00:00`);
  const days = differenceInCalendarDays(end, start) + 1;
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  const range = sameMonth
    ? `${format(start, 'd.', { locale: nb })}–${format(end, 'd. MMM', { locale: nb })}`
    : `${format(start, 'd. MMM', { locale: nb })}–${format(end, 'd. MMM', { locale: nb })}`;
  return `${range} · ${days} dager`;
}

export function dayEventDetail(event: DisplayEvent): string | null {
  const stay = stayLabel(event);
  if (stay) return stay;
  return multiDayLabel(event);
}

export function addressLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;
  if (!/^https?:\/\//i.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    const query = url.searchParams.get('q') || url.searchParams.get('query') || url.searchParams.get('daddr');
    if (query) return query;
  } catch {
    /* keep the trimmed text */
  }
  return trimmed.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
}

