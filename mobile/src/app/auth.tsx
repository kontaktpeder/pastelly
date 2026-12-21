import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Body, ErrorText, Field, GhostButton, PrimaryButton, Title } from '@/components/ui';
import { useApp } from '@/context/AppProvider';
import { peekPendingInviteCode } from '@/lib/invite';
import { AUTH_RECOVERY_REDIRECT, AUTH_REDIRECT, supabase } from '@/lib/supabase';
import { fonts, PASTEL } from '@/lib/theme';

type Mode = 'login' | 'signup' | 'forgot';

export default function AuthScreen() {
  const { user, authLoading } = useApp();
  const invite = peekPendingInviteCode();
  const [mode, setMode] = useState<Mode>(invite ? 'signup' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpEmail, setOtpEmail] = useState<string | null>(
    user && !user.email_confirmed_at ? user.email ?? null : null,
  );
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(invite ? `Invitasjonskode klar: ${invite}` : '');
  const [busy, setBusy] = useState(false);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const pendingEmail = otpEmail ?? (user && !user.email_confirmed_at ? user.email ?? null : null);

  if (!authLoading && user?.email_confirmed_at) {
    return <Redirect href="/" />;
  }

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
    setNotice('');
    setAlreadyRegistered(false);
    setResetSent(false);
    if (next === 'forgot') setPassword('');
  };

  const submit = async () => {
    setError('');
    setNotice('');
    if (!email.trim() || (mode !== 'forgot' && !password)) {
      setError(mode === 'forgot' ? 'Skriv inn e-posten din.' : 'Fyll inn e-post og passord.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          if (signInError.message.toLowerCase().includes('not confirmed')) {
            setOtpEmail(email.trim().toLowerCase());
            await supabase.auth.resend({
              type: 'signup',
              email: email.trim(),
              options: { emailRedirectTo: AUTH_REDIRECT },
            });
            return;
          }
          setError('Feil e-post eller passord. Prøv igjen.');
          return;
        }
        router.replace('/');
        return;
      }

      if (mode === 'signup') {
        if (password.length < 6) {
          setError('Passordet må være minst 6 tegn.');
          return;
        }
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: AUTH_REDIRECT },
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        if (data.user && (data.user.identities?.length ?? 0) === 0) {
          setAlreadyRegistered(true);
          return;
        }
        if (data.user && !data.user.email_confirmed_at) {
          if (data.session) await supabase.auth.signOut({ scope: 'local' });
          setOtpEmail(email.trim().toLowerCase());
          return;
        }
        router.replace('/');
        return;
      }

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: AUTH_RECOVERY_REDIRECT,
      });
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setResetSent(true);
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async () => {
    if (!pendingEmail || otp.length !== 6) return;
    setBusy(true);
    setError('');
    const { error: otpError } = await supabase.auth.verifyOtp({
      email: pendingEmail,
      token: otp,
      type: 'signup',
    });
    setBusy(false);
    if (otpError) {
      setError('Feil kode. Prøv igjen.');
      return;
    }
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.brand}>Pastelly</Text>

          {pendingEmail ? (
            <View style={styles.block}>
              <Title>Skriv inn koden</Title>
              <Body muted>Vi har sendt en 6-sifret kode til {pendingEmail}.</Body>
              <Field
                value={otp}
                onChangeText={(value) => {
                  const next = value.replace(/\D/g, '').slice(0, 6);
                  setOtp(next);
                }}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                placeholder="6 siffer"
                maxLength={6}
              />
              <ErrorText>{error}</ErrorText>
              <PrimaryButton label={busy ? 'Bekrefter...' : 'Bekreft'} onPress={() => void verifyOtp()} disabled={busy || otp.length !== 6} />
              <GhostButton
                label="Avbryt"
                onPress={() => {
                  setOtpEmail(null);
                  setOtp('');
                  setMode('login');
                }}
              />
            </View>
          ) : alreadyRegistered ? (
            <View style={styles.block}>
              <Title>Du har allerede en konto</Title>
              <Body muted>Logg inn for å fortsette.</Body>
              <PrimaryButton label="Logg inn" onPress={() => switchMode('login')} />
            </View>
          ) : resetSent ? (
            <View style={styles.block}>
              <Title>Sjekk e-posten din</Title>
              <Body muted>Vi har sendt en lenke til e-posten din. Sjekk også søppelpost.</Body>
              <GhostButton label="Tilbake til innlogging" onPress={() => switchMode('login')} />
            </View>
          ) : (
            <View style={styles.block}>
              <Title>{mode === 'login' ? 'Hei igjen' : mode === 'signup' ? 'Lag konto' : 'Glemt passord?'}</Title>
              <Body muted>
                {mode === 'login'
                  ? 'Logg inn for å se kalenderen'
                  : mode === 'signup'
                    ? 'Opprett konto for å komme i gang'
                    : 'Skriv inn e-posten din, så sender vi en lenke'}
              </Body>
              {notice ? <Body>{notice}</Body> : null}
              <Field
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                placeholder="E-post"
              />
              {mode !== 'forgot' ? (
                <Field
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoComplete={mode === 'signup' ? 'new-password' : 'password'}
                  placeholder="Passord"
                />
              ) : null}
              <ErrorText>{error}</ErrorText>
              <PrimaryButton
                label={busy ? 'Sender...' : mode === 'login' ? 'Logg inn' : mode === 'signup' ? 'Opprett konto' : 'Send lenke'}
                onPress={() => void submit()}
                disabled={busy}
              />
              {mode === 'login' ? (
                <>
                  <GhostButton label="Har du ikke konto?" onPress={() => switchMode('signup')} />
                  <GhostButton label="Glemt passord?" onPress={() => switchMode('forgot')} />
                </>
              ) : (
                <GhostButton label="Har du allerede konto?" onPress={() => switchMode('login')} />
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: PASTEL.paper },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 16 },
  brand: { fontFamily: fonts.display, fontSize: 22, color: PASTEL.ink, textAlign: 'center' },
  block: { gap: 12 },
});
