import { Pressable, Text, View } from 'react-native';
import { BriefcaseBusiness, Home, Settings, UserRound } from 'lucide-react-native';
import { calendarKindLabel, resolveCalendarKind, sortCalendarMemberships } from '@/lib/calendarStack';
import { fonts, PASTEL } from '@/lib/theme';
import type { CalendarMembership, Household } from '@/lib/types';

export function CalendarSwitcherButton({
  household,
  onPress,
}: {
  household: Household;
  onPress: () => void;
}) {
  const work = resolveCalendarKind(household) === 'work';
  const Icon = work ? BriefcaseBusiness : Home;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={calendarKindLabel(household)}
      style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon size={22} color={PASTEL.ink} strokeWidth={2.25} />
    </Pressable>
  );
}

export function CalendarSwitcherMenu({
  household,
  memberships,
  onSelect,
  onOpenSettings,
  onOpenAccount,
  onClose,
}: {
  household: Household;
  memberships: CalendarMembership[];
  onSelect: (householdId: string) => void;
  onOpenSettings: (householdId: string) => void;
  onOpenAccount: () => void;
  onClose: () => void;
}) {
  const ordered = sortCalendarMemberships(memberships);
  return (
    <View
      style={{
        position: 'absolute',
        top: 44,
        right: 12,
        width: 280,
        backgroundColor: PASTEL.paper,
        borderRadius: 16,
        padding: 8,
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 6,
      }}
    >
      {ordered.map((membership) => {
        const work = resolveCalendarKind(membership.household) === 'work';
        const Icon = work ? BriefcaseBusiness : Home;
        const active = membership.household_id === household.id;
        return (
          <View
            key={membership.household_id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              borderRadius: 12,
              backgroundColor: active ? 'rgba(227,107,138,0.15)' : 'transparent',
            }}
          >
            <Pressable
              onPress={() => {
                onSelect(membership.household_id);
                onClose();
              }}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 }}
            >
              <Icon size={18} color={PASTEL.ink} strokeWidth={2.2} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: active ? fonts.bodyBold : fonts.bodyMedium, color: PASTEL.ink }} numberOfLines={1}>
                  {membership.household.name}
                </Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 11, color: PASTEL.muted }}>
                  {calendarKindLabel(membership.household)}
                </Text>
              </View>
            </Pressable>
            <Pressable
              onPress={() => {
                onClose();
                onOpenSettings(membership.household_id);
              }}
              accessibilityLabel="Innstillinger for denne kalenderen"
              style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
            >
              <Settings size={15} color={PASTEL.muted} strokeWidth={2} />
            </Pressable>
          </View>
        );
      })}
      <View style={{ height: 1, backgroundColor: PASTEL.line, marginVertical: 6 }} />
      <Pressable
        onPress={() => {
          onClose();
          onOpenAccount();
        }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 }}
      >
        <UserRound size={18} color={PASTEL.ink} strokeWidth={2.2} />
        <View>
          <Text style={{ fontFamily: fonts.bodyMedium, color: PASTEL.ink }}>Konto</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 11, color: PASTEL.muted }}>Planday, Google og språk</Text>
        </View>
      </Pressable>
    </View>
  );
}
