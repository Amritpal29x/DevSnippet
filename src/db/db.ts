import { Platform } from 'react-native';

import { SCHEMA_SQL } from './sql';

const DB_NAME = 'snippet_manager.db';

type QueryableDb = {
  execAsync: (sql: string) => Promise<void>;
  runAsync: (sql: string, args?: any[]) => Promise<unknown>;
  getAllAsync: (sql: string, args?: any[]) => Promise<any[]>;
  getFirstAsync: (sql: string, args?: any[]) => Promise<any | null>;
};

function createMemoryDb(): QueryableDb {
  const snippets: any[] = [];
  const assets: any[] = [];
  const explanations: any[] = [];
  const folders: any[] = [];
  const files: any[] = [];

  const rowsFor = (sql: string) => {
    if (/FROM snippets/i.test(sql)) return snippets;
    if (/FROM snippet_assets/i.test(sql)) return assets;
    if (/FROM snippet_explanations/i.test(sql)) return explanations;
    if (/FROM folders/i.test(sql)) return folders;
    if (/FROM files/i.test(sql)) return files;
    return [];
  };

  const insertRow = (sql: string, args: any[]) => {
    if (/INTO snippets/i.test(sql)) {
      snippets.push({
        id: args[0], title: args[1], code: args[2], language: args[3], tags: args[4],
        is_favorite: args[5], created_at: args[6], updated_at: args[7],
      });
    } else if (/INTO snippet_assets/i.test(sql)) {
      assets.push({
        id: args[0], snippet_id: args[1], asset_type: args[2], uri: args[3],
        filename: args[4], mime_type: args[5], created_at: args[6],
      });
    } else if (/INTO snippet_explanations/i.test(sql)) {
      explanations.push({
        id: args[0], snippet_id: args[1], provider: args[2], prompt_type: args[3],
        content: args[4], created_at: args[5],
      });
    } else if (/INTO folders/i.test(sql)) {
      folders.push({ id: args[0], parent_id: args[1], name: args[2], created_at: args[3], updated_at: args[4] });
    } else if (/INTO files/i.test(sql)) {
      files.push({
        id: args[0], folder_id: args[1], name: args[2], uri: args[3], mime_type: args[4],
        size_bytes: args[5], created_at: args[6], updated_at: args[7],
      });
    }
  };

  const updateRows = (sql: string, args: any[]) => {
    if (/UPDATE snippets SET title=/i.test(sql)) {
      const row = snippets.find((s) => s.id === args[6]);
      if (row) {
        row.title = args[0]; row.code = args[1]; row.language = args[2]; row.tags = args[3];
        row.is_favorite = args[4]; row.updated_at = args[5];
      }
    } else if (/UPDATE snippets SET is_favorite=/i.test(sql)) {
      const row = snippets.find((s) => s.id === args[2]);
      if (row) {
        row.is_favorite = args[0]; row.updated_at = args[1];
      }
    } else if (/UPDATE files SET folder_id=/i.test(sql)) {
      const row = files.find((f) => f.id === args[2]);
      if (row) {
        row.folder_id = args[0]; row.updated_at = args[1];
      }
    }
  };

  const deleteRows = (sql: string, args: any[]) => {
    const remove = (rows: any[], predicate: (row: any) => boolean) => {
      for (let i = rows.length - 1; i >= 0; i -= 1) {
        if (predicate(rows[i])) rows.splice(i, 1);
      }
    };

    if (/DELETE FROM snippets/i.test(sql)) {
      remove(snippets, (s) => s.id === args[0]);
      remove(assets, (a) => a.snippet_id === args[0]);
      remove(explanations, (e) => e.snippet_id === args[0]);
    } else if (/DELETE FROM snippet_assets/i.test(sql)) {
      remove(assets, (a) => a.id === args[0]);
    } else if (/DELETE FROM folders/i.test(sql)) {
      remove(folders, (f) => f.id === args[0]);
      files.forEach((file) => {
        if (file.folder_id === args[0]) file.folder_id = null;
      });
    } else if (/DELETE FROM files/i.test(sql)) {
      remove(files, (f) => f.id === args[0]);
    }
  };

  const selectRows = (sql: string, args: any[]) => {
    let rows = [...rowsFor(sql)];

    if (/WHERE id=\?/i.test(sql)) rows = rows.filter((row) => row.id === args[0]);
    if (/WHERE snippet_id=\?/i.test(sql)) rows = rows.filter((row) => row.snippet_id === args[0]);
    if (/WHERE folder_id IS \? OR folder_id=\?/i.test(sql)) {
      rows = rows.filter((row) => (row.folder_id ?? null) === (args[0] ?? null) || row.folder_id === args[1]);
    } else if (/WHERE folder_id IS \?/i.test(sql)) {
      rows = rows.filter((row) => (row.folder_id ?? null) === (args[0] ?? null));
    } else if (/WHERE folder_id=\?/i.test(sql)) {
      rows = rows.filter((row) => row.folder_id === args[0]);
    }
    if (/WHERE parent_id IS \?/i.test(sql)) rows = rows.filter((row) => (row.parent_id ?? null) === (args[0] ?? null));
    if (/is_favorite=1/i.test(sql)) rows = rows.filter((row) => Number(row.is_favorite) === 1);

    if (/language=\?/i.test(sql)) {
      const langArg = args.find((arg) => typeof arg === 'string' && !String(arg).includes('%'));
      if (langArg) rows = rows.filter((row) => row.language === langArg);
    }

    if (/title LIKE \?/i.test(sql)) {
      const like = String(args.find((arg) => String(arg).startsWith('%')) ?? '').replaceAll('%', '').toLowerCase();
      rows = rows.filter((row) =>
        String(row.title ?? '').toLowerCase().includes(like) ||
        String(row.code ?? '').toLowerCase().includes(like) ||
        String(row.tags ?? '').toLowerCase().includes(like)
      );
    }

    if (/ORDER BY updated_at DESC/i.test(sql)) rows.sort((a, b) => Number(b.updated_at) - Number(a.updated_at));
    if (/ORDER BY created_at DESC/i.test(sql)) rows.sort((a, b) => Number(b.created_at) - Number(a.created_at));
    if (/ORDER BY name ASC/i.test(sql)) rows.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    if (/LIMIT 1/i.test(sql)) rows = rows.slice(0, 1);

    return rows;
  };

  return {
    execAsync: async () => {},
    runAsync: async (sql: string, args: any[] = []) => {
      if (/INSERT INTO/i.test(sql)) insertRow(sql, args);
      if (/UPDATE/i.test(sql)) updateRows(sql, args);
      if (/DELETE FROM/i.test(sql)) deleteRows(sql, args);
    },
    getAllAsync: async (sql: string, args: any[] = []) => selectRows(sql, args),
    getFirstAsync: async (sql: string, args: any[] = []) => selectRows(sql, args)[0] ?? null,
  };
}

let dbPromise: Promise<QueryableDb> | null = null;

export function getDb() {
  if (!dbPromise) {
    if (Platform.OS === 'web') {
      dbPromise = Promise.resolve(createMemoryDb());
    } else {
      // Native: use Expo SQLite's async API to avoid sync prepare calls during render.
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const SQLite = require('expo-sqlite') as typeof import('expo-sqlite');
      dbPromise = SQLite.openDatabaseAsync(DB_NAME) as Promise<QueryableDb>;
    }
  }

  return dbPromise;
}

export async function initDb() {
  const db = await getDb();
  await db.execAsync(SCHEMA_SQL);
  await migrateFilesRootFolder(db);
}

async function migrateFilesRootFolder(db: QueryableDb) {
  const columns = await db.getAllAsync('PRAGMA table_info(files)');
  const folderIdColumn = columns.find((column) => String(column.name) === 'folder_id');
  if (!folderIdColumn) return;

  if (Number(folderIdColumn.notnull) === 1) {
    await db.execAsync(`
      PRAGMA foreign_keys = OFF;

      CREATE TABLE IF NOT EXISTS files_next (
        id TEXT PRIMARY KEY NOT NULL,
        folder_id TEXT,
        name TEXT NOT NULL,
        uri TEXT NOT NULL,
        mime_type TEXT,
        size_bytes INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY(folder_id) REFERENCES folders(id) ON DELETE CASCADE
      );

      INSERT OR REPLACE INTO files_next (id, folder_id, name, uri, mime_type, size_bytes, created_at, updated_at)
      SELECT id, NULLIF(folder_id, ''), name, uri, mime_type, size_bytes, created_at, updated_at
      FROM files;

      DROP TABLE files;
      ALTER TABLE files_next RENAME TO files;
      CREATE INDEX IF NOT EXISTS idx_files_folder_id ON files(folder_id);

      PRAGMA foreign_keys = ON;
    `);
    return;
  }

  await db.runAsync("UPDATE files SET folder_id=NULL WHERE folder_id=''", []);
}

export async function runDb(sql: string, args: any[] = []) {
  const db = await getDb();
  return db.runAsync(sql, args);
}

export async function getAllDb(sql: string, args: any[] = []) {
  const db = await getDb();
  return db.getAllAsync(sql, args);
}

export async function getFirstDb(sql: string, args: any[] = []) {
  const db = await getDb();
  return db.getFirstAsync(sql, args);
}
