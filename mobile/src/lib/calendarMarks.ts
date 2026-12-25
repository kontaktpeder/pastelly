import type { CalendarEvent, HouseholdMember } from '@/lib/types';

export type DisplayEvent = CalendarEvent & {
  isOverlay?: boolean;
  isWorkBlock?: boolean;
  isShiftBlock?: boolean;
  workUrl?: string | null;
  sourceHouseholdId?: string;
  sourceHouseholdName?: string;
  sourceHouseholdKind?: string;
};

export type OverlayEventRow = {
  id: string;
  source_household_id: string;
  source_household_name: string;
  source_household_kind: string;
  event_date: string;
  end_date: string | null;
  day_part: string;
  day_part_start: string | null;
  day_part_end: string | null;
  start_time: string | null;
  end_time: string | null;
  source_member_id: string;
};

export type WorkBlock = {
  id: string;
  title: string;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  comment: string | null;
  work_url: string | null;
};

export type ShiftBlock = {
  id: string;
  member_name: string | null;
  title: string;
  event_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  category: string | null;
};

export const OVERLAY_MARK = {
  soft: 'rgba(2, 18, 238, 0.16)',
  rail: '#0212ee',
  ink: '#0212ee',
} as const;

export const WORK_BLOCK_MARK = {
  soft: 'rgba(237, 185, 0, 0.2)',
  rail: '#edb900',
  ink: '#edb900',
} as const;

export const SHIFT_BLOCK_MARK = {
  soft: 'rgba(25, 155, 215, 0.18)',
  rail: '#199BD7',
  ink: '#199BD7',
} as const;

export const CATEGORY_ORDER: Record<string, number> = {
  important: 0,
  deadline: 1,
  work: 2,
  meeting: 3,
  school: 4,
  client: 5,
  focus: 6,
  admin: 7,
  couple: 8,
  celebration: 9,
  social: 10,
  travel: 11,
  beach: 12,
  breakfast: 13,
  lunch: 14,
  dinner: 15,
  hotel: 16,
  outing: 17,
  activity: 18,
  relaxation: 19,
  shopping: 20,
  practical: 21,
  other: 22,
};

export function overlayToDisplayEvent(row: OverlayEventRow): DisplayEvent {
  const kind = (row.source_household_kind || 'home').toLowerCase();
  return {
    id: row.id,
    household_id: row.source_household_id,
    owner_member_id: row.source_member_id,
    title: row.source_household_name,
    event_date: row.event_date,
    end_date: row.end_date,
    day_part: row.day_part,
    day_part_start: row.day_part_start,
    day_part_end: row.day_part_end,
    start_time: row.start_time,
    end_time: row.end_time,
    visibility_type: 'all_members',
    location: null,
    notes: null,
    category: 'other',
    category_label_override: null,
    hide_from_other_calendars: false,
    isOverlay: true,
    sourceHouseholdId: row.source_household_id,
    sourceHouseholdName: row.source_household_name,
    sourceHouseholdKind: kind,
  };
}

export function workBlockToDisplayEvent(block: WorkBlock, householdId: string): DisplayEvent {
  return {
    id: `work:${block.id}`,
    household_id: householdId,
    owner_member_id: '',
    title: block.title,
    event_date: block.event_date,
    end_date: null,
    day_part: 'afternoon',
    day_part_start: null,
    day_part_end: null,
    start_time: block.start_time,
    end_time: block.end_time,
    visibility_type: 'all_members',
    location: block.location,
    notes: block.comment,
    category: 'other',
    category_label_override: null,
    hide_from_other_calendars: true,
    isWorkBlock: true,
    workUrl: block.work_url,
  };
}

export function shiftToDisplayEvent(block: ShiftBlock, householdId: string): DisplayEvent {
  const notes = [block.member_name, block.category].filter(Boolean).join(' · ') || null;
  return {
    id: `planday:${block.id}`,
    household_id: householdId,
    owner_member_id: '',
    title: block.title,
    event_date: block.event_date,
    end_date: block.end_date,
    day_part: 'afternoon',
    day_part_start: null,
    day_part_end: null,
    start_time: block.start_time,
    end_time: block.end_time,
    visibility_type: 'all_members',
    location: block.location,
    notes,
    category: 'other',
    category_label_override: null,
    hide_from_other_calendars: true,
    isShiftBlock: true,
  };
}

export function mergeById(events: DisplayEvent[], extra: DisplayEvent[]): DisplayEvent[] {
  const ids = new Set(events.map((event) => event.id));
  return [...events, ...extra.filter((event) => !ids.has(event.id))];
}

function addCalendarDaysYmd(ymd: string, days: number): string {
  const [year, month, day] = ymd.split('-').map(Number);
  const next = new Date(year, (month || 1) - 1, (day || 1) + days);
  const yyyy = next.getFullYear();
  const mm = String(next.getMonth() + 1).padStart(2, '0');
  const dd = String(next.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function buildEventsByDate(events: DisplayEvent[]): Record<string, DisplayEvent[]> {
  const map: Record<string, DisplayEvent[]> = {};
  events.forEach((event) => {
    const start = event.event_date;
    const end = event.end_date || event.event_date;
    let current = start;
    let guard = 0;
    while (current <= end && guard < 400) {
      if (!map[current]) map[current] = [];
      map[current].push(event);
      current = addCalendarDaysYmd(current, 1);
      guard += 1;
    }
  });
  return map;
}

export function eventsOverlappingMonth(events: DisplayEvent[], year: number, month: number): DisplayEvent[] {
  const monthStart = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month + 1, 0).getDate();
  const monthEnd = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return events.filter((event) => {
    const end = event.end_date || event.event_date;
    return event.event_date <= monthEnd && end >= monthStart;
  });
}

export function isReadOnlyMark(event: DisplayEvent): boolean {
  return !!(event.isOverlay || event.isWorkBlock || event.isShiftBlock);
}

export function memberForEvent(members: HouseholdMember[], event: DisplayEvent): HouseholdMember | undefined {
  if (isReadOnlyMark(event)) return undefined;
  return members.find((member) => member.id === event.owner_member_id);
}
