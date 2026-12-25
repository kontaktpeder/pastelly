import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { CalendarMembership, Household, HouseholdMember } from '@/lib/types';

const ACTIVE_KEY = 'pastelly:active-household-id';

type AppContextValue = {
  session: Session | null;
  user: User | null;
  authLoading: boolean;
  memberships: CalendarMembership[];
  household: Household | null;
  currentMember: HouseholdMember | null;
  members: HouseholdMember[];
  contextLoading: boolean;
  contextError: string | null;
  refreshContext: () => Promise<void>;
  setActiveHouseholdId: (id: string) => void;
  signOut: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

function pickMembership(memberships: CalendarMembership[], preferredId: string | null): CalendarMembership | null {
  if (memberships.length === 0) return null;
  if (preferredId) {
    const match = memberships.find((item) => item.household_id === preferredId);
    if (match) return match;
  }
  return memberships.find((item) => item.household.kind === 'home') ?? memberships[0];
}

async function fetchMemberships(userId: string): Promise<CalendarMembership[]> {
  const { data, error } = await supabase
    .from('household_members')
    .select('*, household:households (*)')
    .eq('user_id', userId)
    .eq('is_active', true)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return ((data ?? []) as (HouseholdMember & { household: Household | null })[])
    .filter((row): row is HouseholdMember & { household: Household } => !!row.household)
    .map((row) => ({ ...row, household: row.household }));
}

export function AppProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [preferredHouseholdId, setPreferredHouseholdId] = useState<string | null>(
    () => globalThis.localStorage?.getItem(ACTIVE_KEY) ?? null,
  );

  const user = session?.user ?? null;
  const confirmedUserId = user?.email_confirmed_at ? user.id : null;

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setAuthLoading(false);
    });
    void supabase.auth.getSession().then(({ data: current }) => {
      setSession(current.session);
      setAuthLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !session) return;
      void supabase.auth.getUser().then(({ error }) => {
        if (error && (error.status === 401 || error.status === 403)) {
          void supabase.auth.signOut({ scope: 'local' });
        }
      });
    });
    return () => sub.remove();
  }, [session]);

  const membershipsQuery = useQuery({
    queryKey: ['memberships', confirmedUserId],
    enabled: !!confirmedUserId,
    queryFn: () => fetchMemberships(confirmedUserId!),
  });

  const memberships = useMemo(() => membershipsQuery.data ?? [], [membershipsQuery.data]);
  const active = useMemo(
    () => pickMembership(memberships, preferredHouseholdId),
    [memberships, preferredHouseholdId],
  );

  const membersQuery = useQuery({
    queryKey: ['members', active?.household_id ?? null],
    enabled: !!active?.household_id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('household_members')
        .select('*')
        .eq('household_id', active!.household_id)
        .eq('is_active', true)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as HouseholdMember[];
    },
  });

  const members = membersQuery.data ?? [];

  const refreshContext = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['memberships'] });
    await queryClient.invalidateQueries({ queryKey: ['members'] });
  }, [queryClient]);

  const setActiveHouseholdId = useCallback((id: string) => {
    setPreferredHouseholdId(id);
    globalThis.localStorage?.setItem(ACTIVE_KEY, id);
  }, []);

  const signOut = useCallback(async () => {
    globalThis.localStorage?.removeItem(ACTIVE_KEY);
    setPreferredHouseholdId(null);
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) {
      await supabase.auth.signOut({ scope: 'local' });
    }
    queryClient.clear();
  }, [queryClient]);

  const currentMember = active
    ? members.find((member) => member.id === active.id) ?? {
        id: active.id,
        household_id: active.household_id,
        user_id: active.user_id,
        role: active.role,
        display_name: active.display_name,
        color_token: active.color_token,
        is_active: active.is_active,
        avatar_url: active.avatar_url,
        show_in_other_calendars: active.show_in_other_calendars,
      }
    : null;

  const value: AppContextValue = {
    session,
    user,
    authLoading,
    memberships,
    household: active?.household ?? null,
    currentMember,
    members,
    contextLoading: !!confirmedUserId && membershipsQuery.isLoading,
    contextError: membershipsQuery.error instanceof Error ? membershipsQuery.error.message : null,
    refreshContext,
    setActiveHouseholdId,
    signOut,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used within AppProvider');
  return value;
}
