import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { Input } from '@/components/ui/input';
import { SnippetListItem } from '@/components/snippets/snippetListItem';
import { SnippetRepository, type Snippet } from '@/repositories/SnippetRepository';
import { pushToSnippetDetails } from '@/lib/router';

const repo = new SnippetRepository();

export default function FavoritesScreen() {
  const [query, setQuery] = useState('');
  const [snippets, setSnippets] = useState<Snippet[]>([]);

  const refresh = useCallback(async () => setSnippets(await repo.listFavorites()), []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return snippets;
    return snippets.filter((s) => {
      return (
        s.title.toLowerCase().includes(q) ||
        s.language.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.tags.join(', ').toLowerCase().includes(q)
      );
    });
  }, [snippets, query]);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.kicker}>Quick access</Text>
          <Text style={styles.title}>Favorites</Text>
        </View>

        <View style={styles.searchPanel}>
          <Input value={query} onChangeText={setQuery} placeholder="Search saved favorites" />
        </View>

        <View style={styles.list}>
          {filtered.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Nothing starred yet</Text>
              <Text style={styles.emptyText}>Mark important snippets as favorites to keep them close.</Text>
            </View>
          ) : null}

          {filtered.map((s) => (
            <SnippetListItem
              key={s.id}
              snippet={s}
              onPress={() => pushToSnippetDetails(s.id)}
              onToggleFavorite={() => {
                repo.toggleFavorite(s.id, false).then(refresh);
              }}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f8f7' },
  content: { padding: 16, paddingBottom: 34, gap: 14 },
  header: { backgroundColor: '#2c7477', borderRadius: 8, padding: 18 },
  kicker: { color: '#c9efea', fontWeight: '800', textTransform: 'uppercase', fontSize: 12 },
  title: { color: '#ffffff', fontSize: 30, fontWeight: '900', marginTop: 6 },
  searchPanel: { backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', padding: 12 },
  list: { gap: 12 },
  empty: { backgroundColor: '#ffffff', borderRadius: 8, padding: 18, borderWidth: 1, borderColor: '#dfe8e6' },
  emptyTitle: { color: '#102423', fontWeight: '900', fontSize: 18 },
  emptyText: { color: '#637674', marginTop: 6, lineHeight: 20 },
});
