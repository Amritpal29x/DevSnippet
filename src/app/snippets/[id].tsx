import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';

import { Input } from '@/components/ui/input';
import { SnippetCodePreview } from '@/components/snippets/snippetCodePreview';
import { FileRepository } from '@/repositories/FileRepository';
import { SnippetRepository, type Snippet, type SnippetAsset, type SnippetExplanation } from '@/repositories/SnippetRepository';
import { generateSnippetInsight, type AIPromptType } from '@/services/ai';
import { exportSnippetToDevice, serializeSnippet, shareSnippet, type ExportFormat } from '@/services/snippetExport';

const snippetRepo = new SnippetRepository();
const fileRepo = new FileRepository();

async function copyText(text: string) {
  if (!text) {
    Alert.alert('Nothing to copy', 'Add code to this snippet first.');
    return;
  }

  if (Clipboard.setStringAsync) {
    await Clipboard.setStringAsync(text);
    Alert.alert('Copied', 'Code copied to clipboard.');
    return;
  }

  if (Platform.OS === 'web') {
    const nav = globalThis.navigator as undefined | { clipboard?: { writeText?: (value: string) => Promise<void> } };
    if (nav?.clipboard?.writeText) {
      await nav.clipboard.writeText(text);
      Alert.alert('Copied', 'Code copied to clipboard.');
      return;
    }
  }

  Alert.alert('Copy unavailable', 'Use export or share on this device.');
}

export default function SnippetDetailsScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = params.id;

  const [snippet, setSnippet] = useState<Snippet | null>(null);
  const [assets, setAssets] = useState<SnippetAsset[]>([]);
  const [explanation, setExplanation] = useState<SnippetExplanation | null>(null);
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('');
  const [tags, setTags] = useState('');
  const [code, setCode] = useState('');
  const [aiBusy, setAiBusy] = useState<AIPromptType | null>(null);

  const load = async () => {
    if (!id) return;
    const s = await snippetRepo.getSnippetById(id);
    setSnippet(s);
    setTitle(s?.title ?? '');
    setLanguage(s?.language ?? '');
    setTags((s?.tags ?? []).join(', '));
    setCode(s?.code ?? '');
    setAssets(s ? await snippetRepo.listAssets(s.id) : []);
    setExplanation(s ? await snippetRepo.latestExplanation(s.id) : null);
  };

  useEffect(() => {
    fileRepo.init().then(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const currentDraft = (): Snippet | null => {
    if (!snippet) return null;
    return {
      ...snippet,
      title,
      language,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      code,
    };
  };

  const save = async () => {
    if (!snippet) return;
    const updated = await snippetRepo.updateSnippet(snippet.id, currentDraft() ?? {});
    if (updated) {
      setSnippet(updated);
      Alert.alert('Saved', 'Snippet updated in local SQLite storage.');
    }
  };

  const toggleFav = async () => {
    if (!snippet) return;
    await snippetRepo.toggleFavorite(snippet.id, !snippet.isFavorite);
    await load();
  };

  const del = () => {
    if (!snippet) return;
    Alert.alert('Delete snippet?', 'This removes the snippet and saved AI notes from this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          snippetRepo.deleteSnippet(snippet.id);
          router.back();
        },
      },
    ]);
  };

  const attachScreenshot = async () => {
    if (!snippet) return;
    try {
      const res = await DocumentPicker.getDocumentAsync({
        base64: Platform.OS === 'web',
        copyToCacheDirectory: Platform.OS !== 'android',
        type: 'image/*',
      });

      if (res.canceled || !res.assets?.length) return;

      const asset = res.assets[0];
      const filename = asset.name || 'screenshot';
      const mimeType = asset.mimeType ?? 'image/*';

      if (Platform.OS === 'web') {
        await snippetRepo.addAsset({
          snippetId: snippet.id,
          assetType: 'screenshot',
          uri: asset.base64 || asset.uri,
          filename,
          mimeType,
        });
      } else {
        const stored = await fileRepo.importFileToStorage({
          sourceUri: asset.uri,
          name: filename,
          mimeType,
        });
        await snippetRepo.addAsset({
          snippetId: snippet.id,
          assetType: 'screenshot',
          uri: stored.uri,
          filename: stored.name,
          mimeType: stored.mimeType ?? mimeType,
        });
      }

      await load();
      Alert.alert('Image attached', 'The screenshot is now saved with this snippet.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try a different image.';
      Alert.alert('Attach failed', message);
    }
  };

  const runAi = async (type: AIPromptType) => {
    const draft = currentDraft();
    if (!draft) return;
    setAiBusy(type);
    const result = await generateSnippetInsight(draft, type);
    const saved = await snippetRepo.saveExplanation({
      snippetId: draft.id,
      provider: result.provider,
      promptType: type,
      content: result.content,
    });
    setExplanation(saved);
    setAiBusy(null);
  };

  const exportFormat = async (format: ExportFormat, shouldShare = false) => {
    const draft = currentDraft();
    if (!draft) return;
    try {
      const uri = shouldShare ? await shareSnippet(draft, format) : await exportSnippetToDevice(draft, format);
      Alert.alert(shouldShare ? 'Shared' : uri ? 'Exported' : 'Export canceled', uri ?? 'No folder was selected.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try again.';
      Alert.alert(shouldShare ? 'Share failed' : 'Export failed', message);
    }
  };

  const saveExportToFiles = async (format: ExportFormat) => {
    const draft = currentDraft();
    if (!draft) return;
    const ext = format === 'json' ? 'json' : format === 'txt' ? 'txt' : 'js';
    try {
      await fileRepo.init();
      await fileRepo.createTextFile({
        folderId: '',
        name: `${draft.title.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase() || 'snippet'}.${ext}`,
        content: serializeSnippet(draft, format),
        mimeType: format === 'json' ? 'application/json' : format === 'js' ? 'text/javascript' : 'text/plain',
      });
      Alert.alert('Saved locally', 'The export is available in the File Manager.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try again.';
      Alert.alert('Save failed', message);
    }
  };

  if (!snippet) {
    return (
      <View style={styles.container}>
        <Text style={styles.emptyText}>Snippet not found.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to home"
            onPress={() => router.replace('/')}
            style={styles.backButton}>
            <Text style={styles.backButtonText}>Back</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>Snippet details</Text>
            <Text style={styles.title}>{snippet.title}</Text>
          </View>
          <Pressable onPress={toggleFav} style={[styles.roundButton, snippet.isFavorite ? styles.roundButtonActive : null]}>
            <Text style={[styles.roundButtonText, snippet.isFavorite ? styles.roundButtonTextActive : null]}>
              {snippet.isFavorite ? '★' : '☆'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Title</Text>
          <Input value={title} onChangeText={setTitle} placeholder="Title" />
          <Text style={styles.label}>Language</Text>
          <Input value={language} onChangeText={setLanguage} placeholder="Language" />
          <Text style={styles.label}>Tags</Text>
          <Input value={tags} onChangeText={setTags} placeholder="Tags" />
          <Text style={styles.label}>Code</Text>
          <Input value={code} onChangeText={setCode} placeholder="Code" multiline style={styles.codeInput} />
          <SnippetCodePreview code={code} />
          <View style={styles.actionRow}>
            <Pressable onPress={save} style={styles.primaryAction}><Text style={styles.primaryActionText}>Save</Text></Pressable>
            <Pressable onPress={() => copyText(code)} style={styles.secondaryAction}><Text style={styles.secondaryActionText}>Copy</Text></Pressable>
            <Pressable onPress={del} style={styles.dangerAction}><Text style={styles.dangerActionText}>Delete</Text></Pressable>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>AI insight</Text>
            <Text style={styles.statusText}>{explanation?.provider ?? 'local ready'}</Text>
          </View>
          <View style={styles.actionRow}>
            <Pressable onPress={() => runAi('explanation')} style={styles.secondaryAction}>
              <Text style={styles.secondaryActionText}>{aiBusy === 'explanation' ? 'Generating...' : 'Explain'}</Text>
            </Pressable>
            <Pressable onPress={() => runAi('summary')} style={styles.secondaryAction}>
              <Text style={styles.secondaryActionText}>{aiBusy === 'summary' ? 'Generating...' : 'Summary'}</Text>
            </Pressable>
            <Pressable onPress={() => runAi('improvements')} style={styles.secondaryAction}>
              <Text style={styles.secondaryActionText}>{aiBusy === 'improvements' ? 'Generating...' : 'Improve'}</Text>
            </Pressable>
          </View>
          <Text style={styles.aiText}>
            {explanation?.content ?? 'Generate an explanation, summary, or improvement pass. Without a configured provider, the app creates a local offline note.'}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Attachments</Text>
            <Pressable onPress={attachScreenshot} style={styles.secondaryAction}><Text style={styles.secondaryActionText}>Attach image</Text></Pressable>
          </View>
          {assets.length === 0 ? <Text style={styles.muted}>No screenshots attached.</Text> : null}
          {assets.map((asset) => (
            <View key={asset.id} style={styles.fileRow}>
              {asset.assetType === 'screenshot' || asset.mimeType?.startsWith('image/') ? (
                <Image
                  source={{ uri: asset.uri }}
                  style={styles.attachmentImage}
                  contentFit="cover"
                  transition={150}
                />
              ) : null}
              <View style={{ flex: 1 }}>
                <Text style={styles.fileName} numberOfLines={1}>{asset.filename ?? 'attachment'}</Text>
                <Text style={styles.muted}>{asset.mimeType ?? 'file'}</Text>
              </View>
              <Pressable
                onPress={() => {
                  snippetRepo.removeAsset(asset.id).then(load);
                }}
                style={styles.smallDanger}>
                <Text style={styles.smallDangerText}>Remove</Text>
              </Pressable>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Export and sharing</Text>
          {(['txt', 'js', 'json'] as ExportFormat[]).map((format) => (
            <View key={format} style={styles.exportRow}>
              <Text style={styles.exportLabel}>.{format}</Text>
              <View style={styles.exportActions}>
                <Pressable onPress={() => exportFormat(format)} style={styles.secondaryAction}><Text style={styles.secondaryActionText}>Export</Text></Pressable>
                <Pressable onPress={() => exportFormat(format, true)} style={styles.secondaryAction}><Text style={styles.secondaryActionText}>Share</Text></Pressable>
                <Pressable onPress={() => saveExportToFiles(format)} style={styles.secondaryAction}><Text style={styles.secondaryActionText}>Save</Text></Pressable>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f8f7' },
  inner: { padding: 16, paddingBottom: 38, gap: 14 },
  header: { backgroundColor: '#2c7477', borderRadius: 8, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { borderRadius: 8, backgroundColor: '#ffffff', paddingHorizontal: 12, paddingVertical: 9 },
  backButtonText: { color: '#2c7477', fontWeight: '900' },
  kicker: { color: '#c9efea', fontWeight: '800', textTransform: 'uppercase', fontSize: 12 },
  title: { color: '#ffffff', fontSize: 25, fontWeight: '900', marginTop: 5 },
  card: { backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', padding: 14, gap: 10 },
  label: { color: '#102423', fontWeight: '900', fontSize: 14 },
  sectionTitle: { color: '#102423', fontSize: 19, fontWeight: '900' },
  codeInput: { minHeight: 190, textAlignVertical: 'top', fontFamily: 'monospace' },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  primaryAction: { backgroundColor: '#102423', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 11 },
  primaryActionText: { color: '#ffffff', fontWeight: '900' },
  secondaryAction: { borderWidth: 1, borderColor: '#cfe0dd', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: '#f8fbfb' },
  secondaryActionText: { color: '#2c7477', fontWeight: '900' },
  dangerAction: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#ffe6e4' },
  dangerActionText: { color: '#9e3029', fontWeight: '900' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  statusText: { color: '#687775', fontWeight: '800', fontSize: 12 },
  aiText: { color: '#344947', lineHeight: 21, backgroundColor: '#f6faf9', borderRadius: 8, padding: 12 },
  muted: { color: '#687775', lineHeight: 20 },
  fileRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#edf2f1', paddingTop: 10, gap: 10 },
  attachmentImage: { width: 72, height: 72, borderRadius: 8, backgroundColor: '#edf2f1' },
  fileName: { color: '#102423', fontWeight: '800' },
  smallDanger: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, backgroundColor: '#ffe6e4' },
  smallDangerText: { color: '#9e3029', fontWeight: '900', fontSize: 12 },
  exportRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  exportLabel: { color: '#102423', fontWeight: '900', fontSize: 16 },
  exportActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  roundButton: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  roundButtonActive: { backgroundColor: '#ffe9bd' },
  roundButtonText: { color: '#2c7477', fontSize: 22 },
  roundButtonTextActive: { color: '#9a6800' },
  emptyText: { padding: 20, color: '#102423' },
});
