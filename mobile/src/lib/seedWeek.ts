import { addDays, format } from 'date-fns';

export type SeedTemplateId =
  | 'training'
  | 'dinner_home'
  | 'dinner_out'
  | 'work_late'
  | 'date_night'
  | 'friends'
  | 'weekend'
  | 'alone_time'
  | 'chores';

export type SeedDayPart = 'morning' | 'late_morning' | 'afternoon' | 'evening' | 'all_day';

export type SeedTemplate = {
  id: SeedTemplateId;
  title: string;
  category: string;
  defaultDayPart: SeedDayPart;
  preferWeekdays?: number[];
};

export const SEED_TEMPLATES: SeedTemplate[] = [
  { id: 'training', title: 'Trening', category: 'other', defaultDayPart: 'afternoon', preferWeekdays: [2, 4] },
  { id: 'dinner_home', title: 'Middag hjemme', category: 'couple', defaultDayPart: 'evening', preferWeekdays: [1, 3, 4] },
  { id: 'dinner_out', title: 'Middag ute', category: 'couple', defaultDayPart: 'evening', preferWeekdays: [5] },
  { id: 'work_late', title: 'Jobb til sent', category: 'work', defaultDayPart: 'evening', preferWeekdays: [1, 2, 3, 4] },
  { id: 'date_night', title: 'Date', category: 'couple', defaultDayPart: 'evening', preferWeekdays: [5, 6] },
  { id: 'friends', title: 'Venner', category: 'social', defaultDayPart: 'evening', preferWeekdays: [6] },
  { id: 'weekend', title: 'Helgetur', category: 'travel', defaultDayPart: 'all_day', preferWeekdays: [6] },
  { id: 'alone_time', title: 'Alenetid', category: 'other', defaultDayPart: 'evening', preferWeekdays: [2, 3] },
  { id: 'chores', title: 'Praktisk / vask', category: 'other', defaultDayPart: 'late_morning', preferWeekdays: [0] },
];

export type SeedPlacement = {
  id: SeedTemplateId;
  date: string;
  dayPart: SeedDayPart;
};

export const SEED_DAY_PARTS: SeedDayPart[] = ['morning', 'late_morning', 'afternoon', 'evening', 'all_day'];

function atNoon(date: Date): Date {
  const next = new Date(date);
  next.setHours(12, 0, 0, 0);
  return next;
}

export function toDateStr(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function upcomingWeekday(from: Date, weekday: number): Date {
  const start = atNoon(from);
  const delta = (weekday - start.getDay() + 7) % 7;
  return addDays(start, delta);
}

export function nextDays(from: Date, count: number): Date[] {
  const start = atNoon(from);
  return Array.from({ length: count }, (_, index) => addDays(start, index));
}

export function defaultDateForTemplate(id: SeedTemplateId, now: Date = new Date()): string {
  const template = SEED_TEMPLATES.find((item) => item.id === id);
  const prefs = template?.preferWeekdays;
  if (prefs?.length) {
    let best: Date | null = null;
    for (const weekday of prefs) {
      const date = upcomingWeekday(now, weekday);
      if (!best || date < best) best = date;
    }
    return toDateStr(best ?? atNoon(now));
  }
  return toDateStr(atNoon(now));
}

export function defaultPlacementFor(id: SeedTemplateId, now: Date = new Date()): SeedPlacement {
  const template = SEED_TEMPLATES.find((item) => item.id === id)!;
  return {
    id,
    date: defaultDateForTemplate(id, now),
    dayPart: template.defaultDayPart,
  };
}

export type SeedEventInput = {
  title: string;
  event_date: string;
  end_date: string;
  day_part: string;
  category: string;
};

export function buildSeedEvents(placements: SeedPlacement[]): SeedEventInput[] {
  const events: SeedEventInput[] = [];
  for (const placement of placements) {
    const template = SEED_TEMPLATES.find((item) => item.id === placement.id);
    if (!template) continue;
    const dayPart = placement.dayPart;
    const weekendBlock = placement.id === 'weekend' && dayPart === 'all_day';
    const endDate = weekendBlock
      ? toDateStr(addDays(new Date(`${placement.date}T12:00:00`), 1))
      : placement.date;
    events.push({
      title: template.title,
      event_date: placement.date,
      end_date: endDate,
      day_part: dayPart,
      category: template.category,
    });
  }
  return events;
}
