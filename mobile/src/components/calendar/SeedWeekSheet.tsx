import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { format, parseISO } from 'date-fns';
import { nb } from 'date-fns/locale';
import {
  BriefcaseBusiness,
  Dumbbell,
  Headphones,
  Heart,
  Plane,
  Sparkles,
  Users,
  UtensilsCrossed,
  Wine,
  type LucideIcon,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DAY_PART_LABELS } from '@/lib/dates';
import {
  buildSeedEvents,
  defaultPlacementFor,
  nextDays,
  SEED_DAY_PARTS,
  SEED_TEMPLATES,
  type SeedDayPart,
  type SeedPlacement,
  type SeedTemplateId,
} from '@/lib/seedWeek';
import { supabase } from '@/lib/supabase';
import { fonts, PASTEL, withAlpha } from '@/lib/theme';

const ICONS: Record<SeedTemplateId, LucideIcon> = {
  training: Dumbbell,
  dinner_home: UtensilsCrossed,
  dinner_out: Wine,
  work_late: BriefcaseBusiness,
  date_night: Heart,
  friends: Users,
  weekend: Plane,
  alone_time: Headphones,
  chores: Sparkles,
};

export function SeedWeekSheet({
  visible,
  householdId,
  onClose,
  onCreated,
}: {
  visible: boolean;
  householdId: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<'pick' | 'place'>('pick');
  const [selected, setSelected] = useState<Set<SeedTemplateId>>(() => new Set());
  const [placements, setPlacements] = useState<SeedPlacement[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dayOptions = useMemo(() => nextDays(new Date(), 7), []);

  if (!visible) return null;

  const toggle = (id: SeedTemplateId) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const goPlace = () => {
    if (selected.size === 0) return;
    setPlacements([...selected].map((id) => defaultPlacementFor(id)));
    setStep('place');
  };

  const updatePlacement = (id: SeedTemplateId, patch: Partial<Pick<SeedPlacement, 'date' | 'dayPart'>>) => {
    setPlacements((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const submit = async () => {
    if (placements.length === 0) return;
    setSaving(true);
    setError('');
    try {
      for (const event of buildSeedEvents(placements)) {
        const { error: createError } = await supabase.rpc('create_event_for_current_member', {
          p_household_id: householdId,
          p_title: event.title,
          p_event_date: event.event_date,
          p_end_date: event.end_date,
          p_day_part: event.day_part,
          p_day_part_start: event.day_part,
          p_day_part_end: event.day_part,
          p_visibility_type: 'all_members',
          p_category: event.category,
          p_hide_from_other_calendars: false,
        });
        if (createError) throw createError;
      }
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kunne ikke legge inn uka.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(58,42,56,0.28)' }} onPress={onClose} />
        <View
          style={{
            maxHeight: '86%',
            backgroundColor: PASTEL.calendarPaper,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingTop: 16,
          }}
        >
          <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
            <Text style={{ fontFamily: fonts.display, fontSize: 24, color: PASTEL.ink }}>
              {step === 'pick' ? 'Fyll inn uka' : 'Når skjer det?'}
            </Text>
            <Text style={{ marginTop: 4, fontFamily: fonts.body, fontSize: 14, color: PASTEL.muted }}>
              {step === 'pick'
                ? 'Gjør det enkelt å planlegge — legg inn noen ting dere allerede vet, så ser dere når dere har planer.'
                : 'Velg dag og del av dagen. Du kan finjustere senere.'}
            </Text>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 10 }}>
            {step === 'pick'
              ? SEED_TEMPLATES.map((template) => {
                  const active = selected.has(template.id);
                  const Icon = ICONS[template.id];
                  return (
                    <Pressable
                      key={template.id}
                      onPress={() => toggle(template.id)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        borderRadius: 12,
                        paddingVertical: 12,
                        paddingHorizontal: 16,
                        backgroundColor: active ? withAlpha(PASTEL.primary, 0.2) : withAlpha(PASTEL.ink, 0.06),
                        borderWidth: active ? 2 : 0,
                        borderColor: PASTEL.primary,
                      }}
                    >
                      <Icon size={18} color={PASTEL.ink} strokeWidth={2.4} />
                      <Text style={{ flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: PASTEL.ink }}>
                        {template.title}
                      </Text>
                    </Pressable>
                  );
                })
              : placements.map((placement) => {
                  const template = SEED_TEMPLATES.find((item) => item.id === placement.id)!;
                  const Icon = ICONS[placement.id];
                  return (
                    <View
                      key={placement.id}
                      style={{ borderRadius: 16, padding: 16, gap: 12, backgroundColor: withAlpha(PASTEL.ink, 0.05) }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Icon size={16} color={PASTEL.ink} strokeWidth={2.4} />
                        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: PASTEL.ink }}>{template.title}</Text>
                      </View>
                      <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 12, color: PASTEL.muted }}>Dato</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                        {dayOptions.map((day) => {
                          const key = format(day, 'yyyy-MM-dd');
                          const active = placement.date === key;
                          return (
                            <Pressable
                              key={key}
                              onPress={() => updatePlacement(placement.id, { date: key })}
                              style={{
                                minWidth: 52,
                                borderRadius: 12,
                                paddingVertical: 8,
                                paddingHorizontal: 10,
                                alignItems: 'center',
                                backgroundColor: active ? withAlpha(PASTEL.primary, 0.25) : PASTEL.paper,
                                borderWidth: active ? 2 : 0,
                                borderColor: PASTEL.primary,
                              }}
                            >
                              <Text style={{ fontFamily: fonts.body, fontSize: 10, textTransform: 'uppercase', color: PASTEL.muted }}>
                                {format(day, 'EEE', { locale: nb })}
                              </Text>
                              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: PASTEL.ink }}>{format(day, 'd')}</Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                      <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 12, color: PASTEL.muted }}>Del av dagen</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {SEED_DAY_PARTS.map((part) => {
                          const active = placement.dayPart === part;
                          return (
                            <Pressable
                              key={part}
                              onPress={() => updatePlacement(placement.id, { dayPart: part as SeedDayPart })}
                              style={{
                                borderRadius: 12,
                                paddingVertical: 8,
                                paddingHorizontal: 12,
                                backgroundColor: active ? withAlpha(PASTEL.primary, 0.25) : PASTEL.paper,
                                borderWidth: active ? 2 : 0,
                                borderColor: PASTEL.primary,
                              }}
                            >
                              <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 12, color: PASTEL.ink }}>
                                {DAY_PART_LABELS[part]}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      <Text style={{ fontFamily: fonts.body, fontSize: 11, color: PASTEL.muted }}>
                        {format(parseISO(placement.date), 'EEEE d. MMM', { locale: nb })}
                        {' · '}
                        {DAY_PART_LABELS[placement.dayPart]}
                      </Text>
                    </View>
                  );
                })}
            {error ? <Text style={{ fontFamily: fonts.body, color: PASTEL.danger }}>{error}</Text> : null}
          </ScrollView>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: Math.max(12, insets.bottom), gap: 8 }}>
            {step === 'pick' ? (
              <>
                <Pressable
                  onPress={goPlace}
                  disabled={selected.size === 0}
                  style={{
                    minHeight: 48,
                    borderRadius: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: PASTEL.green,
                    opacity: selected.size === 0 ? 0.4 : 1,
                  }}
                >
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: PASTEL.greenInk }}>
                    {selected.size === 0 ? 'Velg noe først' : `Neste · ${selected.size} valgt`}
                  </Text>
                </Pressable>
                <Pressable onPress={onClose} style={{ alignItems: 'center', paddingVertical: 8 }}>
                  <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 14, color: PASTEL.muted, textDecorationLine: 'underline' }}>
                    Hopp over
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable
                  onPress={() => void submit()}
                  disabled={saving}
                  style={{
                    minHeight: 48,
                    borderRadius: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: PASTEL.green,
                    opacity: saving ? 0.4 : 1,
                  }}
                >
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: PASTEL.greenInk }}>
                    {saving ? 'Legger inn...' : `Legg inn ${placements.length} ting`}
                  </Text>
                </Pressable>
                <Pressable onPress={() => setStep('pick')} disabled={saving} style={{ alignItems: 'center', paddingVertical: 8 }}>
                  <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 14, color: PASTEL.muted, textDecorationLine: 'underline' }}>
                    Tilbake
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
