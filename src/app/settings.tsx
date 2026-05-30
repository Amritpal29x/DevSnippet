import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { Input } from '@/components/ui/input';
import { AI_API_KEY_KEY, AI_PROVIDER_KEY } from '@/services/ai';
import { useTheme, useThemeChoice } from '@/hooks/use-theme';

const THEME_KEY = 'app_theme';
const AUTO_SAVE_KEY = 'app_auto_save';

type ThemeChoice = 'system' | 'light' | 'dark';

async function getSecret(key: string) {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function setSecret(key: string, value: string) {
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    await AsyncStorage.setItem(`preview_${key}`, value);
  }
}

export default function SettingsScreen() {
  const [provider, setProvider] = useState('openai');
  const [apiKey, setApiKey] = useState('');
  const { themeChoice, setThemeChoice } = useThemeChoice();
  const theme = useTheme();
  const [autoSave, setAutoSave] = useState(true);
  const isDark = theme.background === '#000000';
  const pageStyles = {
    background: isDark ? '#0c1211' : '#f5f8f7',
    hero: isDark ? '#102423' : '#1d3b45',
    card: isDark ? '#151d1c' : '#ffffff',
    cardBorder: isDark ? '#2a3836' : '#dfe8e6',
    text: isDark ? '#f4fbfa' : '#102423',
    muted: isDark ? '#a7b9b6' : '#687775',
    panel: isDark ? '#101817' : '#f8fbfb',
    panelBorder: isDark ? '#334542' : '#d6e3e1',
    accent: '#2c7477',
  };

  useEffect(() => {
    (async () => {
      const [storedProvider, storedKey, storedTheme, storedAutoSave] = await Promise.all([
        getSecret(AI_PROVIDER_KEY),
        getSecret(AI_API_KEY_KEY),
        AsyncStorage.getItem(THEME_KEY),
        AsyncStorage.getItem(AUTO_SAVE_KEY),
      ]);

      if (storedProvider) setProvider(storedProvider);
      if (storedKey) setApiKey(storedKey);
      if (storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'system') {
        setThemeChoice(storedTheme);
      }
      if (storedAutoSave != null) setAutoSave(storedAutoSave === 'true');
    })();
  }, [setThemeChoice]);

  const save = async () => {
    await Promise.all([
      setSecret(AI_PROVIDER_KEY, provider.trim() || 'local'),
      setSecret(AI_API_KEY_KEY, apiKey.trim()),
      AsyncStorage.setItem(THEME_KEY, themeChoice),
      AsyncStorage.setItem(AUTO_SAVE_KEY, String(autoSave)),
    ]);

    Alert.alert('Saved locally', 'Preferences use AsyncStorage. API credentials use SecureStore.');
  };

  return (
    <View style={[styles.container, { backgroundColor: pageStyles.background }]}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={[styles.hero, { backgroundColor: pageStyles.hero }]}>
          <Text style={styles.kicker}>Preferences</Text>
          <Text style={styles.title}>Settings</Text>
          <Text style={styles.heroText}>Keep the app useful offline while optionally enabling AI explanations.</Text>
        </View>

        <View style={[styles.card, { backgroundColor: pageStyles.card, borderColor: pageStyles.cardBorder }]}>
          <Text style={[styles.sectionTitle, { color: pageStyles.text }]}>Appearance</Text>
          <View style={[styles.segmented, { borderColor: pageStyles.panelBorder }]}>
            {(['system', 'light', 'dark'] as ThemeChoice[]).map((choice) => (
              <Pressable
                key={choice}
                onPress={() => setThemeChoice(choice)}
                style={[
                  styles.segment,
                  { backgroundColor: pageStyles.panel },
                  themeChoice === choice ? { backgroundColor: pageStyles.accent } : null,
                ]}>
                <Text style={[styles.segmentText, { color: pageStyles.muted }, themeChoice === choice ? styles.segmentTextActive : null]}>
                  {choice}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable onPress={() => setAutoSave((next) => !next)} style={styles.toggleRow}>
            <View>
              <Text style={[styles.toggleTitle, { color: pageStyles.text }]}>Auto-save drafts</Text>
              <Text style={[styles.muted, { color: pageStyles.muted }]}>Stored with AsyncStorage for local preferences.</Text>
            </View>
            <View style={[styles.toggle, autoSave ? styles.toggleActive : null]}>
              <View style={[styles.toggleKnob, autoSave ? styles.toggleKnobActive : null]} />
            </View>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: pageStyles.card, borderColor: pageStyles.cardBorder }]}>
          <Text style={[styles.sectionTitle, { color: pageStyles.text }]}>AI provider</Text>
          <Text style={[styles.muted, { color: pageStyles.muted }]}>Use "openai" with an API key, or leave the key empty for offline local explanations.</Text>
          <Text style={[styles.label, { color: pageStyles.text }]}>Provider</Text>
          <Input value={provider} onChangeText={setProvider} placeholder="openai" autoCapitalize="none" style={{ color: pageStyles.text, borderColor: pageStyles.panelBorder, backgroundColor: pageStyles.panel }} />
          <Text style={[styles.label, { color: pageStyles.text }]}>API key</Text>
          <Input value={apiKey} onChangeText={setApiKey} placeholder="Stored in SecureStore" secureTextEntry autoCapitalize="none" style={{ color: pageStyles.text, borderColor: pageStyles.panelBorder, backgroundColor: pageStyles.panel }} />
        </View>

        <View style={[styles.card, { backgroundColor: pageStyles.card, borderColor: pageStyles.cardBorder }]}>
          <Text style={[styles.sectionTitle, { color: pageStyles.text }]}>Storage map</Text>
          {[
            ['SQLite', 'snippets, tags, favorites, AI notes'],
            ['Expo FileSystem', 'attachments, exports, templates'],
            ['SecureStore', 'AI provider tokens'],
            ['AsyncStorage', 'theme and app preferences'],
          ].map(([name, detail]) => (
            <View key={name} style={[styles.storageRow, { borderTopColor: pageStyles.cardBorder }]}>
              <Text style={[styles.storageName, { color: pageStyles.text }]}>{name}</Text>
              <Text style={[styles.storageDetail, { color: pageStyles.muted }]}>{detail}</Text>
            </View>
          ))}
        </View>

        <Pressable onPress={save} style={styles.saveButton}>
          <Text style={styles.saveButtonText}>Save Settings</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f8f7' },
  inner: { gap: 35, padding: 16, paddingBottom: 36 },
  hero: { backgroundColor: '#1d3b45', borderRadius: 18, padding: 18, gap: 8  },
  kicker: { color: '#9edfd6', fontWeight: '800', textTransform: 'uppercase', fontSize: 12 },
  title: { color: '#ffffff', fontSize: 30, fontWeight: '900' },
  heroText: { color: '#d8ece9', lineHeight: 20 },
  card: { backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', padding: 14, gap: 12 },
  sectionTitle: { color: '#102423', fontSize: 19, fontWeight: '900' },
  label: { color: '#102423', fontWeight: '900', fontSize: 14 },
  muted: { color: '#687775', lineHeight: 20 },
  segmented: { flexDirection: 'row', borderWidth: 1, borderColor: '#d6e3e1', borderRadius: 8, overflow: 'hidden' },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 11, backgroundColor: '#f8fbfb' },
  segmentActive: { backgroundColor: '#2c7477' },
  segmentText: { color: '#40514f', fontWeight: '900', textTransform: 'capitalize' },
  segmentTextActive: { color: '#ffffff' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  toggleTitle: { color: '#102423', fontWeight: '900' },
  toggle: { width: 52, height: 30, borderRadius: 15, backgroundColor: '#d8e1df', padding: 3, justifyContent: 'center' },
  toggleActive: { backgroundColor: '#2c7477' },
  toggleKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#ffffff' },
  toggleKnobActive: { transform: [{ translateX: 22 }] },
  storageRow: { borderTopWidth: 1, borderTopColor: '#edf2f1', paddingTop: 10 },
  storageName: { color: '#102423', fontWeight: '900' },
  storageDetail: { color: '#687775', marginTop: 3 },
  saveButton: { backgroundColor: '#102423', borderRadius: 8, paddingVertical: 15, alignItems: 'center',marginBottom: 36 },
  saveButtonText: { color: '#ffffff', fontWeight: '900', fontSize: 16 },
});
