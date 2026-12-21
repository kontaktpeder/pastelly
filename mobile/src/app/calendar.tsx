import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Field, PrimaryButton } from '@/components/ui';
import { useApp } from '@/context/AppProvider';
import { categoryLabel, categoryMark } from '@/lib/categories';
import {
  eventOccursOn,
  eventTimeLabel,
  formatYmd,
  longDayLabel,
  monthGrid,
  monthRange,
  monthTitle,
  shiftMonth,
  weekdayLabels,
} from '@/lib/dates';
import { memberColor, monthAccent, PASTEL, sundayAccent, fonts, withAlpha } from '@/lib/theme';
import { supabase } from '@/lib/supabase';
import type { CalendarEvent, ListItem } from '@/lib/types';

export default function CalendarScreen() {
  const { user, household, currentMember, members, memberships, setActiveHouseholdId } = useApp();
  const queryClient = useQueryClient();
  const [cursor, setCursor] = useState(() => new Date());
  const [eventsHidden, setEventsHidden] = useState(true);
  const [day, setDay] = useState<Date | null>(null);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [listTitle, setListTitle] = useState('');

  const range = monthRange(cursor);
  const eventsQuery = useQuery({
    queryKey: ['events', household?.id, range.start, range.end],
    enabled: !!household?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('household_id', household!.id)
        .lte('event_date', range.end)
        .or(`end_date.gte.${range.start},end_date.is.null`)
        .order('event_date')
        .order('start_time');
      if (error) throw error;
      return ((data ?? []) as CalendarEvent[]).filter((event) => (event.end_date || event.event_date) >= range.start);
    },
  });

  const dayKey = day ? formatYmd(day) : '';
  const listQuery = useQuery({
    queryKey: ['listItems', household?.id, dayKey],
    enabled: !!household?.id && !!dayKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('list_items')
        .select('*')
        .eq('household_id', household!.id)
        .eq('item_date', dayKey)
        .order('sort_order')
        .order('created_at');
      if (error) throw error;
      return (data ?? []) as ListItem[];
    },
  });

  const events = eventsQuery.data ?? [];
  const accent = monthAccent(cursor);
  const days = useMemo(() => monthGrid(cursor), [cursor]);
  const today = formatYmd(new Date());

  if (!user) return <Redirect href="/auth" />;
  if (!household || !currentMember) return <Redirect href="/" />;

  const dayEvents = day ? events.filter((event) => eventOccursOn(event, formatYmd(day))) : [];

  const addListItem = async () => {
    if (!listTitle.trim() || !day) return;
    const { error } = await supabase.from('list_items').insert({
      household_id: household.id,
      item_date: formatYmd(day),
      title: listTitle.trim(),
      owner_member_id: currentMember.id,
    });
    if (!error) {
      setListTitle('');
      await queryClient.invalidateQueries({ queryKey: ['listItems'] });
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: PASTEL.calendarPaper }]}>
      <View style={styles.top}>
        <Pressable onPress={() => setSwitcherOpen(true)} style={styles.calendarChip}>
          <Text style={styles.calendarName}>{household.name}</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/profile')}
          style={[styles.avatar, { backgroundColor: memberColor(currentMember.color_token) }]}
        >
          <Text style={styles.avatarLabel}>{currentMember.display_name.slice(0, 1).toUpperCase()}</Text>
        </Pressable>
      </View>

      <View style={styles.monthRow}>
        <Pressable onPress={() => setCursor((value) => shiftMonth(value, -1))} style={styles.navBtn}>
          <Text style={[styles.navLabel, { color: accent }]}>‹</Text>
        </Pressable>
        <Pressable onPress={() => setCursor(new Date())} style={{ flex: 1 }}>
          <Text style={[styles.month, { color: accent }]}>{monthTitle(cursor)}</Text>
          <Text style={[styles.year, { color: accent }]}>{cursor.getFullYear()}</Text>
        </Pressable>
        <Pressable onPress={() => setCursor((value) => shiftMonth(value, 1))} style={styles.navBtn}>
          <Text style={[styles.navLabel, { color: accent }]}>›</Text>
        </Pressable>
      </View>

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

      {eventsQuery.isLoading ? (
        <ActivityIndicator color={accent} style={{ marginTop: 24 }} />
      ) : (
        <View style={styles.grid}>
          {days.map((date) => {
            const key = formatYmd(date);
            const inMonth = date.getMonth() === cursor.getMonth();
            const marks = events.filter((event) => eventOccursOn(event, key));
            return (
              <Pressable
                key={key}
                onPress={() => {
                  void Haptics.selectionAsync();
                  if (!inMonth) setCursor(date);
                  setDay(date);
                }}
                onLongPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push({ pathname: '/event/new', params: { date: key } });
                }}
                style={styles.cell}
              >
                <View style={[styles.dayNum, key === today && { borderColor: accent, borderWidth: 2 }]}>
                  <Text style={[styles.dayText, { color: inMonth ? PASTEL.ink : withAlpha(accent, 0.35) }]}>
                    {date.getDate()}
                  </Text>
                </View>
                {!eventsHidden ? (
                  <View style={styles.marks}>
                    {marks.slice(0, 3).map((event) => (
                      <Text key={event.id} style={[styles.mark, { color: accent }]} numberOfLines={1}>
                        {categoryMark(event.category)}
                      </Text>
                    ))}
                    {marks.length > 3 ? <Text style={styles.more}>+{marks.length - 3}</Text> : null}
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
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
        <Pressable
          onPress={() => router.push({ pathname: '/event/new', params: { date: formatYmd(day ?? new Date()) } })}
          style={[styles.add, { backgroundColor: accent }]}
        >
          <Text style={styles.addLabel}>+</Text>
        </Pressable>
      </View>

      <Modal visible={!!day} animationType="slide" transparent onRequestClose={() => setDay(null)}>
        <Pressable style={styles.backdrop} onPress={() => setDay(null)} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>{day ? longDayLabel(day) : ''}</Text>
          <ScrollView contentContainerStyle={{ gap: 8, paddingBottom: 24 }}>
            {dayEvents.length === 0 ? (
              <Text style={styles.empty}>Ingen aktiviteter denne dagen.</Text>
            ) : (
              dayEvents.map((event) => (
                <Pressable
                  key={event.id}
                  onPress={() => {
                    setDay(null);
                    router.push(`/event/${event.id}`);
                  }}
                  style={styles.eventRow}
                >
                  <Text style={styles.eventTime}>{eventTimeLabel(event)}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.eventTitle}>{event.title}</Text>
                    <Text style={styles.eventMeta}>
                      {categoryLabel(event.category, event.category_label_override)}
                      {members.find((member) => member.id === event.owner_member_id)?.display_name
                        ? ` · ${members.find((member) => member.id === event.owner_member_id)?.display_name}`
                        : ''}
                    </Text>
                  </View>
                </Pressable>
              ))
            )}
            <Text style={styles.listHead}>Liste</Text>
            {(listQuery.data ?? []).map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  void supabase
                    .from('list_items')
                    .update({ is_checked: !item.is_checked })
                    .eq('id', item.id)
                    .then(() => queryClient.invalidateQueries({ queryKey: ['listItems'] }));
                }}
                style={styles.listRow}
              >
                <Text style={styles.check}>{item.is_checked ? '☑' : '☐'}</Text>
                <Text style={[styles.listTitle, item.is_checked && styles.checked]}>{item.title}</Text>
              </Pressable>
            ))}
            <Field value={listTitle} onChangeText={setListTitle} placeholder="Ny ting på listen" onSubmitEditing={() => void addListItem()} />
            <PrimaryButton
              label="Ny aktivitet"
              onPress={() => {
                const date = day ? formatYmd(day) : formatYmd(new Date());
                setDay(null);
                router.push({ pathname: '/event/new', params: { date } });
              }}
            />
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={switcherOpen} animationType="fade" transparent onRequestClose={() => setSwitcherOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setSwitcherOpen(false)} />
        <View style={styles.switcher}>
          {memberships.map((membership) => (
            <Pressable
              key={membership.household_id}
              onPress={() => {
                setActiveHouseholdId(membership.household_id);
                setSwitcherOpen(false);
              }}
              style={styles.switchRow}
            >
              <Text style={styles.eventTitle}>{membership.household.name}</Text>
              <Text style={styles.eventMeta}>{membership.household.kind === 'work' ? 'Jobb' : 'Hjem'}</Text>
            </Pressable>
          ))}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  top: {
    paddingHorizontal: 16,
    paddingTop: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calendarChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  calendarName: { fontFamily: fonts.bodyBold, color: PASTEL.ink },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarLabel: { fontFamily: fonts.bodyBold, color: '#fff' },
  monthRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 8 },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navLabel: { fontSize: 32, lineHeight: 36 },
  month: { fontFamily: fonts.calendar, fontSize: 34, textTransform: 'capitalize', textAlign: 'center' },
  year: { fontFamily: fonts.calendar, fontSize: 16, textAlign: 'center', marginTop: -2 },
  weekdays: { flexDirection: 'row', paddingHorizontal: 6, paddingTop: 8 },
  weekday: { flex: 1, textAlign: 'center', fontFamily: fonts.calendar, fontSize: 12, textTransform: 'uppercase' },
  grid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 6, paddingTop: 4 },
  cell: { width: '14.285%', height: '16.2%', alignItems: 'center', paddingTop: 4 },
  dayNum: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontFamily: fonts.digits, fontSize: 15 },
  marks: { flexDirection: 'row', gap: 1, marginTop: 1 },
  mark: { fontSize: 10 },
  more: { fontFamily: fonts.body, fontSize: 9, color: PASTEL.muted },
  footer: { paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pill: { minHeight: 40, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center' },
  pillLabel: { fontFamily: fonts.bodyBold, fontSize: 14 },
  add: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  addLabel: { color: '#fff', fontSize: 30, lineHeight: 32 },
  backdrop: { flex: 1, backgroundColor: 'rgba(58,42,56,0.28)' },
  sheet: {
    maxHeight: '78%',
    backgroundColor: PASTEL.paper,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    gap: 12,
  },
  sheetTitle: { fontFamily: fonts.display, fontSize: 24, color: PASTEL.ink, textTransform: 'capitalize' },
  empty: { fontFamily: fonts.body, color: PASTEL.muted },
  eventRow: { flexDirection: 'row', gap: 12, paddingVertical: 8 },
  eventTime: { width: 84, fontFamily: fonts.bodyMedium, color: PASTEL.muted, fontSize: 13 },
  eventTitle: { fontFamily: fonts.bodyBold, color: PASTEL.ink, fontSize: 16 },
  eventMeta: { fontFamily: fonts.body, color: PASTEL.muted, fontSize: 13 },
  listHead: { marginTop: 8, fontFamily: fonts.displaySemi, fontSize: 18, color: PASTEL.ink },
  listRow: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 4 },
  check: { fontSize: 18 },
  listTitle: { fontFamily: fonts.body, fontSize: 16, color: PASTEL.ink },
  checked: { textDecorationLine: 'line-through', color: PASTEL.muted },
  switcher: {
    position: 'absolute',
    left: 20,
    right: 20,
    top: 120,
    backgroundColor: PASTEL.paper,
    borderRadius: 24,
    padding: 12,
    gap: 4,
  },
  switchRow: { padding: 12, borderRadius: 16 },
});
