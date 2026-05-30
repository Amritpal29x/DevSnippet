import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Snippet } from '@/repositories/SnippetRepository';

export function SnippetListItem({
  snippet,
  onPress,
  onToggleFavorite,
}: {
  snippet: Snippet;
  onPress?: () => void;
  onToggleFavorite?: () => void;
}) {
  const preview = snippet.code.replace(/\s+/g, ' ').trim();

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.item, pressed ? styles.pressed : null]}>
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <View style={styles.metaRow}>
            <Text style={styles.language}>{snippet.language || 'plain'}</Text>
            <Text style={styles.dot}>/</Text>
            <Text style={styles.updated}>{new Date(snippet.updatedAt).toLocaleDateString()}</Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {snippet.title}
          </Text>
        </View>
        <Pressable
          onPress={onToggleFavorite}
          hitSlop={10}
          style={({ pressed }) => [styles.favBtn, snippet.isFavorite ? styles.favBtnActive : null, pressed ? { opacity: 0.75 } : null]}>
          <Text style={[styles.favText, snippet.isFavorite ? styles.favTextActive : null]}>
            {snippet.isFavorite ? '★' : '☆'}
          </Text>
        </Pressable>
      </View>

      <Text style={styles.preview} numberOfLines={2}>
        {preview || 'No code saved yet.'}
      </Text>

      <View style={styles.tags}>
        {snippet.tags.slice(0, 4).map((tag) => (
          <Text key={tag} style={styles.tag}>
            #{tag}
          </Text>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dfe8e6',
    padding: 14,
    backgroundColor: '#ffffff',
    gap: 10,
  },
  pressed: { opacity: 0.86 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  language: {
    color: '#28787c',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  dot: { color: '#9aa7a5', fontSize: 12 },
  updated: { color: '#687775', fontSize: 12 },
  title: { marginTop: 4, fontSize: 17, fontWeight: '800', color: '#102423' },
  preview: {
    color: '#445452',
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: {
    backgroundColor: '#edf7f5',
    color: '#28787c',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: '700',
  },
  favBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: '#d6e3e1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fbfb',
  },
  favBtnActive: { backgroundColor: '#ffe9bd', borderColor: '#f0bd54' },
  favText: { fontSize: 18, color: '#7a8886' },
  favTextActive: { color: '#9a6800' },
});
