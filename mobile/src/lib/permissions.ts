import type { CalendarEvent } from '@/lib/types';

export function canEditEvent(
  event: Pick<CalendarEvent, 'owner_member_id' | 'visibility_type'>,
  currentMemberId: string,
  calendarKind: string | null | undefined,
): boolean {
  if (event.owner_member_id === currentMemberId) return true;
  if ((calendarKind ?? 'home').toLowerCase() !== 'home') return false;
  return (event.visibility_type ?? 'all_members').toLowerCase() !== 'private';
}
