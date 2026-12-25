import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Body, ErrorText, Field, PrimaryButton, Title } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { PASTEL } from '@/lib/theme';

export default function ResetPasswordScreen() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (password.length < 6) {
      setError('Passordet må være minst 6 tegn.');
      return;
    }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Title>Nytt passord</Title>
        <Body muted>Velg et nytt passord for Pastelly.</Body>
        <Field value={password} onChangeText={setPassword} secureTextEntry placeholder="Nytt passord" />
        <ErrorText>{error}</ErrorText>
        <PrimaryButton label={busy ? 'Lagrer...' : 'Lagre'} onPress={() => void save()} disabled={busy} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: PASTEL.paper },
  content: { padding: 24, gap: 12 },
});
