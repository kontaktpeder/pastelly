import { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { fonts, PASTEL } from '@/lib/theme';

export function Screen({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.screen, style]}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Body({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return <Text style={[styles.body, muted && styles.muted]}>{children}</Text>;
}

export function Field(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={PASTEL.muted}
      {...props}
      style={[styles.field, props.style]}
    />
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.primary, (pressed || disabled) && styles.dim]}
    >
      <Text style={styles.primaryLabel}>{label}</Text>
    </Pressable>
  );
}

export function GhostButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.ghost}>
      <Text style={styles.ghostLabel}>{label}</Text>
    </Pressable>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PASTEL.paper,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 32,
    color: PASTEL.ink,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 22,
    color: PASTEL.ink,
  },
  muted: {
    color: PASTEL.muted,
  },
  field: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: PASTEL.line,
    paddingHorizontal: 16,
    fontFamily: fonts.body,
    fontSize: 17,
    color: PASTEL.ink,
    backgroundColor: PASTEL.paper,
  },
  primary: {
    minHeight: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PASTEL.green,
  },
  primaryLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    color: PASTEL.greenInk,
  },
  ghost: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  ghostLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: PASTEL.ink,
    textDecorationLine: 'underline',
  },
  dim: {
    opacity: 0.6,
  },
  error: {
    fontFamily: fonts.bodyMedium,
    color: PASTEL.danger,
    fontSize: 14,
  },
});
