import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { format } from 'date-fns';
import { nb } from 'date-fns/locale';
import { Image as ImageIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BriefcaseGlyph, CategoryGlyph } from '@/components/calendar/CategoryGlyph';
import { VerticalText } from '@/components/calendar/VerticalText';
import { getMemberColorMap, resolveCategoryVisuals } from '@/lib/categoryVisuals';
import {
  memberForEvent,
  OVERLAY_MARK,
  SHIFT_BLOCK_MARK,
  WORK_BLOCK_MARK,
  type DisplayEvent,
} from '@/lib/calendarMarks';
import { addressLabel, dayEventDetail, sheetTimeLines } from '@/lib/daySheet';
import { fonts, monthAccent, PASTEL, textOnStrong, withAlpha } from '@/lib/theme';
import type { HouseholdMember } from '@/lib/types';

function rowMark(event: DisplayEvent, members: HouseholdMember[]) {
  if (event.isShiftBlock) return { kind: 'briefcase' as const, color: SHIFT_BLOCK_MARK.ink };
  if (event.isWorkBlock) return { kind: 'briefcase' as const, color: WORK_BLOCK_MARK.ink };
  if (event.isOverlay) {
    const fromWork = (event.sourceHouseholdKind || '').toLowerCase() === 'work';
    return fromWork ? { kind: 'briefcase' as const, color: OVERLAY_MARK.ink } : null;
  }
  const member = memberForEvent(members, event);
  return {
    kind: 'category' as const,
    category: event.category,
    color: resolveCategoryVisuals(event.category, getMemberColorMap(member)).ink,
  };
}

function detailLines(event: DisplayEvent): string[] {
  const lines: string[] = [];
  const detail = dayEventDetail(event);
  if (detail) lines.push(detail);
  if (event.isShiftBlock) lines.push('Fra Planday. Vakten endres der.');
  else if (event.isWorkBlock) lines.push('Fra Work. Bemanningen ligger der, og vakten endres der.');
  else if (event.isOverlay) lines.push('Vises her fra en annen kalender som tidspunkt');
  if (event.location) lines.push(addressLabel(event.location));
  return lines;
}

export function DaySheet({
  date,
  events,
  members,
  canSeedWeek,
  onClose,
  onPickEvent,
  onCreate,
  onImport,
  onSeedWeek,
}: {
  date: Date | null;
  events: DisplayEvent[];
  members: HouseholdMember[];
  canSeedWeek: boolean;
  onClose: () => void;
  onPickEvent: (event: DisplayEvent) => void;
  onCreate: () => void;
  onImport: () => void;
  onSeedWeek: () => void;
}) {
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  if (!date) return null;

  const accent = monthAccent(date);
  const onAccent = textOnStrong(accent);
  const weekday = format(date, 'EEEE', { locale: nb });
  const month = format(date, 'MMMM', { locale: nb });
  const year = format(date, 'yyyy');
  const dayNum = format(date, 'd');
  const rule = withAlpha(accent, 0.4);
  const sorted = [...events].sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));
  const showSeed = canSeedWeek && events.length === 0;

  const weekH = 16;
  const budget = Math.min(height * 0.2, 128);
  let dayPx = Math.min(92, Math.max(48, budget - weekH));
  const perDigit = dayNum.length > 1 ? 1.28 : 0.92;
  dayPx = Math.min(dayPx, Math.max(48, (width - 40 - 78) / perDigit));
  const monthPx = Math.min(16, Math.max(11, (dayPx * 0.92) / Math.max(month.length * 0.72, 1)));
  const yearPx = Math.max(10, monthPx * 0.72);
  const sheetHeight = Math.round(height * 0.55);

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(58,42,56,0.28)' }} onPress={onClose} />
        <View
          style={{
            height: sheetHeight,
            backgroundColor: PASTEL.calendarPaper,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingTop: 10,
          }}
        >
          <View style={{ alignItems: 'center', paddingBottom: 8 }}>
            <View style={{ width: 42, height: 4, borderRadius: 2, backgroundColor: withAlpha(accent, 0.45) }} />
          </View>
          <View style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12 }}>
              <View accessibilityLabel={format(date, 'EEEE d. MMMM yyyy', { locale: nb })}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      style={{
                        fontFamily: fonts.calendar,
                        fontSize: 11,
                        lineHeight: 11,
                        letterSpacing: 2.2,
                        textTransform: 'uppercase',
                        color: accent,
                      }}
                    >
                      {weekday}
                    </Text>
                    <Text
                      style={{
                        marginTop: 4,
                        fontFamily: fonts.calendar,
                        fontSize: dayPx,
                        lineHeight: dayPx * 0.78,
                        color: accent,
                        letterSpacing: -dayPx * 0.04,
                      }}
                    >
                      {dayNum}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: dayPx }}>
                    <View style={{ width: 1, height: dayPx * 0.74, backgroundColor: accent }} />
                    <VerticalText text={month} size={monthPx} color={accent} fontFamily={fonts.calendar} uppercase letterSpacing={-0.3} />
                    <VerticalText text={year} size={yearPx} color={accent} fontFamily={fonts.calendar} letterSpacing={-0.2} />
                  </View>
                </View>
                <View style={{ marginTop: 12, height: 1, backgroundColor: withAlpha(accent, 0.55) }} />
              </View>

              {sorted.length === 0 ? (
                <View style={{ alignItems: 'center', paddingVertical: 32, paddingHorizontal: 8 }}>
                  <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 18, color: PASTEL.ink }}>Dagen er tom</Text>
                  <Text style={{ marginTop: 4, fontFamily: fonts.body, fontSize: 16, color: PASTEL.muted, textAlign: 'center' }}>
                    {showSeed
                      ? 'Fyll inn uka på et par trykk — så ser kalenderen levende ut'
                      : 'Ingen aktiviteter planlagt'}
                  </Text>
                </View>
              ) : (
                sorted.map((event, index) => {
                  const time = sheetTimeLines(event);
                  const mark = rowMark(event, members);
                  const details = detailLines(event);
                  return (
                    <Pressable
                      key={event.id}
                      onPress={() => onPickEvent(event)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'stretch',
                        gap: 12,
                        paddingVertical: 14,
                        borderBottomWidth: index === sorted.length - 1 ? 0 : 1,
                        borderBottomColor: rule,
                      }}
                    >
                      <View style={{ width: 74, paddingTop: 2 }}>
                        <Text
                          style={{
                            fontFamily: fonts.bodyBold,
                            fontSize: time.clock ? 15 : 13,
                            color: PASTEL.ink,
                          }}
                        >
                          {time.primary}
                        </Text>
                        {time.secondary ? (
                          <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 15, color: withAlpha(PASTEL.ink, 0.75) }}>
                            {time.secondary}
                          </Text>
                        ) : null}
                      </View>
                      <View style={{ width: 1, marginVertical: 2, backgroundColor: rule }} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                          <View style={{ marginTop: 2 }}>
                            {mark?.kind === 'briefcase' ? <BriefcaseGlyph color={mark.color} size={16} /> : null}
                            {mark?.kind === 'category' ? (
                              <CategoryGlyph category={mark.category} color={mark.color} size={16} />
                            ) : null}
                          </View>
                          <Text style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 22, color: PASTEL.ink }}>
                            {event.title}
                          </Text>
                        </View>
                        {details.map((line) => (
                          <Text
                            key={line}
                            style={{
                              marginTop: 2,
                              marginLeft: mark ? 24 : 0,
                              fontFamily: fonts.body,
                              fontSize: 16,
                              lineHeight: 21,
                              color: PASTEL.muted,
                            }}
                          >
                            {line}
                          </Text>
                        ))}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>

          <View
            style={{
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: Math.max(12, insets.bottom),
              gap: 8,
              backgroundColor: PASTEL.calendarPaper,
            }}
          >
            {showSeed ? (
              <Pressable
                onPress={onSeedWeek}
                style={{
                  minHeight: 48,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: PASTEL.primary,
                }}
              >
                <Text style={{ fontFamily: fonts.bodyBold, color: '#fff', fontSize: 16 }}>Fyll inn uka</Text>
              </Pressable>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                onPress={onImport}
                accessibilityLabel="Fra bilde"
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: withAlpha(PASTEL.ink, 0.2),
                }}
              >
                <ImageIcon size={18} color={PASTEL.ink} strokeWidth={2.2} />
              </Pressable>
              <Pressable
                onPress={onCreate}
                style={{
                  flex: 1,
                  height: 48,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: accent,
                  flexDirection: 'row',
                  gap: 8,
                }}
              >
                <Text style={{ fontFamily: fonts.bodyBold, color: onAccent, fontSize: 18, lineHeight: 20 }}>+</Text>
                <Text style={{ fontFamily: fonts.bodyBold, color: onAccent, fontSize: 16 }}>Ny aktivitet</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
