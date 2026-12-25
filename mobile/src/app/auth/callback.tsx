import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import { Body, ErrorText } from '@/components/ui';
import { handleAuthCallbackUrl } from '@/lib/authCallback';
import { PASTEL } from '@/lib/theme';

function urlFromParams(params: Record<string, string | string[] | undefined>): string | null {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && value) search.set(key, value);
  }
  if ([...search.keys()].length === 0) return null;
  return `pastellynative://auth/callback?${search.toString()}`;
}

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{
    code?: string;
    token_hash?: string;
    type?: string;
    intent?: string;
  }>();
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      try {
        const url = urlFromParams(params) ?? (await Linking.getInitialURL());
        if (!url) {
          router.replace('/auth');
          return;
        }
        const result = await handleAuthCallbackUrl(url);
        if (result === 'recovery' || params.intent === 'recovery') {
          router.replace('/reset-password');
          return;
        }
        router.replace('/');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Innlogging feilet');
      }
    })();
  }, [params]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: PASTEL.paper, padding: 24 }}>
      {error ? <ErrorText>{error}</ErrorText> : <ActivityIndicator color={PASTEL.ink} />}
      <Body muted>{error ? 'Gå tilbake og logg inn.' : 'Logger deg inn...'}</Body>
    </View>
  );
}
