import { Redirect } from 'expo-router';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useApp } from '@/context/AppProvider';
import { fonts, PASTEL } from '@/lib/theme';

export default function Index() {
  const { authLoading, user, contextLoading, household, currentMember, contextError, refreshContext } = useApp();

  if (authLoading || (user?.email_confirmed_at && contextLoading && !household)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: PASTEL.calendarPaper }}>
        <ActivityIndicator color={PASTEL.ink} />
      </View>
    );
  }

  if (!user || !user.email_confirmed_at) {
    return <Redirect href="/auth" />;
  }

  if (contextError) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, backgroundColor: PASTEL.paper }}>
        <Text style={{ fontFamily: fonts.body, color: PASTEL.ink, textAlign: 'center' }}>
          Kunne ikke hente kalenderen. Kontroller forbindelsen og prøv igjen.
        </Text>
        <Pressable onPress={() => void refreshContext()}>
          <Text style={{ fontFamily: fonts.bodyBold, color: PASTEL.ink }}>Prøv igjen</Text>
        </Pressable>
      </View>
    );
  }

  if (!household || !currentMember) {
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/calendar" />;
}
