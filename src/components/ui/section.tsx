import { StyleSheet, View, type ViewProps } from 'react-native';

export function Section({ style, ...props }: ViewProps) {
  return <View {...props} style={[styles.section, style]} />;
}

const styles = StyleSheet.create({
  section: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
});

