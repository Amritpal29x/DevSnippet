export function nowMs() {
  return Date.now();
}

export function parseTags(tagsJson: string | null | undefined): string[] {
  if (!tagsJson) return [];
  try {
    const parsed = JSON.parse(tagsJson);
    if (Array.isArray(parsed)) return parsed.map(String);
    return [];
  } catch {
    // Fallback for comma-separated stored values.
    return tagsJson
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }
}

export function stringifyTags(tags: string[]) {
  return JSON.stringify(tags);
}

