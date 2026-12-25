import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { getISOWeek } from 'date-fns';
import { BriefcaseGlyph, CategoryGlyph } from '@/components/calendar/CategoryGlyph';
import {
  CATEGORY_ORDER,
  isReadOnlyMark,
  memberForEvent,
  OVERLAY_MARK,
  SHIFT_BLOCK_MARK,
  WORK_BLOCK_MARK,
  type DisplayEvent,
} from '@/lib/calendarMarks';
import { getMemberColorMap, resolveCategoryVisuals } from '@/lib/categoryVisuals';
import { formatYmd } from '@/lib/dates';
import { buildSpanSegmentsByDate, isMultiDayEvent, maxSpanLane } from '@/lib/multiDaySpans';
import { fonts, PASTEL, withAlpha } from '@/lib/theme';
import type { HouseholdMember } from '@/lib/types';

const MAX_VISIBLE_MARKS = 3;

function markVisuals(event: DisplayEvent, members: HouseholdMember[]) {
  if (event.isShiftBlock) return SHIFT_BLOCK_MARK;
  if (event.isWorkBlock) return WORK_BLOCK_MARK;
  if (event.isOverlay) return OVERLAY_MARK;
  return resolveCategoryVisuals(event.category, getMemberColorMap(memberForEvent(members, event)));
}

function packMarks(events: DisplayEvent[]) {
  const sorted = [...events].sort((a, b) => {
    const aRank = CATEGORY_ORDER[a.category ?? 'other'] ?? 999;
    const bRank = CATEGORY_ORDER[b.category ?? 'other'] ?? 999;
    if (aRank !== bRank) return aRank - bRank;
    return (a.start_time || '').localeCompare(b.start_time || '');
  });
  return { shown: sorted.slice(0, MAX_VISIBLE_MARKS), overflow: Math.max(0, events.length - MAX_VISIBLE_MARKS) };
}

export function MonthGrid({
  monthDate,
  days,
  eventsByDate,
  neighbourEventsByDate,
  members,
  accent,
  marksVisible,
  todayKey,
  onPressDay,
  onLongPressDay,
}: {
  monthDate: Date;
  days: Date[];
  eventsByDate: Record<string, DisplayEvent[]>;
  neighbourEventsByDate: Record<string, DisplayEvent[]>;
  members: HouseholdMember[];
  accent: string;
  marksVisible: boolean;
  todayKey: string;
  onPressDay: (day: Date) => void;
  onLongPressDay: (day: Date) => void;
}) {
  const gridLine = withAlpha(accent, 0.82);
  const weekInk = withAlpha(accent, 0.88);
  const spanByDate = useMemo(
    () => buildSpanSegmentsByDate(days, eventsByDate, neighbourEventsByDate),
    [days, eventsByDate, neighbourEventsByDate],
  );
  const weeks = useMemo(() => {
    const rows: Date[][] = [];
    for (let index = 0; index < days.length; index += 7) rows.push(days.slice(index, index + 7));
    return rows;
  }, [days]);

  return (
    <View style={{ flex: 1 }}>
      {weeks.map((weekDays) => {
        const weekNum = getISOWeek(weekDays[0]);
        const weekLaneCount = Math.min(
          3,
          weekDays.reduce((max, day) => Math.max(max, maxSpanLane(spanByDate.get(formatYmd(day)) || []) + 1), 0),
        );
        return (
          <View key={formatYmd(weekDays[0])} style={{ flex: 1, flexDirection: 'row', borderTopWidth: 1.5, borderTopColor: gridLine }}>
            {weekDays.map((day, dayIndex) => {
              const key = formatYmd(day);
              const inMonth = day.getMonth() === monthDate.getMonth();
              const allEvents = eventsByDate[key] || neighbourEventsByDate[key] || [];
              const dayEvents = allEvents.filter((event) => !isMultiDayEvent(event));
              const spans = spanByDate.get(key) || [];
              const spanByLane = new Map(spans.map((segment) => [segment.lane, segment]));
              const marks = packMarks(dayEvents);
              const today = key === todayKey;
              const dateInk = inMonth ? accent : withAlpha(accent, 0.32);
              return (
                <Pressable
                  key={key}
                  onPress={() => onPressDay(day)}
                  onLongPress={() => onLongPressDay(day)}
                  style={{
                    flex: 1,
                    borderRightWidth: dayIndex < 6 ? 1.5 : 0,
                    borderRightColor: gridLine,
                    paddingTop: 2,
                    overflow: 'hidden',
                  }}
                >
                  {dayIndex === 0 ? (
                    <Text
                      style={{
                        position: 'absolute',
                        left: 4,
                        top: 2,
                        fontFamily: fonts.digits,
                        fontSize: 10,
                        color: weekInk,
                      }}
                    >
                      {weekNum}
                    </Text>
                  ) : null}
                  <View
                    style={{
                      alignSelf: 'center',
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: today ? 1.5 : 0,
                      borderColor: PASTEL.primary,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: fonts.digits,
                        fontSize: 20,
                        color: today ? PASTEL.primary : dateInk,
                      }}
                    >
                      {day.getDate()}
                    </Text>
                  </View>
                  <View style={{ flex: 1, opacity: marksVisible ? 1 : 0 }}>
                    {weekLaneCount > 0 ? (
                      <View style={{ gap: 3 }}>
                        {Array.from({ length: weekLaneCount }, (_, lane) => {
                          const segment = spanByLane.get(lane);
                          if (!segment) return <View key={`lane-${lane}`} style={{ height: 9 }} />;
                          const visuals = markVisuals(segment.event, members);
                          return (
                            <View key={segment.event.id} style={{ height: 9, justifyContent: 'center' }}>
                              <View
                                style={{
                                  height: 6,
                                  backgroundColor: visuals.rail,
                                  borderTopLeftRadius: segment.isStart ? 999 : 0,
                                  borderBottomLeftRadius: segment.isStart ? 999 : 0,
                                  borderTopRightRadius: segment.isEnd ? 999 : 0,
                                  borderBottomRightRadius: segment.isEnd ? 999 : 0,
                                }}
                              />
                            </View>
                          );
                        })}
                      </View>
                    ) : null}
                    <View style={{ marginTop: 'auto', alignItems: 'center', gap: 2, paddingBottom: 2 }}>
                      {marks.shown.map((event) => {
                        const visuals = markVisuals(event, members);
                        const fromWork = (event.sourceHouseholdKind || '').toLowerCase() === 'work';
                        return (
                          <View key={event.id} style={{ height: 18, alignItems: 'center', justifyContent: 'center' }}>
                            {event.isWorkBlock || event.isShiftBlock || (event.isOverlay && fromWork) ? (
                              <BriefcaseGlyph color={visuals.ink} />
                            ) : event.isOverlay ? (
                              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: OVERLAY_MARK.ink }} />
                            ) : (
                              <CategoryGlyph category={event.category} color={visuals.ink} />
                            )}
                          </View>
                        );
                      })}
                      {marks.overflow > 0 ? (
                        <Text style={{ fontFamily: fonts.digits, fontSize: 12, color: PASTEL.muted }}>+{marks.overflow}</Text>
                      ) : null}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

export function markTitle(event: DisplayEvent): string {
  if (event.isOverlay) return event.sourceHouseholdName || event.title;
  return event.title;
}

export { isReadOnlyMark };
