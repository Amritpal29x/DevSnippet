import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { Input } from '@/components/ui/input';
import { SnippetListItem } from '@/components/snippets/snippetListItem';

import { SnippetRepository, type Snippet } from '@/repositories/SnippetRepository';
import { pushToNewSnippet, pushToSnippetDetails } from '@/lib/router';

const repo = new SnippetRepository();

const quickLanguages = ['all', 'ts', 'js', 'python', 'sql'];

export default function HomeScreen() {
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('all');
  const [tags, setTags] = useState('');
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const parsedTags = useMemo(() => tags.split(',').map((t) => t.trim()).filter(Boolean), [tags]);

  const refresh = useCallback(async () => {
    const rows = await repo.searchSnippets({
      query,
      language: language === 'all' ? '' : language,
      tags: parsedTags,
      favoritesOnly: false,
    });
    setSnippets(rows);
  }, [language, parsedTags, query]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const favoriteCount = snippets.filter((s) => s.isFavorite).length;
  const languageCount = new Set(snippets.map((s) => s.language)).size;

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              refresh().finally(() => setRefreshing(false));
            }}
          />
        }>
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.kicker}>Offline Developer vault</Text>
              <Text style={styles.title}>Code snippets</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Create new snippet"
                onPress={pushToNewSnippet}
                style={({ pressed }) => [styles.createSnippetButton, pressed ? styles.createSnippetButtonPressed : null]}>
                <Text style={styles.createSnippetButtonText}>Create New Snippet</Text>
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create a new code snippet"
              onPress={pushToNewSnippet}
              android_ripple={{ color: '#cfe0dd' }}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={({ pressed }) => [styles.newButton, pressed ? styles.newButtonPressed : null]}>
              <Text style={styles.newButtonText}>+</Text>
            </Pressable>
          </View>

          <View style={styles.stats}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{snippets.length}</Text>
              <Text style={styles.statLabel}>Snippets</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{favoriteCount}</Text>
              <Text style={styles.statLabel}>Favorites</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{languageCount}</Text>
              <Text style={styles.statLabel}>Languages</Text>
            </View>
          </View>
        </View>

        <View style={styles.searchPanel}>
          <Input value={query} onChangeText={setQuery} placeholder="Search title, code, or tags" />
          <Input value={tags} onChangeText={setTags} placeholder="Filter tags: auth, ui, hooks" />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {quickLanguages.map((lang) => (
              <Pressable
                key={lang}
                onPress={() => setLanguage(lang)}
                style={[styles.chip, language === lang ? styles.chipActive : null]}>
                <Text style={[styles.chipText, language === lang ? styles.chipTextActive : null]}>
                  {lang === 'all' ? 'All' : lang}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Library</Text>
          <Text style={styles.sectionMeta}>SQLite local-first</Text>
        </View>

        <View style={styles.list}>
          {snippets.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No snippets found</Text>
              <Text style={styles.emptyText}>Create your first reusable code block and it will stay available offline.</Text>
            </View>
          ) : null}

          {snippets.map((s) => (
            <SnippetListItem
              key={s.id}
              snippet={s}
              onPress={() => pushToSnippetDetails(s.id)}
              onToggleFavorite={() => {
                repo.toggleFavorite(s.id, !s.isFavorite).then(refresh);
              }}
            />
          ))}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f8f7' },
  content: { padding: 16, paddingBottom: 34, gap: 10 },
  hero: { backgroundColor: '#2c7477', borderRadius: 18, padding: 18, gap: 8},
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  kicker: { color: '#c9efea', fontWeight: '700', fontSize: 13 },
  title: { color: '#ffffff', fontSize: 30, fontWeight: '900', marginTop: 5 },
  createSnippetButton: {
    alignSelf: 'flex-start',
    marginTop: 12,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  createSnippetButtonPressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  createSnippetButtonText: { color: '#2c7477', fontWeight: '900', fontSize: 14 },
  newButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newButtonPressed: { opacity: 0.75, transform: [{ scale: 0.96 }] },
  newButtonText: { color: '#2c7477', fontSize: 30, lineHeight: 34, fontWeight: '500' },
  stats: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, backgroundColor: '#effcfa', borderRadius: 8, padding: 12 },
  statValue: { fontSize: 24, fontWeight: '900', color: '#102423' },
  statLabel: { color: '#58706d', marginTop: 3, fontWeight: '600' },
  searchPanel: { backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', padding: 12, gap: 10 },
  chips: { gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: '#d6e3e1' },
  chipActive: { backgroundColor: '#2c7477', borderColor: '#2c7477' },
  chipText: { color: '#40514f', fontWeight: '700', textTransform: 'uppercase', fontSize: 12 },
  chipTextActive: { color: '#ffffff' },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  sectionTitle: { color: '#102423', fontSize: 22, fontWeight: '900' },
  sectionMeta: { color: '#6b7f7c', fontWeight: '700' },
  list: { gap: 12 },
  empty: { backgroundColor: '#ffffff', borderRadius: 8, padding: 18, borderWidth: 1, borderColor: '#dfe8e6' },
  emptyTitle: { color: '#102423', fontWeight: '900', fontSize: 18 },
  emptyText: { color: '#637674', marginTop: 6, lineHeight: 20 },
});
