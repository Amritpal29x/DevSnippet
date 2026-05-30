import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Input } from '@/components/ui/input';
import { SnippetCodePreview } from '@/components/snippets/snippetCodePreview';
import { SnippetRepository } from '@/repositories/SnippetRepository';
import { router } from 'expo-router';

const repo = new SnippetRepository();
const languageHints = ['ts', 'js', 'python', 'sql', 'css', 'bash'];

export default function NewSnippetScreen() {
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('ts');
  const [tags, setTags] = useState('');
  const [code, setCode] = useState('');
  const [favorite, setFavorite] = useState(false);

  const create = async () => {
    const parsedTags = tags.split(',').map((t) => t.trim()).filter(Boolean);

    if (!title.trim() || !code.trim()) {
      Alert.alert('Missing details', 'Add a title and code before saving.');
      return;
    }

    const created = await repo.createSnippet({
      title: title.trim(),
      language: language.trim() || 'plain',
      tags: parsedTags,
      code,
      isFavorite: favorite,
    });

    router.replace(`/snippets/${created.id}` as any);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.kicker}>Create snippet</Text>
          <Text style={styles.title}>Save reusable code</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Title</Text>
          <Input value={title} onChangeText={setTitle} placeholder="Debounced search hook" />

          <Text style={styles.label}>Language</Text>
          <Input value={language} onChangeText={setLanguage} placeholder="ts" />
          <View style={styles.chips}>
            {languageHints.map((hint) => (
              <Pressable key={hint} onPress={() => setLanguage(hint)} style={[styles.chip, language === hint ? styles.chipActive : null]}>
                <Text style={[styles.chipText, language === hint ? styles.chipTextActive : null]}>{hint}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Tags</Text>
          <Input value={tags} onChangeText={setTags} placeholder="hooks, react, performance" />
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.label}>Code content</Text>
            <Pressable onPress={() => setFavorite((next) => !next)} style={[styles.favorite, favorite ? styles.favoriteActive : null]}>
              <Text style={[styles.favoriteText, favorite ? styles.favoriteTextActive : null]}>
                {favorite ? 'Favorite' : 'Mark favorite'}
              </Text>
            </Pressable>
          </View>
          <Input
            value={code}
            onChangeText={setCode}
            placeholder="Paste code"
            multiline
            style={styles.codeInput}
          />
          <SnippetCodePreview code={code || 'Preview appears as you type.'} />
        </View>

        <Pressable onPress={create} style={styles.saveButton}>
          <Text style={styles.saveButtonText}>Create Snippet</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f8f7' },
  inner: { gap: 14, padding: 16, paddingBottom: 36 },
  header: { backgroundColor: '#2c7477', borderRadius: 8, padding: 18 },
  kicker: { color: '#c9efea', fontWeight: '800', textTransform: 'uppercase', fontSize: 12 },
  title: { color: '#ffffff', fontSize: 28, fontWeight: '900', marginTop: 6 },
  card: { backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', padding: 14, gap: 10 },
  label: { color: '#102423', fontWeight: '900', fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: '#d6e3e1' },
  chipActive: { backgroundColor: '#2c7477', borderColor: '#2c7477' },
  chipText: { color: '#40514f', fontWeight: '800' },
  chipTextActive: { color: '#ffffff' },
  codeInput: { minHeight: 190, textAlignVertical: 'top', fontFamily: 'monospace' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  favorite: { borderRadius: 999, borderWidth: 1, borderColor: '#d6e3e1', paddingHorizontal: 12, paddingVertical: 7 },
  favoriteActive: { backgroundColor: '#ffe9bd', borderColor: '#f0bd54' },
  favoriteText: { color: '#40514f', fontWeight: '800', fontSize: 12 },
  favoriteTextActive: { color: '#8a6100' },
  saveButton: { backgroundColor: '#102423', borderRadius: 8, paddingVertical: 15, alignItems: 'center' },
  saveButtonText: { color: '#ffffff', fontWeight: '900', fontSize: 16 },
});
