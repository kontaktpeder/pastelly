import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Body, ErrorText, Field, GhostButton, PrimaryButton, Title } from '@/components/ui';
import { useApp } from '@/context/AppProvider';
import { categoryLabel } from '@/lib/categories';
import { eventTimeLabel } from '@/lib/dates';
import { canEditEvent } from '@/lib/permissions';
import { supabase } from '@/lib/supabase';
import { PASTEL } from '@/lib/theme';
import type { CalendarEvent } from '@/lib/types';

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { household, currentMember } = useApp();
  const queryClient = useQueryClient();
  const [event, setEvent] = useState<CalendarEvent | null>(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [location, setLocation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    void supabase
      .from('events')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error: loadError }) => {
        if (loadError) setError(loadError.message);
        const row = data as CalendarEvent | null;
        setEvent(row);
        setTitle(row?.title ?? '');
        setNotes(row?.notes ?? '');
        setLocation(row?.location ?? '');
      });
  }, [id]);

  if (!household || !currentMember) return <Redirect href="/" />;

  const editable = event ? canEditEvent(event, currentMember.id, household.kind) : false;

  const save = async () => {
    if (!event) return;
    setBusy(true);
    const { error: updateError } = await supabase
      .from('events')
      .update({
        title: title.trim() || event.title,
        notes: notes.trim() || null,
        location: location.trim() || null,
      })
      .eq('id', event.id);
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ['events'] });
    router.back();
  };

  const remove = () => {
    if (!event) return;
    Alert.alert('Slett aktivitet', 'Vil du slette denne aktiviteten?', [
      { text: 'Avbryt', style: 'cancel' },
      {
        text: 'Slett',
        style: 'destructive',
        onPress: () => {
          void supabase
            .from('events')
            .delete()
            .eq('id', event.id)
            .then(async ({ error: deleteError }) => {
              if (deleteError) {
                setError(deleteError.message);
                return;
              }
              await queryClient.invalidateQueries({ queryKey: ['events'] });
              router.back();
            });
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Title>{editing ? 'Rediger' : event?.title ?? 'Aktivitet'}</Title>
        {event ? (
          <>
            <Body muted>
              {event.event_date}
              {event.end_date && event.end_date !== event.event_date ? ` – ${event.end_date}` : ''}
              {` · ${eventTimeLabel(event)}`}
            </Body>
            <Body muted>{categoryLabel(event.category, event.category_label_override)}</Body>
            {editing ? (
              <>
                <Field value={title} onChangeText={setTitle} placeholder="Tittel" />
                <Field value={location} onChangeText={setLocation} placeholder="Sted" />
                <Field value={notes} onChangeText={setNotes} placeholder="Notat" multiline />
                <PrimaryButton label={busy ? 'Lagrer...' : 'Lagre'} onPress={() => void save()} disabled={busy} />
              </>
            ) : (
              <View style={{ gap: 8 }}>
                {event.location ? <Body>{event.location}</Body> : null}
                {event.notes ? <Body>{event.notes}</Body> : null}
              </View>
            )}
          </>
        ) : (
          <Body muted>Laster...</Body>
        )}
        <ErrorText>{error}</ErrorText>
        {editable && !editing ? <PrimaryButton label="Rediger" onPress={() => setEditing(true)} /> : null}
        {editable ? <GhostButton label="Slett" onPress={remove} /> : null}
        <GhostButton label="Lukk" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: PASTEL.paper },
  content: { padding: 20, gap: 10 },
});
