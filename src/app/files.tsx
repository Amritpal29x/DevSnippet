import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';

import { Input } from '@/components/ui/input';
import { FileRepository, type Folder, type StoredFile } from '@/repositories/FileRepository';
import { SnippetRepository, type Snippet } from '@/repositories/SnippetRepository';
import { pushToSnippetDetails } from '@/lib/router';

const repo = new FileRepository();
const snippetRepo = new SnippetRepository();

function mimeTypeForName(name: string) {
  const lower = name.toLowerCase();
  if (lower.endsWith('.json')) return 'application/json';
  if (lower.endsWith('.js') || lower.endsWith('.jsx')) return 'text/javascript';
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'text/typescript';
  if (lower.endsWith('.css')) return 'text/css';
  if (lower.endsWith('.html')) return 'text/html';
  if (lower.endsWith('.md')) return 'text/markdown';
  return 'text/plain';
}

function isImageFile(file: StoredFile) {
  return Boolean(file.mimeType?.startsWith('image/'));
}

function isTextLikeFile(file: StoredFile) {
  const name = file.name.toLowerCase();
  return Boolean(
    file.mimeType?.startsWith('text/') ||
      file.mimeType === 'application/json' ||
      /\.(js|jsx|ts|tsx|json|txt|md|css|html|sql|sh|bash|py)$/.test(name)
  );
}

function formatBytes(size?: number | null) {
  if (!size) return '';
  if (size < 1024) return `${size} B`;
  return `${Math.round(size / 1024)} KB`;
}

export default function FilesScreen() {
  const [folderId, setFolderId] = useState<string | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [allFolders, setAllFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [newFolderName, setNewFolderName] = useState('');
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [currentFolder, setCurrentFolder] = useState<Folder | null>(null);
  const [selectedFile, setSelectedFile] = useState<StoredFile | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [snippets, setSnippets] = useState<Snippet[]>([]);

  const refresh = useCallback(async (nextFolderId = folderId) => {
    const out = await repo.listFolderContents(nextFolderId);
    setFolders(out.folders);
    setFiles(out.files);
    setAllFolders(await repo.listAllFolders());
    setCurrentFolder(await repo.getFolderById(nextFolderId));
    setSelectedFile(selectedFileId ? await repo.getFileById(selectedFileId) : null);
    setSnippets(await snippetRepo.searchSnippets({}));
  }, [folderId, selectedFileId]);

  useEffect(() => {
    (async () => {
      await repo.init();
      refresh(null);
    })();
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const openFolder = async (id: string | null) => {
    setFolderId(id);
    setSelectedFileId(null);
    setSelectedFile(null);
    setPreviewText(null);
    await refresh(id);
  };

  const selectFile = async (file: StoredFile) => {
    const nextId = selectedFileId === file.id ? null : file.id;
    setSelectedFileId(nextId);
    setSelectedFile(nextId ? file : null);
    setPreviewText(null);

    if (nextId && isTextLikeFile(file)) {
      try {
        const text = await repo.readTextFile(file.id);
        setPreviewText(text ? text.slice(0, 4000) : '');
      } catch {
        setPreviewText('Preview unavailable for this file.');
      }
    }
  };

  const createFolder = async () => {
    const name = newFolderName.trim();
    if (!name) return;
    const created = await repo.createFolder(name, folderId);
    setNewFolderName('');
    await openFolder(created.id);
  };

  const pickAndAddFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: Platform.OS !== 'android' });
      if (!('assets' in res) || !Array.isArray((res as any).assets) || (res as any).assets.length === 0) return;

      const asset = (res as any).assets[0];
      const sourceUri = asset?.uri as string | undefined;
      if (!sourceUri) return;

      await repo.addFileToFolder({
        folderId: folderId ?? '',
        sourceUri,
        name: (asset?.name as string | undefined) ?? 'resource',
        mimeType: (asset?.mimeType as string | undefined) ?? null,
      });

      await refresh();
      Alert.alert('Attached', 'The file is now saved in this workspace.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try a different file.';
      Alert.alert('Attach failed', message);
    }
  };

  const deleteSnippet = (snippet: Snippet) => {
    Alert.alert('Delete snippet?', snippet.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await snippetRepo.deleteSnippet(snippet.id);
          await refresh();
        },
      },
    ]);
  };

  const deleteFile = async (id: string) => {
    await repo.deleteFile(id);
    if (selectedFileId === id) {
      setSelectedFileId(null);
      setSelectedFile(null);
      setPreviewText(null);
    }
    await refresh();
  };

  const deleteFolder = async (id: string) => {
    await repo.deleteFolder(id);

    // If user is currently inside the folder being deleted, move up to parent/root.
    if (folderId === id) {
      await openFolder(currentFolder?.parentId ?? null);
      return;
    }

    await refresh();
  };


  const moveSelected = async (toFolderId: string | null) => {
    if (!selectedFileId) return;
    await repo.moveFile(selectedFileId, toFolderId);
    setSelectedFileId(null);
    setSelectedFile(null);
    setPreviewText(null);
    await refresh();
  };

  const copySelected = async (toFolderId: string | null) => {
    if (!selectedFileId) return;
    await repo.copyFile(selectedFileId, toFolderId);
    setSelectedFileId(null);
    setSelectedFile(null);
    setPreviewText(null);
    await refresh();
  };

  const downloadSelected = async () => {
    if (!selectedFile) return;

    try {
      if (Platform.OS === 'android' && isTextLikeFile(selectedFile)) {
        const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permissions.granted) return;
        const uri = await FileSystem.StorageAccessFramework.createFileAsync(
          permissions.directoryUri,
          selectedFile.name,
          selectedFile.mimeType ?? mimeTypeForName(selectedFile.name)
        );
        const text = await repo.readTextFile(selectedFile.id);
        await FileSystem.StorageAccessFramework.writeAsStringAsync(uri, text ?? '');
        Alert.alert('Downloaded', selectedFile.name);
        return;
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(selectedFile.uri, {
          dialogTitle: `Export ${selectedFile.name}`,
          mimeType: selectedFile.mimeType ?? undefined,
        });
        return;
      }

      Alert.alert('Export unavailable', selectedFile.uri);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try again.';
      Alert.alert('Download failed', message);
    }
  };

  const targetFolders = [{ id: null, name: 'Root' }, ...allFolders.filter((folder) => folder.id !== folderId)];

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Text style={styles.kicker}>Expo FileSystem</Text>
          <Text style={styles.title}>Local files</Text>
          <View style={styles.stats}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{folders.length}</Text>
              <Text style={styles.statLabel}>Folders here</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{files.length}</Text>
              <Text style={styles.statLabel}>Files here</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{snippets.length}</Text>
              <Text style={styles.statLabel}>Snippets</Text>
            </View>
          </View>
        </View>

        <View style={styles.panel}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>{currentFolder?.name ?? 'Root workspace'}</Text>
              <Text style={styles.muted}>Screenshots, exports, and reusable resources stay on device.</Text>
            </View>
            {folderId ? (
              <Pressable onPress={() => openFolder(currentFolder?.parentId ?? null)} style={styles.iconButton}>
                <Text style={styles.iconButtonText}>Up</Text>
              </Pressable>
            ) : null}
          </View>


          <View style={styles.inlineForm}>
            <Input value={newFolderName} onChangeText={setNewFolderName} placeholder="New folder" style={{ flex: 1 }} />
            <Pressable onPress={createFolder} style={styles.primaryButton}>
              <Text style={styles.primaryButtonText}>Create</Text>
            </Pressable>
          </View>

          <Pressable onPress={pickAndAddFile} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>Attach screenshot or resource</Text>
          </Pressable>
        </View>

        <View style={styles.panel}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Created snippets</Text>
              <Text style={styles.muted}>Snippets from the Library appear here for quick review and cleanup.</Text>
            </View>
          </View>
          {snippets.length === 0 ? <Text style={styles.emptyInline}>No snippets created yet.</Text> : null}
          <View style={styles.snippetList}>
            {snippets.map((snippet) => (
              <View key={snippet.id} style={styles.snippetRow}>
                <Pressable onPress={() => pushToSnippetDetails(snippet.id)} style={styles.snippetPressable}>
                  <View style={styles.snippetTopLine}>
                    <Text style={styles.itemTitle} numberOfLines={1}>{snippet.title}</Text>
                    <Text style={styles.snippetLanguage}>{snippet.language || 'plain'}</Text>
                  </View>
                  <Text style={styles.muted} numberOfLines={2}>{snippet.code || 'No code saved.'}</Text>
                  {snippet.tags.length > 0 ? (
                    <Text style={styles.snippetTags} numberOfLines={1}>{snippet.tags.join(', ')}</Text>
                  ) : null}
                </Pressable>
                <Pressable onPress={() => deleteSnippet(snippet)} style={styles.deleteButton}>
                  <Text style={styles.deleteButtonText}>Delete</Text>
                </Pressable>
              </View>
            ))}
          </View>
        </View>

        {selectedFile ? (
          <View style={styles.panel}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>Selected file</Text>
                <Text style={styles.muted} numberOfLines={1}>{selectedFile.name}</Text>
              </View>
              <Pressable onPress={downloadSelected} style={styles.smallButton}>
                <Text style={styles.smallButtonText}>Download</Text>
              </Pressable>
            </View>
            {isImageFile(selectedFile) ? (
              <Image source={{ uri: selectedFile.uri }} style={styles.previewImage} contentFit="cover" />
            ) : previewText != null ? (
              <ScrollView horizontal style={styles.previewBox}>
                <Text style={styles.previewText}>{previewText || 'Empty file'}</Text>
              </ScrollView>
            ) : (
              <Text style={styles.muted}>Select a text, code, JSON, or image file to preview it here.</Text>
            )}
            <Text style={styles.subSectionTitle}>Move or copy</Text>
            <View style={styles.targetList}>
              {targetFolders.map((folder) => (
                <View key={folder.id ?? 'root'} style={styles.targetRow}>
                  <Text style={styles.targetName}>{folder.name}</Text>
                  <View style={styles.targetActions}>
                    <Pressable onPress={() => moveSelected(folder.id)} style={styles.smallButton}>
                      <Text style={styles.smallButtonText}>Move</Text>
                    </Pressable>
                    <Pressable onPress={() => copySelected(folder.id)} style={styles.smallButton}>
                      <Text style={styles.smallButtonText}>Copy</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.listBlock}>
          <Text style={styles.sectionTitle}>Folders</Text>
          {folders.length === 0 ? <Text style={styles.empty}>No folders in this location.</Text> : null}
          {folders.map((folder) => (
            <View key={folder.id} style={styles.folderRow}>
              <Pressable onPress={() => openFolder(folder.id)} style={styles.folderRowPressable}>
                <Text style={styles.folderIcon}>DIR</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{folder.name}</Text>
                  <Text style={styles.muted}>Tap to browse</Text>
                </View>
              </Pressable>
              <Pressable
                onPress={() =>
                  Alert.alert('Delete folder?', folder.name, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => deleteFolder(folder.id) },
                  ])
                }
                style={styles.deleteButton}>
                <Text style={styles.deleteButtonText}>Delete</Text>
              </Pressable>
            </View>
          ))}

        </View>

        <View style={styles.listBlock}>
          <Text style={styles.sectionTitle}>Files</Text>
          {files.length === 0 ? <Text style={styles.empty}>No files saved here yet.</Text> : null}
          {files.map((file) => (
            <Pressable
              key={file.id}
              onPress={() => selectFile(file)}
              style={[styles.fileRow, selectedFileId === file.id ? styles.fileRowSelected : null]}>
              <Text style={styles.fileIcon}>{isImageFile(file) ? 'IMG' : 'FILE'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle} numberOfLines={1}>{file.name}</Text>
                <Text style={styles.muted}>
                  {file.mimeType ?? 'unknown'}{formatBytes(file.sizeBytes) ? ` / ${formatBytes(file.sizeBytes)}` : ''}
                </Text>
              </View>
              <Pressable
                onPress={() => Alert.alert('Delete file?', file.name, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => deleteFile(file.id) },
                ])}
                style={styles.deleteButton}>
                <Text style={styles.deleteButtonText}>Delete</Text>
              </Pressable>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f8f7' },
  content: { padding: 15, paddingBottom: 36, gap: 40 },
  hero: { backgroundColor: '#1d3b45', borderRadius: 18, padding: 18, gap: 8 },
  kicker: { color: '#9edfd6', fontWeight: '800', textTransform: 'uppercase', fontSize: 12 },
  title: { color: '#ffffff', fontSize: 30, fontWeight: '900' },
  stats: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, backgroundColor: '#eef8f6', borderRadius: 8, padding: 12 },
  statValue: { color: '#102423', fontSize: 24, fontWeight: '900' },
  statLabel: { color: '#5b6d6a', fontWeight: '700', marginTop: 3 },
  panel: { backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', padding: 14, gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  sectionTitle: { color: '#102423', fontSize: 19, fontWeight: '900' },
  muted: { color: '#687775', lineHeight: 20 },
  inlineForm: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  primaryButton: { backgroundColor: '#102423', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 12 },
  primaryButtonText: { color: '#ffffff', fontWeight: '900' },
  secondaryButton: { borderRadius: 8, borderWidth: 1, borderColor: '#cfe0dd', backgroundColor: '#f8fbfb', padding: 12, alignItems: 'center' },
  secondaryButtonText: { color: '#2c7477', fontWeight: '900' },
  iconButton: { borderRadius: 8, borderWidth: 1, borderColor: '#cfe0dd', paddingHorizontal: 12, paddingVertical: 9 },
  iconButtonText: { color: '#2c7477', fontWeight: '900' },
  snippetList: { gap: 10 },
  snippetRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: '#edf2f1', paddingTop: 10 },
  snippetPressable: { flex: 1, gap: 4 },
  snippetTopLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  snippetLanguage: { color: '#2c7477', fontWeight: '900', textTransform: 'uppercase', fontSize: 12 },
  snippetTags: { color: '#8b6422', fontWeight: '700', fontSize: 12 },
  targetList: { gap: 8 },
  subSectionTitle: { color: '#102423', fontWeight: '900', marginTop: 2 },
  targetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  targetName: { color: '#102423', fontWeight: '800', flex: 1 },
  targetActions: { flexDirection: 'row', gap: 6 },
  smallButton: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, backgroundColor: '#eef7f5' },
  smallButtonText: { color: '#28787c', fontWeight: '900', fontSize: 12 },
  previewBox: { borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', backgroundColor: '#102423', maxHeight: 190 },
  previewText: { color: '#e7fffb', fontFamily: 'monospace', lineHeight: 20, padding: 12 },
  previewImage: { width: '100%', height: 220, borderRadius: 8, backgroundColor: '#edf2f1' },
  listBlock: { gap: 10,marginBottom: -20 ,},
  empty: { color: '#687775', backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', padding: 14, textAlign: 'center' },
  emptyInline: { color: '#687775', backgroundColor: '#f8fbfb', borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', padding: 14, textAlign: 'center' },
  folderRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', padding: 14 },
  folderRowPressable: { flex: 1 },

  folderIcon: { color: '#28787c', fontWeight: '900', fontSize: 18 },
  fileIcon: { color: '#28787c', fontWeight: '900', fontSize: 12, width: 34 },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1, borderColor: '#dfe8e6', padding: 14 },
  fileRowSelected: { borderColor: '#2c7477', backgroundColor: '#f1faf8' },
  itemTitle: { color: '#102423', fontWeight: '900', fontSize: 16 },
  deleteButton: { paddingHorizontal: 10, paddingVertical: 10, borderRadius: 8, backgroundColor: '#ffe6e4' ,marginBottom: 50 },
  deleteButtonText: { color: '#9e3029', fontWeight: '900', fontSize: 12 },
});
