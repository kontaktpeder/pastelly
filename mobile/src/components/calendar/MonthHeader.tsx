import { Pressable, Text, View } from 'react-native';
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
  const digitSize = (fontSize * HEADER_YEAR_STACK_RATIO) / Math.max(year.length, 1);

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
            }}
          >
            {month.label}
            {month.showDot ? (
              <Text style={{ fontFamily: fonts.calendar, fontSize: fontSize * 0.62, color }}>.</Text>
            ) : null}
          </Text>
        </View>
        <View
          style={{
            width: HEADER_YEAR_COL_PX,
            height: fontSize,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <View style={{ width: 1, alignSelf: 'stretch', backgroundColor: color, opacity: 0.9 }} />
          <View style={{ width: digitSize, height: fontSize, justifyContent: 'space-between', alignItems: 'center' }}>
            {year.split('').map((digit, index) => (
              <Text
                key={`${digit}-${index}`}
                style={{
                  fontFamily: fonts.calendar,
                  fontSize: digitSize,
                  lineHeight: digitSize,
                  color,
                  includeFontPadding: false,
                }}
              >
                {digit}
              </Text>
            ))}
          </View>
        </View>
      </View>
    </Pressable>
  );
}
