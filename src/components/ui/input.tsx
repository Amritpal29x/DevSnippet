import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

export function Input(props: TextInputProps & { label?: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={styles.wrap}>
      {label ? null : null}
      <TextInput
        {...rest}
        placeholderTextColor="#999"
        style={[styles.input, style]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexShrink: 1, width: '100%' },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#111',
  },
});

