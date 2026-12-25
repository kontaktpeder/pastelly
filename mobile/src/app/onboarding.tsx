import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Body, ErrorText, Field, GhostButton, PrimaryButton, Title } from '@/components/ui';
import { useApp } from '@/context/AppProvider';
import {
  clearPendingInviteCode,
  extractInviteCodeFromText,
  inviteJoinError,
  isPlausibleInviteCode,
  normalizeInviteCode,
  peekPendingInviteCode,
} from '@/lib/invite';
import { supabase } from '@/lib/supabase';
import { COLOR_TOKEN_OPTIONS, fonts, memberColor, PASTEL } from '@/lib/theme';

export default function OnboardingScreen() {
  const { user, household, refreshContext, signOut, setActiveHouseholdId } = useApp();
  const pending = peekPendingInviteCode();
  const [mode, setMode] = useState<'create' | 'join'>(pending ? 'join' : 'create');
  const [displayName, setDisplayName] = useState('');
  const [kind, setKind] = useState<'home' | 'work'>('home');
  const [householdName, setHouseholdName] = useState('');
  const [inviteCode, setInviteCode] = useState(pending ?? '');
  const [colorToken, setColorToken] = useState('pastel-blue');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user) return <Redirect href="/auth" />;
  if (household) return <Redirect href="/calendar" />;

  const submit = async () => {
    if (!displayName.trim()) {
      setError('Skriv inn navnet ditt.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (mode === 'create') {
        const { data, error: createError } = await supabase.rpc('create_household_with_owner', {
          p_name: householdName.trim() || (kind === 'work' ? 'Jobb' : 'Hjem'),
          p_display_name: displayName.trim(),
          p_color_token: colorToken,
          p_kind: kind,
          p_show_in_other_calendars: kind === 'work',
          p_locale: 'nb',
        });
        if (createError) throw createError;
        const id = (data as { id?: string } | null)?.id;
        if (id) setActiveHouseholdId(id);
      } else {
        const code = extractInviteCodeFromText(inviteCode) ?? normalizeInviteCode(inviteCode);
        if (!isPlausibleInviteCode(code)) {
          setError('Koden skal se ut som AB12-CD34.');
          return;
        }
        const { data, error: joinError } = await supabase.rpc('join_household_by_code', {
          p_invite_code: code,
          p_display_name: displayName.trim(),
          p_color_token: colorToken,
        });
        if (joinError) {
          setError(inviteJoinError(joinError.message));
          return;
        }
        if (typeof data === 'string') setActiveHouseholdId(data);
        clearPendingInviteCode();
      }
      await refreshContext();
      router.replace('/calendar');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Noe gikk galt. Prøv igjen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Title>{mode === 'create' ? 'Ny kalender' : 'Bli med'}</Title>
        <Body muted>Pastelly er en delt kalender for hjemmet eller jobben.</Body>
        <View style={styles.row}>
          <Pressable onPress={() => setMode('create')} style={[styles.chip, mode === 'create' && styles.chipOn]}>
            <Text style={styles.chipLabel}>Opprett</Text>
          </Pressable>
          <Pressable onPress={() => setMode('join')} style={[styles.chip, mode === 'join' && styles.chipOn]}>
            <Text style={styles.chipLabel}>Jeg har kode</Text>
          </Pressable>
        </View>
        <Field value={displayName} onChangeText={setDisplayName} placeholder="Navnet ditt" />
        {mode === 'create' ? (
          <>
            <View style={styles.row}>
              <Pressable onPress={() => setKind('home')} style={[styles.chip, kind === 'home' && styles.chipOn]}>
                <Text style={styles.chipLabel}>Hjem</Text>
              </Pressable>
              <Pressable onPress={() => setKind('work')} style={[styles.chip, kind === 'work' && styles.chipOn]}>
                <Text style={styles.chipLabel}>Jobb</Text>
              </Pressable>
            </View>
            <Field
              value={householdName}
              onChangeText={setHouseholdName}
              placeholder={kind === 'work' ? 'Jobb' : 'Hjem'}
            />
          </>
        ) : (
          <Field
            value={inviteCode}
            onChangeText={setInviteCode}
            autoCapitalize="characters"
            placeholder="AB12-CD34"
          />
        )}
        <View style={styles.colors}>
          {COLOR_TOKEN_OPTIONS.map((token) => (
            <Pressable
              key={token}
              onPress={() => setColorToken(token)}
              style={[
                styles.swatch,
                { backgroundColor: memberColor(token) },
                colorToken === token && styles.swatchOn,
              ]}
            />
          ))}
        </View>
        <ErrorText>{error}</ErrorText>
        <PrimaryButton label={busy ? 'Lagrer...' : mode === 'create' ? 'Opprett kalender' : 'Bli med'} onPress={() => void submit()} disabled={busy} />
        <GhostButton label="Logg ut" onPress={() => void signOut().then(() => router.replace('/auth'))} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: PASTEL.paper },
  content: { padding: 24, gap: 12 },
  row: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    minHeight: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4EEF1',
  },
  chipOn: { backgroundColor: '#D6E4FF' },
  chipLabel: { fontFamily: fonts.bodyBold, color: PASTEL.ink },
  colors: { flexDirection: 'row', gap: 10, paddingVertical: 8 },
  swatch: { width: 36, height: 36, borderRadius: 18 },
  swatchOn: { borderWidth: 3, borderColor: PASTEL.ink },
});
