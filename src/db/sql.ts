export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS snippets (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  code TEXT NOT NULL,
  language TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  is_favorite INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS snippet_assets (
  id TEXT PRIMARY KEY NOT NULL,
  snippet_id TEXT NOT NULL,
  asset_type TEXT NOT NULL,
  uri TEXT NOT NULL,
  filename TEXT,
  mime_type TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(snippet_id) REFERENCES snippets(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS snippet_explanations (
  id TEXT PRIMARY KEY NOT NULL,
  snippet_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  prompt_type TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(snippet_id) REFERENCES snippets(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS folders (
  id TEXT PRIMARY KEY NOT NULL,
  parent_id TEXT,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY(parent_id) REFERENCES folders(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS files (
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

CREATE INDEX IF NOT EXISTS idx_snippets_title ON snippets(title);
CREATE INDEX IF NOT EXISTS idx_snippets_language ON snippets(language);
CREATE INDEX IF NOT EXISTS idx_snippets_fav ON snippets(is_favorite);
CREATE INDEX IF NOT EXISTS idx_snippet_assets_snippet_id ON snippet_assets(snippet_id);
CREATE INDEX IF NOT EXISTS idx_snippet_explanations_snippet_id ON snippet_explanations(snippet_id);
CREATE INDEX IF NOT EXISTS idx_files_folder_id ON files(folder_id);
`;

