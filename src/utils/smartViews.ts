import type { Folder, Note, SavedView, SortDirection, SortField } from '../types/models';
import { extractAssetIds, extractLinkedNoteIds, hasNodeType } from './noteAnalysis';
import { getDescendantFolderIds } from './searchEngine';

const DAY_MS = 24 * 60 * 60 * 1000;

export function sortNotes(
  notes: Note[],
  field: SortField,
  direction: SortDirection
): Note[] {
  const dir = direction === 'asc' ? 1 : -1;
  return [...notes].sort((a, b) => {
    if (field === 'title') {
      return (a.title || '').localeCompare(b.title || '', 'ja') * dir;
    }
    if (field === 'createdAt') return (a.createdAt - b.createdAt) * dir;
    if (field === 'sortOrder') return (a.sortOrder - b.sortOrder) * dir;
    return (a.updatedAt - b.updatedAt) * dir;
  });
}

export function evaluateSmartView(
  notes: Note[],
  folders: Folder[],
  view: SavedView,
  now: number = Date.now()
): Note[] {
  const { filters, sortSettings } = view;
  const allowedFolders =
    filters.folderId && filters.includeSubfolders !== false
      ? getDescendantFolderIds(filters.folderId, folders)
      : filters.folderId
      ? new Set([filters.folderId])
      : null;

  const matched = notes.filter((note) => {
    if (note.deletedAt !== null) return false;

    if (typeof filters.updatedWithinDays === 'number' && filters.updatedWithinDays > 0) {
      if (now - note.updatedAt > filters.updatedWithinDays * DAY_MS) return false;
    }

    if (typeof filters.notUpdatedWithinDays === 'number' && filters.notUpdatedWithinDays > 0) {
      if (now - note.updatedAt < filters.notUpdatedWithinDays * DAY_MS) return false;
    }

    if (filters.tagIds && filters.tagIds.length > 0) {
      if (!filters.tagIds.every((tid) => note.tags.includes(tid))) return false;
    }

    if (allowedFolders && (!note.folderId || !allowedFolders.has(note.folderId))) {
      return false;
    }

    if (filters.favoriteOnly && !note.favorite) return false;

    if (filters.hasAttachments === true && extractAssetIds(note.contentJson).length === 0) {
      return false;
    }
    if (filters.hasAttachments === false && extractAssetIds(note.contentJson).length > 0) {
      return false;
    }

    if (filters.hasLinks === true && extractLinkedNoteIds(note.contentJson).length === 0) {
      return false;
    }

    if (filters.hasMath === true && !hasNodeType(note.contentJson, ['mathInline', 'mathBlock'])) {
      return false;
    }

    if (filters.hasCode === true && !hasNodeType(note.contentJson, ['codeBlock'])) {
      return false;
    }

    if (filters.textContains && filters.textContains.trim()) {
      const needle = filters.textContains.trim().toLowerCase();
      const hay = `${note.title}\n${note.contentText}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }

    return true;
  });

  return sortNotes(matched, sortSettings.field, sortSettings.direction);
}

export function createPresetSmartViews(now: number = Date.now()): SavedView[] {
  return [
    {
      id: 'preset-recent-7d',
      name: '最近7日間に編集したノート',
      filters: { updatedWithinDays: 7 },
      sortSettings: { field: 'updatedAt', direction: 'desc' },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'preset-favorites',
      name: 'お気に入りノート',
      filters: { favoriteOnly: true },
      sortSettings: { field: 'updatedAt', direction: 'desc' },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'preset-with-attachments',
      name: '添付ファイル・画像あり',
      filters: { hasAttachments: true },
      sortSettings: { field: 'updatedAt', direction: 'desc' },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'preset-stale-30d',
      name: '30日以上更新されていないノート',
      filters: { notUpdatedWithinDays: 30 },
      sortSettings: { field: 'updatedAt', direction: 'asc' },
      createdAt: now,
      updatedAt: now,
    },
  ];
}
