import { useState } from 'react';
import { Text, View, type TextStyle } from 'react-native';

/**
 * Sideways label like CSS `writing-mode: vertical-rl; text-orientation: mixed`.
 * The first character sits at the top. The line is measured at its natural
 * width, then rotated around the center of a box that matches that length.
 */
export function VerticalText({
  text,
  size,
  color,
  fontFamily,
  letterSpacing = 0,
  uppercase = false,
}: {
  text: string;
  size: number;
  color: string;
  fontFamily: string;
  letterSpacing?: number;
  uppercase?: boolean;
}) {
  const [span, setSpan] = useState(Math.max(size, Math.ceil(size * text.length * 0.78)));
  const label = uppercase ? text.toUpperCase() : text;
  const type: TextStyle = {
    fontFamily,
    fontSize: size,
    lineHeight: size,
    color,
    letterSpacing,
    includeFontPadding: false,
  };

  return (
    <View style={{ width: size, height: span, overflow: 'visible' }}>
      <Text
        onLayout={(event) => {
          const next = Math.ceil(event.nativeEvent.layout.width);
          if (next > size && Math.abs(next - span) > 0.5) setSpan(next);
        }}
        style={[
          type,
          {
            position: 'absolute',
            left: (size - span) / 2,
            top: (span - size) / 2,
            transform: [{ rotate: '90deg' }],
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}
