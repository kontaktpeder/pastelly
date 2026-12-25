import { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Body, ErrorText, GhostButton, PrimaryButton, Title } from '@/components/ui';
import { useApp } from '@/context/AppProvider';
import { supabase } from '@/lib/supabase';
import { fonts, memberColor, PASTEL } from '@/lib/theme';

export default function ProfileScreen() {
  const { user, household, currentMember, members, signOut } = useApp();
  const [invite, setInvite] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user) return <Redirect href="/auth" />;
  if (!household || !currentMember) return <Redirect href="/" />;

  const createInvite = async () => {
    setBusy(true);
    setError('');
    const { data, error: inviteError } = await supabase.rpc('create_household_invite', {
      p_household_id: household.id,
    });
    setBusy(false);
    if (inviteError) {
      setError(inviteError.message);
      return;
    }
    const code = Array.isArray(data) ? data[0]?.code : null;
    if (!code) {
      setError('Kunne ikke lage invitasjonskode.');
      return;
    }
    setInvite(code);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Title>Profil</Title>
        <Body muted>{household.name}</Body>
        <View style={styles.me}>
          <View style={[styles.avatar, { backgroundColor: memberColor(currentMember.color_token) }]}>
            <Text style={styles.avatarLabel}>{currentMember.display_name.slice(0, 1).toUpperCase()}</Text>
          </View>
          <View>
            <Text style={styles.name}>{currentMember.display_name}</Text>
            <Text style={styles.meta}>{user.email}</Text>
          </View>
        </View>
        <Text style={styles.head}>Medlemmer</Text>
        {members.map((member) => (
          <View key={member.id} style={styles.member}>
            <View style={[styles.dot, { backgroundColor: memberColor(member.color_token) }]} />
            <Text style={styles.name}>{member.display_name}</Text>
            <Text style={styles.meta}>{member.role === 'owner' ? 'Eier' : 'Medlem'}</Text>
          </View>
        ))}
        {currentMember.role === 'owner' ? (
          <>
            <PrimaryButton label={busy ? 'Lager kode...' : 'Lag invitasjonskode'} onPress={() => void createInvite()} disabled={busy} />
            {invite ? (
              <Pressable
                onPress={() =>
                  void Share.share({
                    message: `Bli med i kalenderen vår på Pastelly\nKode: ${invite}\nhttps://pastelly.no/join?code=${invite}`,
                  })
                }
              >
                <Text style={styles.code}>{invite}</Text>
                <Body muted>Trykk for å dele koden.</Body>
              </Pressable>
            ) : null}
          </>
        ) : null}
        <ErrorText>{error}</ErrorText>
        <GhostButton
          label="Logg ut"
          onPress={() => {
            void signOut().then(() => router.replace('/auth'));
          }}
        />
        <GhostButton label="Lukk" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: PASTEL.paper },
  content: { padding: 20, gap: 12 },
  me: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  avatarLabel: { color: '#fff', fontFamily: fonts.bodyBold, fontSize: 20 },
  name: { fontFamily: fonts.bodyBold, color: PASTEL.ink, fontSize: 16 },
  meta: { fontFamily: fonts.body, color: PASTEL.muted },
  head: { marginTop: 8, fontFamily: fonts.displaySemi, fontSize: 18, color: PASTEL.ink },
  member: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  code: { fontFamily: fonts.display, fontSize: 28, color: PASTEL.ink, letterSpacing: 1 },
});
