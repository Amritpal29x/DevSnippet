import * as FileSystem from 'expo-file-system/legacy';
import { getAllDb, getFirstDb, runDb } from '@/db/db';
import { nowMs } from '@/db/utils';
import { ensureDbInitialized } from '@/lib/dbInit';

export type Folder = {
  id: string;
  parentId: string | null;
  name: string;
  createdAt: number;
  updatedAt: number;
};

export type StoredFile = {
  id: string;
  folderId: string;
  name: string;
  uri: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  createdAt: number;
  updatedAt: number;
};

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${nowMs().toString(16)}`;
}

function dbFolderId(folderId: string | null | undefined) {
  return folderId && folderId.length > 0 ? folderId : null;
}

function rowToFolder(r: any): Folder {
  return {
    id: String(r.id),
    parentId: r.parent_id ? String(r.parent_id) : null,
    name: String(r.name),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  };
}

function rowToFile(r: any): StoredFile {
  return {
    id: String(r.id),
    folderId: r.folder_id ? String(r.folder_id) : '',
    name: String(r.name),
    uri: String(r.uri),
    mimeType: r.mime_type ? String(r.mime_type) : null,
    sizeBytes: r.size_bytes != null ? Number(r.size_bytes) : null,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  };
}

export class FileRepository {
  private baseDir() {
    // expo-file-system has different typings across versions; fall back to cacheDirectory/doc directory if needed.
    const docDir = (FileSystem as any).documentDirectory as string | undefined;
    if (!docDir) {
      const cacheDir = (FileSystem as any).cacheDirectory as string | undefined;
      return `${cacheDir ?? ''}snippet_resources/`;
    }

    return docDir + 'snippet_resources/';
  }


  private async ensureDir(dir: string) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }

  async init() {
    await ensureDbInitialized();
    await this.ensureDir(this.baseDir());
  }

  async createFolder(name: string, parentId: string | null) {
    await ensureDbInitialized();
    const id = uid('folder');
    const createdAt = nowMs();
    const updatedAt = createdAt;
    const sql =
      'INSERT INTO folders (id, parent_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)';
    const args = [id, parentId, name, createdAt, updatedAt];
    await runDb(sql, args);

    return { id, parentId, name, createdAt, updatedAt } satisfies Folder;
  }

  private async listChildFolderIds(folderId: string): Promise<string[]> {
    await ensureDbInitialized();

    const out: string[] = [];
    const queue: string[] = [folderId];

    while (queue.length > 0) {
      const id = queue.shift();
      if (!id) continue;

      out.push(id);

      const sql = 'SELECT id FROM folders WHERE parent_id=?';
      const children = await getAllDb(sql, [id]);
      for (const r of children) {
        const childId = r?.id != null ? String(r.id) : null;
        if (childId) queue.push(childId);
      }
    }

    return out;
  }

  async deleteFolder(folderId: string) {
    await ensureDbInitialized();

    const folderIds = await this.listChildFolderIds(folderId);

    // Delete files physically + DB rows.
    // (Files are stored by uri in baseDir, so physical cleanup is important.)
    const placeholders = folderIds.map(() => '?').join(',');
    if (placeholders.length > 0) {
      const files = await getAllDb(`SELECT * FROM files WHERE folder_id IN (${placeholders})`, folderIds);
      for (const f of files) {
        const uri = f?.uri != null ? String(f.uri) : null;
        if (uri) {
          FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
        }
      }

      await runDb(`DELETE FROM files WHERE folder_id IN (${placeholders})`, folderIds);
    }

    if (placeholders.length > 0) {
      await runDb(`DELETE FROM folders WHERE id IN (${placeholders})`, folderIds);
    }
  }

  async listFolderContents(folderId: string | null) {
    await ensureDbInitialized();
    const effectiveFolderId = folderId ?? null;
    const sqlFiles = folderId == null
      ? 'SELECT * FROM files WHERE folder_id IS ? OR folder_id=? ORDER BY updated_at DESC'
      : 'SELECT * FROM files WHERE folder_id=? ORDER BY updated_at DESC';
    const sqlFolders =
      'SELECT * FROM folders WHERE parent_id IS ? ORDER BY updated_at DESC';

    const [folders, files] = await Promise.all([
      getAllDb(sqlFolders, [effectiveFolderId]),
      getAllDb(sqlFiles, folderId == null ? [null, ''] : [folderId]),
    ]);

    const folderOut: Folder[] = folders.map(rowToFolder);
    const fileOut: StoredFile[] = files.map(rowToFile);

    return { folders: folderOut, files: fileOut };
  }

  async listAllFolders() {
    await ensureDbInitialized();
    const rows = await getAllDb('SELECT * FROM folders ORDER BY name ASC', []);
    return rows.map(rowToFolder) as Folder[];
  }

  async getFolderById(folderId: string | null): Promise<Folder | null> {
    await ensureDbInitialized();
    if (!folderId) return null;
    const row = await getFirstDb('SELECT * FROM folders WHERE id=? LIMIT 1', [folderId]);
    return row ? rowToFolder(row) : null;
  }

  private async copyToAppStorage(tempUri: string, destName: string) {
    const destDir = this.baseDir();
    await this.ensureDir(destDir);
    const destUri = destDir + destName;
    await FileSystem.copyAsync({ from: tempUri, to: destUri });
    return destUri;
  }

  async importFileToStorage(params: {
    sourceUri: string;
    name: string;
    mimeType?: string | null;
  }) {
    const id = uid('file');
    const uri = await this.copyToAppStorage(params.sourceUri, `${id}_${params.name}`);
    const info = await FileSystem.getInfoAsync(uri);
    const sizeBytes = info.exists && 'size' in info ? info.size ?? null : null;

    return {
      id,
      name: params.name,
      uri,
      mimeType: params.mimeType ?? null,
      sizeBytes,
    };
  }

  async addFileToFolder(params: {
    folderId: string;
    sourceUri: string;
    name: string;
    mimeType?: string | null;
  }) {
    const stored = await this.importFileToStorage({
      sourceUri: params.sourceUri,
      name: params.name,
      mimeType: params.mimeType,
    });
    const id = stored.id;
    const createdAt = nowMs();
    const updatedAt = createdAt;

    const sql =
      'INSERT INTO files (id, folder_id, name, uri, mime_type, size_bytes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
    const args = [
      id,
      dbFolderId(params.folderId),
      params.name,
      stored.uri,
      params.mimeType ?? null,
      stored.sizeBytes,
      createdAt,
      updatedAt,
    ];

    await runDb(sql, args);

    return { id, folderId: params.folderId, name: params.name, uri: stored.uri, mimeType: params.mimeType ?? null, sizeBytes: stored.sizeBytes, createdAt, updatedAt } satisfies StoredFile;
  }

  async createTextFile(params: {
    folderId: string;
    name: string;
    content: string;
    mimeType?: string | null;
  }) {
    const id = uid('file');
    const createdAt = nowMs();
    const updatedAt = createdAt;
    const destUri = this.baseDir() + `${id}_${params.name}`;
    await this.ensureDir(this.baseDir());
    await FileSystem.writeAsStringAsync(destUri, params.content);
    const info = await FileSystem.getInfoAsync(destUri);
    const size = info.exists && 'size' in info ? info.size ?? null : null;

    await runDb(
      'INSERT INTO files (id, folder_id, name, uri, mime_type, size_bytes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, dbFolderId(params.folderId), params.name, destUri, params.mimeType ?? 'text/plain', size, createdAt, updatedAt]
    );

    return {
      id,
      folderId: params.folderId,
      name: params.name,
      uri: destUri,
      mimeType: params.mimeType ?? 'text/plain',
      sizeBytes: size,
      createdAt,
      updatedAt,
    } satisfies StoredFile;
  }

  async deleteFile(fileId: string) {
    await ensureDbInitialized();
    const existing = await this.getFileById(fileId);
    if (existing?.uri) {
      FileSystem.deleteAsync(existing.uri, { idempotent: true }).catch(() => {});
    }
    const sql = 'DELETE FROM files WHERE id=?';
    await runDb(sql, [fileId]);
  }

  async getFileById(fileId: string): Promise<StoredFile | null> {
    await ensureDbInitialized();
    const sql = 'SELECT * FROM files WHERE id=? LIMIT 1';
    const row = await getFirstDb(sql, [fileId]);
    return row ? rowToFile(row) : null;
  }

  async readTextFile(fileId: string) {
    const file = await this.getFileById(fileId);
    if (!file) return null;
    return FileSystem.readAsStringAsync(file.uri);
  }

  async moveFile(fileId: string, toFolderId: string | null) {
    const sql = 'UPDATE files SET folder_id=?, updated_at=? WHERE id=?';
    const args = [dbFolderId(toFolderId), nowMs(), fileId];
    await runDb(sql, args);
  }

  async copyFile(fileId: string, toFolderId: string | null) {
    const src = await this.getFileById(fileId);
    if (!src) return null;
    const newId = uid('file');
    const createdAt = nowMs();
    const updatedAt = createdAt;

    // Keep uri copy physically.
    const name = src.name;
    const destUri = await this.copyToAppStorage(src.uri, `${newId}_${name}`);

    const sql =
      'INSERT INTO files (id, folder_id, name, uri, mime_type, size_bytes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
    const args = [
      newId,
      dbFolderId(toFolderId),
      name,
      destUri,
      src.mimeType ?? null,
      src.sizeBytes ?? null,
      createdAt,
      updatedAt,
    ];
    await runDb(sql, args);

    return {
      id: newId,
      folderId: toFolderId ?? '',
      name,
      uri: destUri,
      mimeType: src.mimeType ?? null,
      sizeBytes: src.sizeBytes ?? null,
      createdAt,
      updatedAt,
    } satisfies StoredFile;
  }
}
