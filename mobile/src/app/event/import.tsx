import { useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { nb } from 'date-fns/locale';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Field, GhostButton, PrimaryButton } from '@/components/ui';
import { useApp } from '@/context/AppProvider';
import { resolveCalendarKind } from '@/lib/calendarStack';
import { findPossibleCalendarDuplicate, mergeCertainImageDuplicates } from '@/lib/imageImport/dedupe';
import { applyConfirmedYear, extractShiftsFromWords, needsYearConfirmation } from '@/lib/imageImport/extractShifts';
import { addDaysYmd, datesForTimes } from '@/lib/imageImport/parseClock';
import { recognizeImagePages } from '@/lib/imageImport/runOcr';
import { proposalCreateFields } from '@/lib/imageImport/toCreateInput';
import type { CalendarDuplicate, ImportVisibility, ShiftProposal } from '@/lib/imageImport/types';
import { supabase } from '@/lib/supabase';
import { fonts, PASTEL, withAlpha } from '@/lib/theme';
import type { CalendarEvent } from '@/lib/types';

type Step = 'pick' | 'reading' | 'year' | 'setup' | 'confirm';

function spansNextDay(proposal: ShiftProposal): boolean {
  return !!proposal.eventDate && !!proposal.endDate && proposal.endDate > proposal.eventDate;
}

export default function ImportScreen() {
  const { user, household, currentMember, members, memberships } = useApp();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>('pick');
  const [error, setError] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [proposals, setProposals] = useState<ShiftProposal[]>([]);
  const [index, setIndex] = useState(0);
  const [yearDraft, setYearDraft] = useState(String(new Date().getFullYear()));
  const [householdId, setHouseholdId] = useState(household?.id ?? '');
  const [visibility, setVisibility] = useState<ImportVisibility>('all_members');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [hideFromOther, setHideFromOther] = useState(false);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [calendarHits, setCalendarHits] = useState<Record<string, CalendarDuplicate>>({});
  const [added, setAdded] = useState(0);

  const selectedMembership = memberships.find((item) => item.household.id === householdId) ?? memberships[0];
  const calendarKind = resolveCalendarKind(selectedMembership?.household ?? household);
  const category = calendarKind === 'work' ? 'production' : 'work';
  const leakToggle = !!selectedMembership?.show_in_other_calendars;
  const current = proposals[index] ?? null;

  const summary = useMemo(() => {
    if (!current?.eventDate) return '';
    const startLabel = format(new Date(`${current.eventDate}T12:00:00`), 'd. MMMM', { locale: nb });
    const when =
      current.endDate && current.endDate > current.eventDate
        ? `${startLabel}–${format(new Date(`${current.endDate}T12:00:00`), 'd. MMMM', { locale: nb })}`
        : startLabel;
    return [current.title, current.location, when, `${current.startTime}–${current.endTime}`].filter(Boolean).join(' · ');
  }, [current]);

  if (!user) return <Redirect href="/auth" />;
  if (!household || !currentMember) return <Redirect href="/" />;

  const pick = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Gi tilgang til bilder for å lese vaktplanen.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 1,
    });
    if (result.canceled || result.assets.length === 0) return;
    setError('');
    setStep('reading');
    try {
      const urls = result.assets.map((asset) => asset.uri);
      setImages(urls);
      const pages = await recognizeImagePages(urls);
      const extracted = pages.flatMap((page, pageIndex) => {
        const asset = result.assets[pageIndex];
        const size = asset?.width && asset?.height ? { width: asset.width, height: asset.height } : null;
        return extractShiftsFromWords(page.words, pageIndex, size).proposals;
      });
      const merged = mergeCertainImageDuplicates(extracted);
      if (merged.length === 0) {
        const snippet = pages
          .map((page) => page.text)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 140);
        setError(snippet ? `Fant ingen vakter. Lest: ${snippet}` : 'Fant ingen vakter i bildet.');
        setStep('pick');
        return;
      }
      setProposals(merged);
      setIndex(0);
      setAdded(0);
      setHouseholdId(household.id);
      setStep(needsYearConfirmation(merged) ? 'year' : 'setup');
    } catch {
      setError('Kunne ikke lese bildet. Prøv et tydeligere skjermbilde.');
      setStep('pick');
    }
  };

  const confirmYear = () => {
    const year = Number(yearDraft);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) return;
    setProposals((prev) => applyConfirmedYear(prev, year));
    setStep('setup');
  };

  const beginConfirm = async () => {
    if (visibility === 'selected_members' && selectedMemberIds.length === 0) return;
    const dated = proposals.filter((proposal) => proposal.eventDate);
    const start = dated.map((proposal) => proposal.eventDate!).sort()[0];
    const end = dated.map((proposal) => proposal.endDate || proposal.eventDate!).sort().at(-1);
    if (start && end) {
      const { data } = await supabase
        .from('events')
        .select('id, title, event_date, start_time, end_time')
        .eq('household_id', householdId)
        .gte('event_date', start)
        .lte('event_date', end);
      const hits: Record<string, CalendarDuplicate> = {};
      for (const proposal of dated) {
        const hit = findPossibleCalendarDuplicate(proposal, (data ?? []) as CalendarEvent[]);
        if (hit) hits[proposal.id] = hit;
      }
      setCalendarHits(hits);
    }
    setEditing(false);
    setStep('confirm');
  };

  const goNext = () => {
    const next = index + 1;
    if (next >= proposals.length) {
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['household-has-events'] });
      router.back();
      return;
    }
    setIndex(next);
    setEditing(false);
  };

  const addCurrent = async () => {
    if (!current?.eventDate || adding) return;
    setAdding(true);
    setError('');
    const fields = proposalCreateFields(current, category);
    const { data, error: createError } = await supabase.rpc('create_event_for_current_member', {
      p_household_id: householdId,
      p_title: fields.title,
      p_event_date: fields.event_date,
      p_end_date: fields.end_date,
      p_day_part: fields.day_part,
      p_day_part_start: fields.day_part_start,
      p_day_part_end: fields.day_part_end,
      p_start_time: fields.start_time,
      p_end_time: fields.end_time,
      p_visibility_type: visibility,
      p_location: fields.location || undefined,
      p_category: fields.category,
      p_hide_from_other_calendars: hideFromOther,
    });
    if (createError) {
      setAdding(false);
      setError(createError.message || 'Kunne ikke legge til vakten.');
      return;
    }
    const created = data as CalendarEvent | null;
    if (created?.id && visibility === 'selected_members') {
      await supabase.rpc('sync_event_visible_members', {
        p_event_id: created.id,
        p_member_ids: Array.from(new Set([currentMember.id, ...selectedMemberIds])),
      });
    }
    setAdded((count) => count + 1);
    setAdding(false);
    goNext();
  };

  const updateCurrent = (patch: Partial<ShiftProposal>) => {
    setProposals((prev) =>
      prev.map((proposal, proposalIndex) => {
        if (proposalIndex !== index) return proposal;
        const next = { ...proposal, ...patch };
        if (patch.eventDate && patch.endDate == null) {
          next.endDate = spansNextDay(proposal) && next.eventDate ? addDaysYmd(next.eventDate, 1) : next.eventDate;
        }
        if ((patch.startTime || patch.endTime) && next.eventDate) {
          const timed = datesForTimes(next.eventDate, next.startTime, next.endTime, spansNextDay(next));
          next.endDate = timed.endDate;
          next.overnight = timed.overnight;
        }
        return next;
      }),
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: PASTEL.calendarPaper }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 32 }}>
        {step === 'pick' ? (
          <>
            <Text style={{ fontFamily: fonts.display, fontSize: 28, color: PASTEL.ink, textAlign: 'center' }}>Fra bilde</Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 15, color: PASTEL.muted, textAlign: 'center' }}>
              Velg ett eller flere skjermbilder av vaktplanen. Appen leser teksten lokalt.
            </Text>
            {error ? <Text style={{ fontFamily: fonts.body, color: PASTEL.danger, textAlign: 'center' }}>{error}</Text> : null}
            <PrimaryButton label="Velg bilder" onPress={() => void pick()} />
            <GhostButton label="Avbryt" onPress={() => router.back()} />
          </>
        ) : null}

        {step === 'reading' ? (
          <View style={{ alignItems: 'center', paddingVertical: 48, gap: 10 }}>
            <ActivityIndicator color={PASTEL.primary} />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 18, color: PASTEL.ink }}>Leser bildet…</Text>
            <Text style={{ fontFamily: fonts.body, color: PASTEL.muted }}>Finner dato, klokkeslett og sted.</Text>
          </View>
        ) : null}

        {step === 'year' ? (
          <>
            <Text style={{ fontFamily: fonts.display, fontSize: 26, color: PASTEL.ink, textAlign: 'center' }}>Bildet mangler årstall</Text>
            <Text style={{ fontFamily: fonts.body, color: PASTEL.muted, textAlign: 'center' }}>
              Kalenderens år er et forslag. Bekreft før vi fortsetter.
            </Text>
            <Field value={yearDraft} onChangeText={setYearDraft} placeholder="År" keyboardType="number-pad" />
            <PrimaryButton label={`Bruk ${yearDraft}`} onPress={confirmYear} />
          </>
        ) : null}

        {step === 'setup' ? (
          <>
            <Text style={{ fontFamily: fonts.display, fontSize: 26, color: PASTEL.ink, textAlign: 'center' }}>Kalender og synlighet</Text>
            <Text style={{ fontFamily: fonts.body, color: PASTEL.muted, textAlign: 'center' }}>
              Vaktene lagres som dine. Synlighet styrer hvem som får se dem.
            </Text>
            {memberships.length > 1
              ? memberships.map((membership) => {
                  const active = membership.household.id === householdId;
                  return (
                    <Pressable
                      key={membership.household.id}
                      onPress={() => {
                        setHouseholdId(membership.household.id);
                        setSelectedMemberIds([]);
                      }}
                      style={{
                        borderRadius: 16,
                        padding: 14,
                        backgroundColor: active ? withAlpha(PASTEL.primary, 0.2) : withAlpha(PASTEL.ink, 0.06),
                      }}
                    >
                      <Text style={{ fontFamily: fonts.bodyMedium, color: PASTEL.ink }}>{membership.household.name}</Text>
                    </Pressable>
                  );
                })
              : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(
                [
                  ['all_members', 'Alle'],
                  ['private', 'Bare meg'],
                  ['selected_members', 'Valgte'],
                ] as const
              ).map(([value, label]) => (
                <Pressable
                  key={value}
                  onPress={() => setVisibility(value)}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: visibility === value ? withAlpha(PASTEL.primary, 0.2) : withAlpha(PASTEL.ink, 0.06),
                  }}
                >
                  <Text style={{ fontFamily: fonts.bodyMedium, color: PASTEL.ink }}>{label}</Text>
                </Pressable>
              ))}
            </View>
            {visibility === 'selected_members'
              ? members
                  .filter((member) => member.id !== currentMember.id)
                  .map((member) => {
                    const checked = selectedMemberIds.includes(member.id);
                    return (
                      <Pressable
                        key={member.id}
                        onPress={() =>
                          setSelectedMemberIds((prev) =>
                            checked ? prev.filter((id) => id !== member.id) : [...prev, member.id],
                          )
                        }
                        style={{
                          borderRadius: 12,
                          padding: 12,
                          backgroundColor: checked ? withAlpha(PASTEL.primary, 0.2) : withAlpha(PASTEL.ink, 0.06),
                        }}
                      >
                        <Text style={{ fontFamily: fonts.body, color: PASTEL.ink }}>{member.display_name}</Text>
                      </Pressable>
                    );
                  })
              : null}
            {leakToggle ? (
              <Pressable onPress={() => setHideFromOther((value) => !value)} style={{ flexDirection: 'row', gap: 8 }}>
                <Text style={{ fontFamily: fonts.body, color: PASTEL.ink }}>{hideFromOther ? '☑' : '☐'} Skjul for andre kalendere</Text>
              </Pressable>
            ) : null}
            <PrimaryButton label="Fortsett" onPress={() => void beginConfirm()} />
          </>
        ) : null}

        {step === 'confirm' && current ? (
          <>
            <Text style={{ fontFamily: fonts.bodyBold, color: PASTEL.muted, textAlign: 'center' }}>
              {index + 1} av {proposals.length}
            </Text>
            {images[current.sourceImageIndex] ? (
              <Image source={{ uri: images[current.sourceImageIndex] }} style={{ width: '100%', height: 180, borderRadius: 16 }} resizeMode="contain" />
            ) : null}
            {calendarHits[current.id] ? (
              <Text style={{ fontFamily: fonts.body, color: PASTEL.ink }}>
                Finnes kanskje fra før: {calendarHits[current.id].title}
              </Text>
            ) : null}
            {current.mergedFromImages > 1 ? (
              <Text style={{ fontFamily: fonts.body, color: PASTEL.muted }}>Samme vakt i flere bilder — slått sammen.</Text>
            ) : null}
            {editing ? (
              <>
                <Field value={current.title} onChangeText={(title) => updateCurrent({ title })} placeholder="Tittel" />
                <Field
                  value={current.eventDate ?? ''}
                  onChangeText={(eventDate) => updateCurrent({ eventDate })}
                  placeholder="ÅÅÅÅ-MM-DD"
                />
                <Field value={current.startTime} onChangeText={(startTime) => updateCurrent({ startTime })} placeholder="Start" />
                <Field value={current.endTime} onChangeText={(endTime) => updateCurrent({ endTime })} placeholder="Slutt" />
                <Field
                  value={current.location ?? ''}
                  onChangeText={(location) => updateCurrent({ location: location || null })}
                  placeholder="Sted"
                />
                <PrimaryButton label="Ferdig" onPress={() => setEditing(false)} />
              </>
            ) : (
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 18, color: PASTEL.ink }}>{summary}</Text>
            )}
            {error ? <Text style={{ fontFamily: fonts.body, color: PASTEL.danger }}>{error}</Text> : null}
            <PrimaryButton label={adding ? 'Legger til…' : 'Legg til'} onPress={() => void addCurrent()} />
            <GhostButton label="Hopp over" onPress={goNext} />
            <GhostButton label={editing ? 'Ferdig' : 'Endre'} onPress={() => setEditing((value) => !value)} />
            {added > 0 ? (
              <Text style={{ fontFamily: fonts.body, color: PASTEL.muted, textAlign: 'center' }}>{added} lagt til</Text>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
