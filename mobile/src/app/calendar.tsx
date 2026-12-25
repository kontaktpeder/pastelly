import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { addMonths, endOfMonth, startOfMonth } from 'date-fns';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalendarSwitcherButton, CalendarSwitcherMenu } from '@/components/calendar/CalendarSwitcher';
import { DaySheet } from '@/components/calendar/DaySheet';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { MonthHeader } from '@/components/calendar/MonthHeader';
import { SeedWeekSheet } from '@/components/calendar/SeedWeekSheet';
import { YearMonthPicker } from '@/components/calendar/YearMonthPicker';
import { useApp } from '@/context/AppProvider';
import { adjacentCalendarId, resolveCalendarKind } from '@/lib/calendarStack';
import {
  buildEventsByDate,
  eventsOverlappingMonth,
  isReadOnlyMark,
  mergeById,
  overlayToDisplayEvent,
  shiftToDisplayEvent,
  workBlockToDisplayEvent,
  type DisplayEvent,
  type OverlayEventRow,
  type ShiftBlock,
  type WorkBlock,
} from '@/lib/calendarMarks';
import { formatYmd, monthGrid, weekdayLabels } from '@/lib/dates';
import { monthAccent, PASTEL, sundayAccent, fonts, withAlpha } from '@/lib/theme';
import { supabase } from '@/lib/supabase';
import type { CalendarEvent } from '@/lib/types';

const STACK_COMMIT_PX = 64;

function rangeAround(date: Date): { start: string; end: string } {
  return {
    start: formatYmd(startOfMonth(addMonths(date, -1))),
    end: formatYmd(endOfMonth(addMonths(date, 1))),
  };
}

async function fetchHouseholdEvents(householdId: string, start: string, end: string): Promise<DisplayEvent[]> {
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('household_id', householdId)
    .lte('event_date', end)
    .or(`end_date.gte.${start},end_date.is.null`)
    .order('event_date')
    .order('start_time');
  if (error) throw error;
  return ((data ?? []) as CalendarEvent[]).filter((event) => (event.end_date || event.event_date) >= start);
}

export default function CalendarScreen() {
  const { user, household, currentMember, members, memberships, setActiveHouseholdId } = useApp();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const [cursor, setCursor] = useState(() => new Date());
  const [eventsHidden, setEventsHidden] = useState(true);
  const [day, setDay] = useState<Date | null>(null);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [seedOpen, setSeedOpen] = useState(false);
  const range = rangeAround(cursor);
  const eventsQuery = useQuery({
    queryKey: ['events', household?.id, range.start, range.end],
    enabled: !!household?.id,
    queryFn: () => fetchHouseholdEvents(household!.id, range.start, range.end),
  });

  const overlayQuery = useQuery({
    queryKey: ['overlay-events', household?.id, range.start, range.end],
    enabled: !!household?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_overlay_events_for_household', {
        p_household_id: household!.id,
        p_start_date: range.start,
        p_end_date: range.end,
      });
      if (error) throw error;
      return ((data ?? []) as OverlayEventRow[]).map(overlayToDisplayEvent);
    },
  });

  const workLinkQuery = useQuery({
    queryKey: ['work-org-link', household?.id],
    enabled: !!household?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('households')
        .select('work_organization_id')
        .eq('id', household!.id)
        .maybeSingle();
      if (error) throw error;
      return (data?.work_organization_id as string | null) ?? null;
    },
  });

  const workQuery = useQuery({
    queryKey: ['work-schedule', household?.id, range.start, range.end],
    enabled: !!household?.id && !!workLinkQuery.data,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('work-schedule', {
        body: { household_id: household!.id, from: range.start, to: range.end },
      });
      if (error) throw error;
      if (data?.error) throw new Error(String(data.error));
      return ((data?.blocks ?? []) as WorkBlock[]).map((block) => workBlockToDisplayEvent(block, household!.id));
    },
  });

  const shiftQuery = useQuery({
    queryKey: ['planday-shifts', household?.id, range.start, range.end],
    enabled: !!household?.id,
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('planday-shifts', {
        body: { op: 'list', household_id: household!.id, from: range.start, to: range.end },
      });
      if (error || !data || !Array.isArray(data.blocks)) return [];
      return (data.blocks as ShiftBlock[]).map((block) => shiftToDisplayEvent(block, household!.id));
    },
  });

  const hasEventsQuery = useQuery({
    queryKey: ['household-has-events', household?.id],
    enabled: !!household?.id,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('events').select('id').eq('household_id', household!.id).limit(1);
      if (error) throw error;
      return (data?.length ?? 0) > 0;
    },
  });

  const merged = useMemo(() => {
    const local = eventsQuery.data ?? [];
    const overlays = overlayQuery.data ?? [];
    const work = workLinkQuery.data ? (workQuery.data ?? []) : [];
    const shifts = shiftQuery.data ?? [];
    return mergeById(mergeById(mergeById(local, overlays), work), shifts);
  }, [eventsQuery.data, overlayQuery.data, workLinkQuery.data, workQuery.data, shiftQuery.data]);

  const accent = monthAccent(cursor);
  const days = useMemo(() => monthGrid(cursor), [cursor]);
  const today = formatYmd(new Date());
  const eventsByDate = useMemo(
    () => buildEventsByDate(eventsOverlappingMonth(merged, cursor.getFullYear(), cursor.getMonth())),
    [merged, cursor],
  );
  const neighbourEventsByDate = useMemo(() => {
    const prev = addMonths(cursor, -1);
    const next = addMonths(cursor, 1);
    return {
      ...buildEventsByDate(eventsOverlappingMonth(merged, prev.getFullYear(), prev.getMonth())),
      ...buildEventsByDate(eventsOverlappingMonth(merged, next.getFullYear(), next.getMonth())),
    };
  }, [merged, cursor]);

  const shiftMonthBy = useCallback((delta: number) => {
    void Haptics.selectionAsync();
    setCursor((value) => addMonths(startOfMonth(value), delta));
  }, []);

  const shiftCalendar = useCallback(
    (direction: 1 | -1) => {
      if (!household || memberships.length < 2) return;
      const nextId = adjacentCalendarId(memberships, household.id, direction);
      if (!nextId) return;
      void Haptics.selectionAsync();
      setActiveHouseholdId(nextId);
    },
    [household, memberships, setActiveHouseholdId],
  );

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          Math.abs(gesture.dx) > 16 || Math.abs(gesture.dy) > 16,
        onPanResponderRelease: (_event, gesture) => {
          const horizontal = Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.1;
          if (horizontal && Math.abs(gesture.dx) >= 48) {
            shiftMonthBy(gesture.dx < 0 ? 1 : -1);
            return;
          }
          if (Math.abs(gesture.dy) >= STACK_COMMIT_PX && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.1) {
            shiftCalendar(gesture.dy < 0 ? 1 : -1);
          }
        },
      }),
    [shiftCalendar, shiftMonthBy],
  );

  if (!user) return <Redirect href="/auth" />;
  if (!household || !currentMember) return <Redirect href="/" />;

  const dayEvents = day ? (eventsByDate[formatYmd(day)] || neighbourEventsByDate[formatYmd(day)] || []) : [];
  const marksReady = !eventsQuery.isLoading;

  const canSeedWeek =
    resolveCalendarKind(household) === 'home' && hasEventsQuery.isSuccess && hasEventsQuery.data === false;

  const openDay = (date: Date) => {
    void Haptics.selectionAsync();
    if (date.getMonth() !== cursor.getMonth() || date.getFullYear() !== cursor.getFullYear()) {
      setCursor(date);
    }
    setDay(date);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: PASTEL.calendarPaper }]}>
      <View style={styles.shell} {...pan.panHandlers}>
        <View style={styles.switcherAnchor}>
          <CalendarSwitcherButton household={household} onPress={() => setSwitcherOpen((value) => !value)} />
        </View>

        <MonthHeader
          date={cursor}
          width={width}
          color={accent}
          paper={PASTEL.calendarPaper}
          onPress={() => setPickerOpen(true)}
        />

        <View style={styles.weekdays}>
          {weekdayLabels().map((label, index) => (
            <Text
              key={label}
              style={[styles.weekday, { color: index === 6 ? sundayAccent(cursor.getMonth()) : accent }]}
            >
              {label}
            </Text>
          ))}
        </View>

        {!marksReady ? (
          <ActivityIndicator color={accent} style={{ marginTop: 24 }} />
        ) : (
          <MonthGrid
            monthDate={cursor}
            days={days}
            eventsByDate={eventsByDate}
            neighbourEventsByDate={neighbourEventsByDate}
            members={members}
            accent={accent}
            marksVisible={!eventsHidden}
            todayKey={today}
            onPressDay={openDay}
            onLongPressDay={(date) => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              if (date.getMonth() !== cursor.getMonth()) setCursor(date);
              router.push({ pathname: '/event/new', params: { date: formatYmd(date) } });
            }}
          />
        )}

        <View style={styles.footer}>
          <Pressable
            onPress={() => setEventsHidden((value) => !value)}
            style={[styles.pill, { backgroundColor: withAlpha(accent, 0.16) }]}
          >
            <Text style={[styles.pillLabel, { color: accent }]}>
              {eventsHidden ? 'Vis aktiviteter' : 'Skjul aktiviteter'}
            </Text>
          </Pressable>
        </View>
      </View>

      {switcherOpen ? (
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setSwitcherOpen(false)}>
          <CalendarSwitcherMenu
            household={household}
            memberships={memberships}
            onSelect={setActiveHouseholdId}
            onOpenSettings={(householdId) => {
              setActiveHouseholdId(householdId);
              router.push('/profile');
            }}
            onOpenAccount={() => router.push('/profile')}
            onClose={() => setSwitcherOpen(false)}
          />
        </Pressable>
      ) : null}

      {pickerOpen ? (
        <YearMonthPicker
          year={cursor.getFullYear()}
          month={cursor.getMonth()}
          onJumpToMonth={(date) => setCursor(date)}
          onClose={() => setPickerOpen(false)}
        />
      ) : null}

      <DaySheet
        date={day}
        events={dayEvents}
        members={members}
        canSeedWeek={canSeedWeek}
        onClose={() => setDay(null)}
        onPickEvent={(event) => {
          if (isReadOnlyMark(event)) return;
          setDay(null);
          router.push(`/event/${event.id}`);
        }}
        onCreate={() => {
          const date = day ? formatYmd(day) : formatYmd(new Date());
          setDay(null);
          router.push({ pathname: '/event/new', params: { date } });
        }}
        onImport={() => {
          const date = day ? formatYmd(day) : formatYmd(new Date());
          setDay(null);
          router.push({ pathname: '/event/import', params: { date } });
        }}
        onSeedWeek={() => {
          setDay(null);
          setSeedOpen(true);
        }}
      />

      <SeedWeekSheet
        key={seedOpen ? 'seed-open' : 'seed-closed'}
        visible={seedOpen}
        householdId={household.id}
        onClose={() => setSeedOpen(false)}
        onCreated={() => {
          setSeedOpen(false);
          void queryClient.invalidateQueries({ queryKey: ['events'] });
          void queryClient.invalidateQueries({ queryKey: ['household-has-events'] });
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  shell: { flex: 1 },
  switcherAnchor: {
    position: 'absolute',
    top: 4,
    right: 12,
    zIndex: 5,
  },
  weekdays: { flexDirection: 'row', height: 32, alignItems: 'center' },
  weekday: { flex: 1, textAlign: 'center', fontFamily: fonts.calendar, fontSize: 13, textTransform: 'uppercase' },
  footer: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, alignItems: 'center' },
  pill: { minHeight: 36, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center' },
  pillLabel: { fontFamily: fonts.bodyBold, fontSize: 14 },
});
