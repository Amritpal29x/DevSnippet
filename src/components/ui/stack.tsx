import { StyleSheet, View, type ViewProps } from 'react-native';

export function Stack({ style, children, ...props }: ViewProps) {
  return (
    <View {...props} style={[styles.stack, style]}>
      {children}
    </View>
  );
}

export function HStack({ style, children, ...props }: ViewProps) {
  return (
    <View {...props} style={[styles.hstack, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 10 },
  hstack: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});

