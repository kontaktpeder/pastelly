import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { DisplayEvent } from '@/hooks/useOverlayEvents';

/** Planday’s own blue. */
export const SHIFT_BLOCK_MARK = {
  soft: 'rgba(25, 155, 215, 0.18)',
  rail: '#199BD7',
  ink: '#199BD7',
  onFill: '#FFFFFF',
} as const;

type ShiftBlock = {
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

function shiftToDisplayEvent(block: ShiftBlock, householdId: string): DisplayEvent {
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
    priority: 'normal',
    created_at: '',
    updated_at: '',
    hide_from_other_calendars: true,
    isShiftBlock: true,
  };
}

export function usePlandayShifts(
  householdId: string | undefined,
  startDate: string | undefined,
  endDate: string | undefined,
) {
  return useQuery({
    queryKey: ['planday-shifts', householdId, startDate, endDate],
    enabled: !!householdId && !!startDate && !!endDate,
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('planday-shifts', {
        body: { op: 'list', household_id: householdId, from: startDate, to: endDate },
      });
      if (error || !data || !Array.isArray(data.blocks)) return [];
      return (data.blocks as ShiftBlock[]).map((block) => shiftToDisplayEvent(block, householdId!));
    },
  });
}
