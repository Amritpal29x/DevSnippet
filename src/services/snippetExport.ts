import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import type { Snippet } from '@/repositories/SnippetRepository';

export type ExportFormat = 'txt' | 'js' | 'json';

function extensionFor(snippet: Snippet, format: ExportFormat) {
  if (format === 'json') return 'json';
  if (format === 'txt') return 'txt';
  return 'js';
}

function mimeTypeFor(format: ExportFormat) {
  if (format === 'json') return 'application/json';
  if (format === 'js') return 'text/javascript';
  return 'text/plain';
}

function utiFor(format: ExportFormat) {
  if (format === 'json') return 'public.json';
  if (format === 'js') return 'com.netscape.javascript-source';
  return 'public.plain-text';
}

function safeName(name: string) {
  return name.trim().replace(/[^a-z0-9-_]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'snippet';
}

function fileNameFor(snippet: Snippet, format: ExportFormat) {
  return `${safeName(snippet.title)}.${extensionFor(snippet, format)}`;
}

export function serializeSnippet(snippet: Snippet, format: ExportFormat) {
  if (format === 'json') {
    return JSON.stringify(snippet, null, 2);
  }

  if (format === 'txt') {
    return `${snippet.title}\nLanguage: ${snippet.language}\nTags: ${snippet.tags.join(', ')}\n\n${snippet.code}`;
  }

  return snippet.code;
}

export async function exportSnippetToFile(snippet: Snippet, format: ExportFormat) {
  const dir = `${(FileSystem as any).documentDirectory ?? (FileSystem as any).cacheDirectory ?? ''}snippet_exports/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  const uri = `${dir}${fileNameFor(snippet, format)}`;
  await FileSystem.writeAsStringAsync(uri, serializeSnippet(snippet, format));
  return uri;
}

export async function exportSnippetToDevice(snippet: Snippet, format: ExportFormat) {
  const content = serializeSnippet(snippet, format);

  if (Platform.OS === 'android') {
    const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!permissions.granted) return null;

    const uri = await FileSystem.StorageAccessFramework.createFileAsync(
      permissions.directoryUri,
      fileNameFor(snippet, format),
      mimeTypeFor(format)
    );
    await FileSystem.StorageAccessFramework.writeAsStringAsync(uri, content);
    return uri;
  }

  return exportSnippetToFile(snippet, format);
}

export async function shareSnippet(snippet: Snippet, format: ExportFormat) {
  const uri = await exportSnippetToFile(snippet, format);
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(uri, {
      dialogTitle: `Share ${safeName(snippet.title)}.${extensionFor(snippet, format)}`,
      mimeType: mimeTypeFor(format),
      UTI: utiFor(format),
    });
  }
  return uri;
}
