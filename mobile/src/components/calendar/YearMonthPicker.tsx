import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { format } from 'date-fns';
import { nb } from 'date-fns/locale';
import { fonts, monthAccent, PASTEL } from '@/lib/theme';

const PICKER_GRAY = '#6B6560';

function decadeStartFor(year: number) {
  return Math.floor(year / 12) * 12;
}

export function YearMonthPicker({
  year,
  month,
  onJumpToMonth,
  onClose,
}: {
  year: number;
  month: number;
  onJumpToMonth: (date: Date) => void;
  onClose: () => void;
}) {
  const now = new Date();
  const [mode, setMode] = useState<'month' | 'year'>('month');
  const [viewYear, setViewYear] = useState(year);
  const [decadeStart, setDecadeStart] = useState(() => decadeStartFor(year));
  const years = Array.from({ length: 12 }, (_, index) => decadeStart + index);
  const months = Array.from({ length: 12 }, (_, index) => index);

  const page = (direction: -1 | 1) => {
    if (mode === 'month') setViewYear((value) => value + direction);
    else setDecadeStart((value) => value + direction * 12);
  };

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(58,42,56,0.28)' }} onPress={onClose} />
      <View
        style={{
          height: '52%',
          backgroundColor: PASTEL.calendarPaper,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingHorizontal: 12,
          paddingTop: 10,
          paddingBottom: 16,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8 }}>
          <Pressable onPress={() => page(-1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: PICKER_GRAY, fontSize: 28 }}>‹</Text>
          </Pressable>
          {mode === 'month' ? (
            <Pressable
              onPress={() => {
                setDecadeStart(decadeStartFor(viewYear));
                setMode('year');
              }}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}
            >
              <Text style={{ fontFamily: fonts.digits, fontSize: 40, color: PICKER_GRAY }}>{viewYear} ▾</Text>
            </Pressable>
          ) : (
            <Text style={{ fontFamily: fonts.digits, fontSize: 26, color: PICKER_GRAY }}>
              {decadeStart}–{decadeStart + 11}
            </Text>
          )}
          <Pressable onPress={() => page(1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: PICKER_GRAY, fontSize: 28 }}>›</Text>
          </Pressable>
        </View>

        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap' }}>
          {(mode === 'month' ? months : years).map((value) => {
            const isMonth = mode === 'month';
            const accent = isMonth ? monthAccent(new Date(viewYear, value, 1)) : PICKER_GRAY;
            const today = isMonth
              ? now.getFullYear() === viewYear && now.getMonth() === value
              : now.getFullYear() === value;
            const selected = isMonth && viewYear === year && value === month;
            return (
              <Pressable
                key={value}
                onPress={() => {
                  if (isMonth) {
                    onJumpToMonth(new Date(viewYear, value, 1));
                    onClose();
                    return;
                  }
                  setViewYear(value);
                  setMode('month');
                }}
                style={{
                  width: '33.333%',
                  height: '25%',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 16,
                  backgroundColor: selected ? 'rgba(107,101,96,0.08)' : 'transparent',
                }}
              >
                <Text
                  style={{
                    fontFamily: isMonth ? fonts.calendar : fonts.digits,
                    fontSize: isMonth ? 24 : 28,
                    color: accent,
                    textTransform: 'capitalize',
                  }}
                >
                  {isMonth ? format(new Date(viewYear, value, 1), 'MMM', { locale: nb }) : value}
                </Text>
                {today ? (
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: accent, marginTop: 4 }} />
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => {
            onJumpToMonth(new Date(now.getFullYear(), now.getMonth(), 1));
            onClose();
          }}
          style={{ alignItems: 'center', paddingTop: 4 }}
        >
          <Text style={{ fontFamily: fonts.bodyBold, color: PICKER_GRAY, opacity: 0.72 }}>I dag</Text>
        </Pressable>
      </View>
    </Modal>
  );
}
