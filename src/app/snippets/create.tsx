import { useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Input } from '@/components/ui/input';
import { SnippetRepository } from '@/repositories/SnippetRepository';
import { router } from 'expo-router';

const repo = new SnippetRepository();
const languageGroups = [
  {
    title: 'Web',
    options: [
      ['ts', 'TypeScript'],
      ['js', 'JavaScript'],
      ['tsx', 'TSX'],
      ['jsx', 'JSX'],
      ['html', 'HTML'],
      ['css', 'CSS'],
    ],
  },
  {
    title: 'Backend',
    options: [
      ['python', 'Python'],
      ['java', 'Java'],
      ['csharp', 'C#'],
      ['go', 'Go'],
      ['rust', 'Rust'],
      ['php', 'PHP'],
    ],
  },
  {
    title: 'Data and scripts',
    options: [
      ['sql', 'SQL'],
      ['json', 'JSON'],
      ['yaml', 'YAML'],
      ['bash', 'Bash'],
      ['powershell', 'PowerShell'],
      ['markdown', 'Markdown'],
    ],
  },
] as const;
const codePlaceholder = 'Write your code here...';
const tokenPattern =
  /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\/.*|<\/?[A-Za-z][\w.-]*>?|\b(?:function|const|let|var|return|import|from|export|default|async|await|if|else|for|while|class|new|type|interface)\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*(?=\s*\()|[{}()[\].,;:+\-*/=<>])/g;

function tokenStyle(token: string) {
  if (token.startsWith('//')) return styles.syntaxComment;
  if (token.startsWith('"') || token.startsWith("'") || token.startsWith('`')) return styles.syntaxString;
  if (token.startsWith('<')) return styles.syntaxTag;
  if (/^\d/.test(token)) return styles.syntaxNumber;
  if (/^(function|const|let|var|return|import|from|export|default|async|await|if|else|for|while|class|new|type|interface)$/.test(token)) {
    return styles.syntaxKeyword;
  }
  if (/^[A-Za-z_$]/.test(token)) return styles.syntaxFunction;
  return styles.syntaxPunctuation;
}

function HighlightedCode({ code }: { code: string }) {
  const source = code || codePlaceholder;
  const lines = source.split('\n');

  return (
    <Text style={[styles.syntaxText, !code ? styles.syntaxPlaceholder : null]}>
      {lines.map((line, lineIndex) => {
        const parts: ReactNode[] = [];
        let lastIndex = 0;

        line.replace(tokenPattern, (token, _match, offset: number) => {
          if (offset > lastIndex) {
            parts.push(line.slice(lastIndex, offset));
          }
          parts.push(
            <Text key={`${lineIndex}-${offset}`} style={code ? tokenStyle(token) : styles.syntaxPlaceholder}>
              {token}
            </Text>
          );
          lastIndex = offset + token.length;
          return token;
        });

        if (lastIndex < line.length) {
          parts.push(line.slice(lastIndex));
        }

        return (
          <Text key={lineIndex}>
            {parts.length ? parts : ' '}
            {lineIndex < lines.length - 1 ? '\n' : null}
          </Text>
        );
      })}
    </Text>
  );
}

export default function NewSnippetScreen() {
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('ts');
  const [tags, setTags] = useState('');
  const [code, setCode] = useState('');
  const fileName = `${title.trim() || 'index'}.${language.trim() || 'tsx'}`;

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
      isFavorite: false,
    });

    router.replace(`/snippets/${created.id}` as any);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Pressable
            onPress={() => router.push('/')}
            accessibilityRole="button"
            accessibilityLabel="Return to home screen"
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>{'<'}</Text>
          </Pressable>
          <Text style={styles.kicker}>Create snippet</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Title</Text>
          <Input value={title} onChangeText={setTitle} placeholder="Debounced search hook" />

          <Text style={styles.label}>Language</Text>
          <Input value={language} onChangeText={setLanguage} placeholder="ts, python, sql..." autoCapitalize="none" />
          {languageGroups.map((group) => (
            <View key={group.title} style={styles.languageGroup}>
              <Text style={styles.languageGroupTitle}>{group.title}</Text>
              <View style={styles.chips}>
                {group.options.map(([value, label]) => (
                  <Pressable
                    key={value}
                    onPress={() => setLanguage(value)}
                    style={[styles.chip, language === value ? styles.chipActive : null]}>
                    <Text style={[styles.chipText, language === value ? styles.chipTextActive : null]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}

          <Text style={styles.label}>Tags</Text>
          <Input value={tags} onChangeText={setTags} placeholder="hooks, react, performance" />
        </View>

        <View style={styles.editorShell}>
          <View style={styles.editorWindow}>
            <View style={styles.editorTopBar}>
              <View style={styles.windowDots}>
                <View style={[styles.windowDot, styles.dotRed]} />
                <View style={[styles.windowDot, styles.dotYellow]} />
                <View style={[styles.windowDot, styles.dotGreen]} />
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.editorTabs}>
                <View style={[styles.editorTab, styles.editorTabActive]}>
                  <Text style={styles.tabIcon}>R</Text>
                  <Text style={styles.editorTabText} numberOfLines={1}>{fileName}</Text>
                  <Text style={styles.closeTabText}>x</Text>
                </View>
                <View style={styles.editorTab}>
                  <Text style={styles.editorTabMuted}>Untitled</Text>
                  <Text style={styles.closeTabText}>x</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="New code tab"
                  onPress={() => {
                    setTitle('');
                    setCode('');
                  }}
                  style={({ pressed }) => [styles.addTabButton, pressed ? styles.addTabButtonPressed : null]}>
                  <Text style={styles.addTabText}>+</Text>
                </Pressable>
              </ScrollView>
            </View>

            <View style={styles.editorBody}>
              <View pointerEvents="none" style={styles.syntaxLayer}>
                <HighlightedCode code={code} />
              </View>
              <TextInput
                value={code}
                onChangeText={setCode}
                multiline
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                selectionColor="#2c7477"
                style={styles.codeInput}
              />
            </View>
          </View>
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
  header: {
    backgroundColor: '#2c7477',
    borderRadius: 18,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  kicker: { color: '#c9efea', fontWeight: '800', textTransform: 'uppercase', fontSize: 12 },
  title: { color: '#ffffff', fontSize: 28, fontWeight: '900', marginTop: 6 },
  backButton: {
    backgroundColor: '#ffffff',
    borderRadius: 999,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  backButtonText: { color: '#2c7477', fontWeight: '900', fontSize: 22, lineHeight: 24 },
  card: { backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', padding: 14, gap: 10 },
  label: { color: '#102423', fontWeight: '900', fontSize: 14 },
  languageGroup: { gap: 8 },
  languageGroupTitle: { color: '#58706d', fontWeight: '900', fontSize: 12, textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: '#d6e3e1' },
  chipActive: { backgroundColor: '#2c7477', borderColor: '#2c7477' },
  chipText: { color: '#40514f', fontWeight: '800' },
  chipTextActive: { color: '#ffffff' },
  editorShell: {
    backgroundColor: '#effcfa',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#dfe8e6',
    paddingVertical: 18,
    paddingHorizontal: 18,
    minHeight: 430,
    justifyContent: 'center',
  },
  editorWindow: {
    backgroundColor: '#161616',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#5f5f5f',
    overflow: 'hidden',
    minHeight: 400,
    shadowColor: '#000000',
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 8,
  },
  editorTopBar: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 18,
    backgroundColor: '#242424',
  },
  windowDots: { flexDirection: 'row', gap: 8 },
  windowDot: { width: 18, height: 18, borderRadius: 9 },
  dotRed: { backgroundColor: '#ff625f' },
  dotYellow: { backgroundColor: '#ffbd43' },
  dotGreen: { backgroundColor: '#26c957' },
  editorTabs: { alignItems: 'stretch', gap: 0, paddingRight: 18 },
  editorTab: {
    minHeight: 62,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  editorTabActive: {
    backgroundColor: '#161616',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  tabIcon: { color: '#00a6ff', fontWeight: '900', fontSize: 20 },
  editorTabText: { color: '#e6e6e6', fontWeight: '900', maxWidth: 150, fontSize: 16 },
  editorTabMuted: { color: '#9c9c9c', fontWeight: '500', fontSize: 18 },
  closeTabText: { color: '#d6d6d6', fontSize: 18, lineHeight: 18 },
  addTabButton: {
    minHeight: 62,
    width: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTabButtonPressed: { backgroundColor: '#303030' },
  addTabText: {
    color: '#ffffff',
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '400',
  },
  editorBody: { flex: 1, minHeight: 330, padding: 18, backgroundColor: '#161616' },
  syntaxLayer: {
    minHeight: 320,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  syntaxText: {
    color: '#f2f2f2',
    fontFamily: 'monospace',
    fontSize: 16,
    lineHeight: 24,
  },
  syntaxPlaceholder: { color: '#777777' },
  syntaxKeyword: { color: '#c678dd' },
  syntaxString: { color: '#98c379' },
  syntaxNumber: { color: '#d19a66' },
  syntaxFunction: { color: '#61afef' },
  syntaxTag: { color: '#e06c75' },
  syntaxComment: { color: '#6a9955' },
  syntaxPunctuation: { color: '#abb2bf' },
  codeInput: {
    position: 'absolute',
    top: 18,
    right: 18,
    bottom: 18,
    left: 18,
    borderWidth: 0,
    borderRadius: 0,
    paddingHorizontal: 4,
    paddingVertical: 4,
    backgroundColor: 'transparent',
    color: 'rgba(242, 242, 242, 0.03)',
    textAlignVertical: 'top',
    fontFamily: 'monospace',
    fontSize: 16,
    lineHeight: 24,
  },
  saveButton: { backgroundColor: '#2c7477', borderRadius: 8, paddingVertical: 15, alignItems: 'center' },
  saveButtonText: { color: '#ffffff', fontWeight: '900', fontSize: 16 },
});
