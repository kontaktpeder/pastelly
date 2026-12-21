import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Body, ErrorText, Field, GhostButton, PrimaryButton, Title } from '@/components/ui';
import { useApp } from '@/context/AppProvider';
import { categoriesForKind, categoryLabel } from '@/lib/categories';
import { dayPartFromTime, formatYmd, ymdToDate } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import { fonts, PASTEL } from '@/lib/theme';
import type { CalendarEvent, VisibilityType } from '@/lib/types';

export default function NewEventScreen() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const { household, currentMember, members } = useApp();
  const queryClient = useQueryClient();
  const initial = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : formatYmd(new Date());
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(initial);
  const [endDate, setEndDate] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState('12:00');
  const [endTime, setEndTime] = useState('13:00');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState(categoriesForKind(household?.kind)[0] ?? 'other');
  const [otherLabel, setOtherLabel] = useState('');
  const [visibility, setVisibility] = useState<VisibilityType>('all_members');
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const options = useMemo(() => categoriesForKind(household?.kind), [household?.kind]);

  if (!household || !currentMember) return <Redirect href="/" />;

  const save = async () => {
    if (!title.trim()) {
      setError('Skriv inn en tittel.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
      setError('Dato må være ÅÅÅÅ-MM-DD.');
      return;
    }
    setBusy(true);
    setError('');
    const useTimes = !allDay;
    const { data, error: createError } = await supabase.rpc('create_event_for_current_member', {
      p_household_id: household.id,
      p_title: title.trim(),
      p_event_date: eventDate,
      p_end_date: endDate || eventDate,
      p_day_part: useTimes ? dayPartFromTime(startTime) : 'morning',
      p_day_part_start: useTimes ? dayPartFromTime(startTime) : 'all_day',
      p_day_part_end: useTimes ? dayPartFromTime(endTime || startTime) : 'all_day',
      p_start_time: useTimes ? startTime : undefined,
      p_end_time: useTimes ? endTime : undefined,
      p_visibility_type: visibility,
      p_location: location.trim() || undefined,
      p_notes: notes.trim() || undefined,
      p_category: category,
      p_category_label_override: category === 'other' ? otherLabel.trim() || undefined : undefined,
      p_hide_from_other_calendars: false,
    });
    if (createError) {
      setBusy(false);
      setError(createError.message);
      return;
    }
    const created = data as CalendarEvent | null;
    if (created?.id && visibility === 'selected_members') {
      const ids = Array.from(new Set([currentMember.id, ...selected]));
      const { error: syncError } = await supabase.rpc('sync_event_visible_members', {
        p_event_id: created.id,
        p_member_ids: ids,
      });
      if (syncError) {
        setBusy(false);
        setError(syncError.message);
        return;
      }
    }
    await queryClient.invalidateQueries({ queryKey: ['events'] });
    setBusy(false);
    router.back();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Title>Ny aktivitet</Title>
        <Body muted>{ymdToDate(eventDate).toLocaleDateString('nb-NO')}</Body>
        <Field value={title} onChangeText={setTitle} placeholder="Tittel" />
        <Field value={eventDate} onChangeText={setEventDate} placeholder="Dato ÅÅÅÅ-MM-DD" />
        <Field value={endDate} onChangeText={setEndDate} placeholder="Sluttdato, valgfritt" />
        <Pressable onPress={() => setAllDay((value) => !value)} style={[styles.chip, allDay && styles.chipOn]}>
          <Text style={styles.chipLabel}>{allDay ? 'Hele dagen' : 'Med klokkeslett'}</Text>
        </Pressable>
        {!allDay ? (
          <View style={styles.row}>
            <Field style={{ flex: 1 }} value={startTime} onChangeText={setStartTime} placeholder="12:00" />
            <Field style={{ flex: 1 }} value={endTime} onChangeText={setEndTime} placeholder="13:00" />
          </View>
        ) : null}
        <Field value={location} onChangeText={setLocation} placeholder="Sted, valgfritt" />
        <Field value={notes} onChangeText={setNotes} placeholder="Notat, valgfritt" multiline />
        <Text style={styles.label}>Kategori</Text>
        <View style={styles.wrap}>
          {options.map((key) => (
            <Pressable key={key} onPress={() => setCategory(key)} style={[styles.chip, category === key && styles.chipOn]}>
              <Text style={styles.chipLabel}>{categoryLabel(key)}</Text>
            </Pressable>
          ))}
        </View>
        {category === 'other' ? <Field value={otherLabel} onChangeText={setOtherLabel} placeholder="Eget navn" /> : null}
        <Text style={styles.label}>Hvem ser den</Text>
        <View style={styles.wrap}>
          {([
            ['all_members', 'Alle'],
            ['private', 'Bare meg'],
            ['selected_members', 'Noen'],
          ] as const).map(([key, label]) => (
            <Pressable key={key} onPress={() => setVisibility(key)} style={[styles.chip, visibility === key && styles.chipOn]}>
              <Text style={styles.chipLabel}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {visibility === 'selected_members'
          ? members
              .filter((member) => member.id !== currentMember.id)
              .map((member) => {
                const on = selected.includes(member.id);
                return (
                  <Pressable
                    key={member.id}
                    onPress={() =>
                      setSelected((current) =>
                        on ? current.filter((id) => id !== member.id) : [...current, member.id],
                      )
                    }
                    style={[styles.chip, on && styles.chipOn]}
                  >
                    <Text style={styles.chipLabel}>{member.display_name}</Text>
                  </Pressable>
                );
              })
          : null}
        <ErrorText>{error}</ErrorText>
        <PrimaryButton label={busy ? 'Lagrer...' : 'Lagre'} onPress={() => void save()} disabled={busy} />
        <GhostButton label="Avbryt" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: PASTEL.paper },
  content: { padding: 20, gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#F4EEF1' },
  chipOn: { backgroundColor: '#D6E4FF' },
  chipLabel: { fontFamily: fonts.bodyMedium, color: PASTEL.ink },
  label: { fontFamily: fonts.displaySemi, color: PASTEL.ink, marginTop: 4 },
});
