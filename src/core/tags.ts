/** The tags stored in a transaction's `tags_json`. Anything malformed counts as none. */
export function readTags(tagsJson: string): unknown[] {
  try {
    const tags: unknown = JSON.parse(tagsJson);
    return Array.isArray(tags) ? tags : [];
  } catch {
    return [];
  }
}
