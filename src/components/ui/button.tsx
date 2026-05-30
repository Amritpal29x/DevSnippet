import { Pressable, StyleSheet, Text, type TextStyle, ViewStyle } from 'react-native';

export function Button({
  onPress,
  disabled,
  title,
  style,
  textStyle,
}: {
  onPress?: () => void;
  disabled?: boolean;
  title: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.base,
        disabled ? styles.disabled : null,
        pressed && !disabled ? styles.pressed : null,
        style,
      ]}>
      <Text style={[styles.text, disabled ? styles.textDisabled : null, textStyle]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: '#3478f6',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
  disabled: { backgroundColor: '#999' },
  text: { color: 'white', fontWeight: '600' },
  textDisabled: { color: '#eaeaea' },
});

