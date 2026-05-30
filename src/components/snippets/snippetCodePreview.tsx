import { ScrollView, StyleSheet, Text, View } from 'react-native';

export function SnippetCodePreview({ code }: { code: string }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <View style={[styles.dot, { backgroundColor: '#ff6b6b' }]} />
        <View style={[styles.dot, { backgroundColor: '#ffd166' }]} />
        <View style={[styles.dot, { backgroundColor: '#40c9a2' }]} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Text style={styles.text}>{code || ' '}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d8e5e3',
    backgroundColor: '#102423',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#183433',
  },
  dot: { width: 9, height: 9, borderRadius: 9 },
  text: {
    minHeight: 120,
    padding: 14,
    fontFamily: 'monospace',
    color: '#e7fffb',
    lineHeight: 20,
  },
});
