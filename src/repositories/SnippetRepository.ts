import { ensureDbInitialized } from '@/lib/dbInit';
import { getAllDb, getFirstDb, runDb } from '@/db/db';
import { parseTags, stringifyTags, nowMs } from '@/db/utils';

export type Snippet = {
  id: string;
  title: string;
  code: string;
  language: string;
  tags: string[];
  isFavorite: boolean;
  createdAt: number;
  updatedAt: number;
};

export type SnippetAsset = {
  id: string;
  snippetId: string;
  assetType: 'screenshot' | 'file';
  uri: string;
  filename: string | null;
  mimeType: string | null;
  createdAt: number;
};

export type SnippetExplanation = {
  id: string;
  snippetId: string;
  provider: string;
  promptType: 'explanation' | 'summary' | 'improvements';
  content: string;
  createdAt: number;
};

function rowToSnippet(row: any): Snippet {
  return {
    id: String(row.id),
    title: String(row.title),
    code: String(row.code),
    language: String(row.language),
    tags: parseTags(row.tags),
    isFavorite: Number(row.is_favorite) === 1,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function uid(prefix = 'snip'): string {
  // Uses a stable-enough UID for offline usage. Replace with a UUID lib later if desired.
  return `${prefix}_${Math.random().toString(16).slice(2)}_${nowMs().toString(16)}`;
}

export class SnippetRepository {
  async createSnippet(input: Omit<Snippet, 'id' | 'createdAt' | 'updatedAt' | 'isFavorite'> & { isFavorite?: boolean }) {
    await ensureDbInitialized();
    const id = uid();
    const createdAt = nowMs();
    const updatedAt = createdAt;
    const tagsJson = stringifyTags(input.tags ?? []);
    const isFavorite = input.isFavorite ? 1 : 0;

    await runDb(
      'INSERT INTO snippets (id, title, code, language, tags, is_favorite, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, input.title, input.code, input.language, tagsJson, isFavorite, createdAt, updatedAt]
    );

    return {
      id,
      title: input.title,
      code: input.code,
      language: input.language,
      tags: input.tags ?? [],
      isFavorite: Boolean(input.isFavorite),
      createdAt,
      updatedAt,
    } satisfies Snippet;
  }

  async updateSnippet(id: string, patch: Partial<Omit<Snippet, 'id' | 'createdAt'>>) {
    await ensureDbInitialized();
    const updatedAt = nowMs();

    const existing = await this.getSnippetById(id);
    if (!existing) return null;

    const next: Snippet = {
      ...existing,
      ...patch,
      tags: patch.tags ?? existing.tags,
      isFavorite: patch.isFavorite ?? existing.isFavorite,
      updatedAt,
    };

    const sql =
      'UPDATE snippets SET title=?, code=?, language=?, tags=?, is_favorite=?, updated_at=? WHERE id=?';
    const args = [
      next.title,
      next.code,
      next.language,
      stringifyTags(next.tags),
      next.isFavorite ? 1 : 0,
      next.updatedAt,
      id,
    ];

    await runDb(sql, args);

    return next;
  }

  async deleteSnippet(id: string) {
    await ensureDbInitialized();
    const sql = 'DELETE FROM snippets WHERE id=?';
    await runDb(sql, [id]);
  }

  async toggleFavorite(id: string, nextFavorite: boolean) {
    await ensureDbInitialized();
    const sql = 'UPDATE snippets SET is_favorite=?, updated_at=? WHERE id=?';
    const args = [nextFavorite ? 1 : 0, nowMs(), id];

    await runDb(sql, args);
  }

  async listFavorites() {
    return this.searchSnippets({ favoritesOnly: true });
  }

  async searchSnippets(opts: {
    query?: string;
    language?: string;
    tags?: string[];
    favoritesOnly?: boolean;
  }): Promise<Snippet[]> {
    await ensureDbInitialized();
    const query = (opts.query ?? '').trim();
    const language = (opts.language ?? '').trim();
    const tags = opts.tags ?? [];
    const favoritesOnly = Boolean(opts.favoritesOnly);

    let sql = 'SELECT * FROM snippets WHERE 1=1';
    const args: any[] = [];

    if (favoritesOnly) {
      sql += ' AND is_favorite=1';
    }

    if (language) {
      sql += ' AND language=?';
      args.push(language);
    }

    if (query) {
      sql += ' AND (title LIKE ? OR code LIKE ? OR tags LIKE ?)';
      const like = `%${query}%`;
      args.push(like, like, like);
    }

    // Naive tags filtering (offline-friendly, simple SQL). Store tags as JSON string; LIKE works.
    for (const t of tags) {
      sql += ' AND tags LIKE ?';
      args.push(`%${t}%`);
    }

    sql += ' ORDER BY updated_at DESC';

    const rows = await getAllDb(sql, args);
    return rows.map(rowToSnippet);
  }


  async getSnippetById(id: string): Promise<Snippet | null> {
    await ensureDbInitialized();
    const sql = 'SELECT * FROM snippets WHERE id=? LIMIT 1';
    const row = await getFirstDb(sql, [id]);
    return row ? rowToSnippet(row) : null;
  }

  async addAsset(input: Omit<SnippetAsset, 'id' | 'createdAt'>) {
    await ensureDbInitialized();
    const id = uid('asset');
    const createdAt = nowMs();
    await runDb(
      'INSERT INTO snippet_assets (id, snippet_id, asset_type, uri, filename, mime_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, input.snippetId, input.assetType, input.uri, input.filename, input.mimeType, createdAt]
    );
    return { ...input, id, createdAt } satisfies SnippetAsset;
  }

  async listAssets(snippetId: string): Promise<SnippetAsset[]> {
    await ensureDbInitialized();
    const rows = await getAllDb('SELECT * FROM snippet_assets WHERE snippet_id=? ORDER BY created_at DESC', [snippetId]);

    return rows.map((r: any) => ({
      id: String(r.id),
      snippetId: String(r.snippet_id),
      assetType: r.asset_type === 'screenshot' ? 'screenshot' : 'file',
      uri: String(r.uri),
      filename: r.filename ? String(r.filename) : null,
      mimeType: r.mime_type ? String(r.mime_type) : null,
      createdAt: Number(r.created_at),
    }));
  }

  async removeAsset(assetId: string) {
    await ensureDbInitialized();
    await runDb('DELETE FROM snippet_assets WHERE id=?', [assetId]);
  }

  async saveExplanation(input: Omit<SnippetExplanation, 'id' | 'createdAt'>) {
    await ensureDbInitialized();
    const id = uid('ai');
    const createdAt = nowMs();
    await runDb(
      'INSERT INTO snippet_explanations (id, snippet_id, provider, prompt_type, content, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, input.snippetId, input.provider, input.promptType, input.content, createdAt]
    );
    return { ...input, id, createdAt } satisfies SnippetExplanation;
  }

  async latestExplanation(snippetId: string): Promise<SnippetExplanation | null> {
    await ensureDbInitialized();
    const row = await getFirstDb(
      'SELECT * FROM snippet_explanations WHERE snippet_id=? ORDER BY created_at DESC LIMIT 1',
      [snippetId]
    );
    if (!row) return null;
    return {
      id: String(row.id),
      snippetId: String(row.snippet_id),
      provider: String(row.provider),
      promptType: row.prompt_type,
      content: String(row.content),
      createdAt: Number(row.created_at),
    };
  }
}

