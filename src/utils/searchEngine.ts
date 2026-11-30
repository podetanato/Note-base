import type { Asset, Folder, Note, Tag } from '../types/models';
import { extractAssetIds, extractHeadings, extractLinkedNoteIds, hasNodeType } from './noteAnalysis';

export interface SearchFilters {
  folderId?: string | null;
  includeSubfolders?: boolean;
  tagIds?: string[];
  favoriteOnly?: boolean;
  hasAttachments?: boolean | null;
  createdAfter?: number | null;
  createdBefore?: number | null;
  updatedAfter?: number | null;
  updatedBefore?: number | null;
  contentKind?: 'all' | 'hasMath' | 'hasCode' | 'hasTable' | 'hasLinks';
}

export interface SearchMatchResult {
  note: Note;
  score: number;
  matchedFields: Array<'title' | 'heading' | 'body' | 'tag' | 'folder' | 'attachment'>;
  snippet: string;
  matchedHeadingId?: string;
}

export function getDescendantFolderIds(rootFolderId: string, folders: Folder[]): Set<string> {
  const result = new Set<string>([rootFolderId]);
  let added = true;
  while (added) {
    added = false;
    for (const f of folders) {
      if (f.parentId && result.has(f.parentId) && !result.has(f.id)) {
        result.add(f.id);
        added = true;
      }
    }
  }
  return result;
}

export function extractSnippetAround(text: string, query: string, radius = 48): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (!query.trim()) return clean.slice(0, radius * 2);
  const lower = clean.toLowerCase();
  const idx = lower.indexOf(query.trim().toLowerCase());
  if (idx === -1) return clean.slice(0, radius * 2);
  const start = Math.max(0, idx - radius);
  const end = Math.min(clean.length, idx + query.length + radius);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
}

export function searchNotes(
  notes: Note[],
  folders: Folder[],
  tags: Tag[],
  assets: Asset[],
  rawQuery: string,
  filters: SearchFilters = {}
): SearchMatchResult[] {
  const query = rawQuery.trim().toLowerCase();
  const terms = query ? query.split(/\s+/).filter(Boolean) : [];
  const folderMap = new Map(folders.map((f) => [f.id, f]));
  const tagMap = new Map(tags.map((t) => [t.id, t]));
  const assetMap = new Map(assets.map((a) => [a.id, a]));

  const allowedFolders =
    filters.folderId && filters.includeSubfolders !== false
      ? getDescendantFolderIds(filters.folderId, folders)
      : filters.folderId
      ? new Set([filters.folderId])
      : null;

  const results: SearchMatchResult[] = [];

  for (const note of notes) {
    if (note.deletedAt !== null) continue;

    // Apply structural filters
    if (allowedFolders && (!note.folderId || !allowedFolders.has(note.folderId))) continue;
    if (filters.tagIds && filters.tagIds.length > 0) {
      if (!filters.tagIds.every((tid) => note.tags.includes(tid))) continue;
    }
    if (filters.favoriteOnly && !note.favorite) continue;

    const noteAssetIds = extractAssetIds(note.contentJson);
    if (filters.hasAttachments === true && noteAssetIds.length === 0) continue;
    if (filters.hasAttachments === false && noteAssetIds.length > 0) continue;

    if (filters.createdAfter && note.createdAt < filters.createdAfter) continue;
    if (filters.createdBefore && note.createdAt > filters.createdBefore) continue;
    if (filters.updatedAfter && note.updatedAt < filters.updatedAfter) continue;
    if (filters.updatedBefore && note.updatedAt > filters.updatedBefore) continue;

    if (filters.contentKind === 'hasMath' && !hasNodeType(note.contentJson, ['mathInline', 'mathBlock'])) {
      continue;
    }
    if (filters.contentKind === 'hasCode' && !hasNodeType(note.contentJson, ['codeBlock'])) {
      continue;
    }
    if (filters.contentKind === 'hasTable' && !hasNodeType(note.contentJson, ['table'])) {
      continue;
    }
    if (
      filters.contentKind === 'hasLinks' &&
      extractLinkedNoteIds(note.contentJson).length === 0
    ) {
      continue;
    }

    const titleLower = (note.title || '').toLowerCase();
    const bodyLower = (note.contentText || '').toLowerCase();
    const headings = extractHeadings(note.contentJson);
    const noteTags = note.tags.map((id) => tagMap.get(id)?.name ?? '').filter(Boolean);
    const folderName = note.folderId ? folderMap.get(note.folderId)?.name ?? '' : '';
    const attachmentNames = noteAssetIds
      .map((id) => assetMap.get(id)?.fileName ?? '')
      .filter(Boolean);

    if (terms.length === 0) {
      results.push({
        note,
        score: 1,
        matchedFields: [],
        snippet: note.contentText.replace(/\s+/g, ' ').trim().slice(0, 120),
      });
      continue;
    }

    const combinedText = [
      titleLower,
      bodyLower,
      ...noteTags.map((t) => t.toLowerCase()),
      folderName.toLowerCase(),
      ...attachmentNames.map((a) => a.toLowerCase()),
    ].join('\n');

    if (!terms.every((term) => combinedText.includes(term))) {
      continue;
    }

    let score = 0;
    const matchedFields = new Set<SearchMatchResult['matchedFields'][number]>();
    let matchedHeadingId: string | undefined;

    for (const term of terms) {
      if (titleLower.includes(term)) {
        score += 10;
        matchedFields.add('title');
      }
      const headingMatch = headings.find((h) => h.text.toLowerCase().includes(term));
      if (headingMatch) {
        score += 6;
        matchedFields.add('heading');
        if (!matchedHeadingId) matchedHeadingId = headingMatch.id;
      }
      if (bodyLower.includes(term)) {
        score += 4;
        matchedFields.add('body');
      }
      if (noteTags.some((t) => t.toLowerCase().includes(term))) {
        score += 5;
        matchedFields.add('tag');
      }
      if (folderName.toLowerCase().includes(term)) {
        score += 3;
        matchedFields.add('folder');
      }
      if (attachmentNames.some((a) => a.toLowerCase().includes(term))) {
        score += 4;
        matchedFields.add('attachment');
      }
    }

    const snippet = extractSnippetAround(note.contentText || note.title, terms[0]);
    results.push({
      note,
      score,
      matchedFields: Array.from(matchedFields),
      snippet,
      matchedHeadingId,
    });
  }

  return results.sort((a, b) => b.score - a.score || b.note.updatedAt - a.note.updatedAt);
}
