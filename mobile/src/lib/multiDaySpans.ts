import { formatYmd } from '@/lib/dates';
import type { DisplayEvent } from '@/lib/calendarMarks';

export type SpanSegment = {
  event: DisplayEvent;
  lane: number;
  isStart: boolean;
  isEnd: boolean;
};

export const MAX_SPAN_LANES = 3;

export function isMultiDayEvent(event: { event_date: string; end_date: string | null }): boolean {
  return !!event.end_date && event.end_date > event.event_date;
}

export function buildSpanSegmentsByDate(
  days: Date[],
  eventsByDate: Record<string, DisplayEvent[]>,
  neighbourEventsByDate?: Record<string, DisplayEvent[]>,
): Map<string, SpanSegment[]> {
  const byId = new Map<string, DisplayEvent>();
  for (const day of days) {
    const dateStr = formatYmd(day);
    const list = eventsByDate[dateStr] || neighbourEventsByDate?.[dateStr] || [];
    for (const event of list) {
      if (isMultiDayEvent(event)) byId.set(event.id, event);
    }
  }

  const multiEvents = [...byId.values()].sort((a, b) => {
    if (a.event_date !== b.event_date) return a.event_date.localeCompare(b.event_date);
    const aEnd = a.end_date || a.event_date;
    const bEnd = b.end_date || b.event_date;
    const aLen = aEnd.localeCompare(a.event_date);
    const bLen = bEnd.localeCompare(b.event_date);
    if (aLen !== bLen) return bLen - aLen;
    return a.id.localeCompare(b.id);
  });

  const result = new Map<string, SpanSegment[]>();
  for (const day of days) {
    result.set(formatYmd(day), []);
  }

  for (let week = 0; week < days.length; week += 7) {
    const weekDays = days.slice(week, week + 7);
    if (weekDays.length === 0) continue;
    const weekStart = formatYmd(weekDays[0]);
    const weekEnd = formatYmd(weekDays[weekDays.length - 1]);
    const overlapping = multiEvents.filter((event) => {
      const end = event.end_date || event.event_date;
      return event.event_date <= weekEnd && end >= weekStart;
    });
    const laneEndDate: (string | null)[] = [];

    for (const event of overlapping) {
      const start = event.event_date;
      const end = event.end_date || event.event_date;
      const segStart = start > weekStart ? start : weekStart;
      const segEnd = end < weekEnd ? end : weekEnd;

      let lane = 0;
      while (lane < MAX_SPAN_LANES) {
        const occupiedUntil = laneEndDate[lane];
        if (!occupiedUntil || occupiedUntil < segStart) break;
        lane += 1;
      }
      if (lane >= MAX_SPAN_LANES) continue;
      laneEndDate[lane] = segEnd;

      for (const day of weekDays) {
        const dateStr = formatYmd(day);
        if (dateStr < segStart || dateStr > segEnd) continue;
        result.get(dateStr)!.push({
          event,
          lane,
          isStart: dateStr === start,
          isEnd: dateStr === end,
        });
      }
    }
  }

  return result;
}

export function maxSpanLane(segments: SpanSegment[]): number {
  if (segments.length === 0) return -1;
  return Math.max(...segments.map((segment) => segment.lane));
}
