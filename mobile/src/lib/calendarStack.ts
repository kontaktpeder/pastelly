import type { CalendarMembership } from '@/lib/types';

export function resolveCalendarKind(source: { kind?: string | null } | string | null | undefined): 'home' | 'work' {
  const raw = typeof source === 'string' ? source : source?.kind ?? '';
  const kind = raw.toLowerCase().trim();
  if (kind === 'work' || kind === 'jobb') return 'work';
  return 'home';
}

export function calendarKindLabel(source: { kind?: string | null } | string | null | undefined): string {
  return resolveCalendarKind(source) === 'work' ? 'Jobb' : 'Hjem';
}

export function sortCalendarMemberships(memberships: CalendarMembership[]): CalendarMembership[] {
  return [...memberships].sort((a, b) => {
    const aKind = resolveCalendarKind(a.household) === 'home' ? 0 : 1;
    const bKind = resolveCalendarKind(b.household) === 'home' ? 0 : 1;
    if (aKind !== bKind) return aKind - bKind;
    return (a.created_at ?? '').localeCompare(b.created_at ?? '');
  });
}

export function adjacentCalendarId(
  memberships: CalendarMembership[],
  currentId: string,
  direction: 1 | -1,
): string | null {
  const ordered = sortCalendarMemberships(memberships);
  const index = ordered.findIndex((membership) => membership.household_id === currentId);
  if (index < 0) return null;
  return ordered[index + direction]?.household_id ?? null;
}
