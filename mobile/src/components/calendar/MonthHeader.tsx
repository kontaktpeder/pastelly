import { Pressable, Text, View } from 'react-native';
import { VerticalText } from '@/components/calendar/VerticalText';
import {
  formatMonthHeaderLabel,
  HEADER_BAND_PX,
  HEADER_YEAR_COL_PX,
  HEADER_YEAR_STACK_RATIO,
  monthHeaderFontPx,
} from '@/lib/monthHeader';
import { fonts } from '@/lib/theme';

export function MonthHeader({
  date,
  width,
  color,
  paper,
  onPress,
}: {
  date: Date;
  width: number;
  color: string;
  paper: string;
  onPress: () => void;
}) {
  const month = formatMonthHeaderLabel(date);
  const fontSize = monthHeaderFontPx(month.label, month.showDot, width);
  const year = String(date.getFullYear());
  const yearSize = (fontSize * HEADER_YEAR_STACK_RATIO) / Math.max(year.length, 1);
  // Montserrat Black capitals sit in the upper part of the em box. Match that band
  // so the divider and year share the month baseline instead of the line-box bottom.
  const letterBand = Math.round(fontSize * 0.7);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${month.label} ${year}`}
      style={{
        height: HEADER_BAND_PX,
        backgroundColor: paper,
        paddingLeft: 12,
        paddingRight: 56,
        paddingBottom: 8,
        justifyContent: 'flex-end',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0, justifyContent: 'flex-end' }}>
          <Text
            numberOfLines={1}
            style={{
              fontFamily: fonts.calendar,
              fontSize,
              lineHeight: fontSize,
              color,
              textTransform: 'capitalize',
              letterSpacing: -fontSize * 0.04,
              includeFontPadding: false,
            }}
          >
            {month.label}
            {month.showDot ? (
              <Text
                style={{
                  fontFamily: fonts.calendar,
                  fontSize: fontSize * 0.62,
                  lineHeight: fontSize,
                  color,
                  marginLeft: fontSize * month.dotGapEm,
                }}
              >
                .
              </Text>
            ) : null}
          </Text>
        </View>
        <View
          style={{
            width: HEADER_YEAR_COL_PX,
            height: letterBand,
            marginBottom: Math.max(0, fontSize - letterBand),
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <View style={{ width: 1, height: letterBand, backgroundColor: color, opacity: 0.9 }} />
          <VerticalText
            text={year}
            size={yearSize}
            color={color}
            fontFamily={fonts.calendar}
            letterSpacing={-yearSize * 0.03}
          />
        </View>
      </View>
    </Pressable>
  );
}
