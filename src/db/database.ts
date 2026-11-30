import Dexie, { type Table } from 'dexie';
import {
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type Asset,
  type Folder,
  type Note,
  type NoteHistory,
  type ReusableBlock,
  type SavedView,
  type SearchHistoryEntry,
  type Tag,
  type TiptapNode,
} from '../types/models';
import { extractAssetIds, extractLinkedNoteIds, extractPlainText } from '../utils/noteAnalysis';
import { createPresetSmartViews } from '../utils/smartViews';

export class NotebaseDatabase extends Dexie {
  notes!: Table<Note, string>;
  folders!: Table<Folder, string>;
  tags!: Table<Tag, string>;
  assets!: Table<Asset, string>;
  noteHistories!: Table<NoteHistory, string>;
  savedViews!: Table<SavedView, string>;
  reusableBlocks!: Table<ReusableBlock, string>;
  settings!: Table<AppSettings, string>;
  searchHistory!: Table<SearchHistoryEntry, string>;

  constructor() {
    super('notebase_local_db');
    this.version(1).stores({
      notes: 'id, title, folderId, *tags, favorite, createdAt, updatedAt, lastOpenedAt, deletedAt, sortOrder',
      folders: 'id, name, parentId, createdAt, sortOrder',
      tags: 'id, name, createdAt',
      assets: 'id, fileName, mimeType, size, createdAt',
      noteHistories: 'id, noteId, createdAt',
      savedViews: 'id, name, createdAt, updatedAt',
      reusableBlocks: 'id, name, type, createdAt, updatedAt',
      settings: 'id',
      searchHistory: 'id, query, createdAt',
    });
  }
}

export const db = new NotebaseDatabase();

export function toFriendlyDbError(err: unknown): Error {
  const msg = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : '';
  if (
    name === 'QuotaExceededError' ||
    msg.toLowerCase().includes('quota') ||
    msg.toLowerCase().includes('storage')
  ) {
    return new Error(
      'ブラウザの保存容量が不足しているため保存できませんでした。ゴミ箱を空にするか、バックアップを書き出して空き容量を確保してください。'
    );
  }
  return new Error(
    `ローカルデータベースへの保存に失敗しました（${msg || '不明なエラー'}）。バックアップを保存したうえでページを再読み込みしてください。`
  );
}

export async function initializeDatabase(): Promise<AppSettings> {
  try {
    let settings = await db.settings.get('app');
    if (!settings) {
      settings = { ...DEFAULT_APP_SETTINGS };
      await db.settings.put(settings);
    } else {
      // Merge newly added default keys on upgrade without overwriting user choices
      settings = {
        ...DEFAULT_APP_SETTINGS,
        ...settings,
        toolbarItems: { ...DEFAULT_APP_SETTINGS.toolbarItems, ...(settings.toolbarItems ?? {}) },
        infoFields: { ...DEFAULT_APP_SETTINGS.infoFields, ...(settings.infoFields ?? {}) },
        features: { ...DEFAULT_APP_SETTINGS.features, ...(settings.features ?? {}) },
      };
      await db.settings.put(settings);
    }

    const viewCount = await db.savedViews.count();
    if (viewCount === 0) {
      await db.savedViews.bulkPut(createPresetSmartViews());
    }
    return settings;
  } catch (err) {
    throw toFriendlyDbError(err);
  }
}

export async function createNewNote(params?: {
  title?: string;
  folderId?: string | null;
  tags?: string[];
  contentJson?: TiptapNode;
}): Promise<Note> {
  const now = Date.now();
  const contentJson: TiptapNode = params?.contentJson ?? {
    type: 'doc',
    content: [{ type: 'paragraph' }],
  };
  const note: Note = {
    id: crypto.randomUUID(),
    title: params?.title ?? '',
    contentJson,
    contentText: extractPlainText(contentJson),
    folderId: params?.folderId ?? null,
    tags: params?.tags ?? [],
    favorite: false,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
    deletedAt: null,
    sortOrder: now,
    linkedNoteIds: extractLinkedNoteIds(contentJson),
  };
  try {
    await db.notes.put(note);
    return note;
  } catch (err) {
    throw toFriendlyDbError(err);
  }
}

export async function saveNoteContent(
  noteId: string,
  updates: Partial<Pick<Note, 'title' | 'contentJson' | 'folderId' | 'tags' | 'favorite' | 'sortOrder'>>
): Promise<Note> {
  try {
    const existing = await db.notes.get(noteId);
    if (!existing) throw new Error('対象のノートが見つかりません。');
    const nextJson = updates.contentJson ?? existing.contentJson;
    const nextNote: Note = {
      ...existing,
      ...updates,
      contentJson: nextJson,
      contentText: updates.contentJson ? extractPlainText(nextJson) : existing.contentText,
      linkedNoteIds: updates.contentJson
        ? extractLinkedNoteIds(nextJson)
        : existing.linkedNoteIds,
      updatedAt: Date.now(),
    };
    await db.notes.put(nextNote);
    return nextNote;
  } catch (err) {
    throw toFriendlyDbError(err);
  }
}

export async function recordNoteHistory(
  note: Note,
  description: string,
  retentionCount = 30
): Promise<NoteHistory | null> {
  try {
    const existing = await db.noteHistories.where('noteId').equals(note.id).sortBy('createdAt');
    const latest = existing[existing.length - 1];
    const snapshotStr = JSON.stringify(note.contentJson);
    if (
      latest &&
      latest.titleSnapshot === note.title &&
      JSON.stringify(latest.contentSnapshot) === snapshotStr
    ) {
      return null; // Suppress duplicate snapshot
    }

    const entry: NoteHistory = {
      id: crypto.randomUUID(),
      noteId: note.id,
      contentSnapshot: structuredClone(note.contentJson),
      titleSnapshot: note.title,
      createdAt: Date.now(),
      description,
    };
    await db.noteHistories.put(entry);

    if (existing.length + 1 > retentionCount) {
      const toDelete = existing
        .slice(0, existing.length + 1 - retentionCount)
        .map((h) => h.id);
      await db.noteHistories.bulkDelete(toDelete);
    }
    return entry;
  } catch (err) {
    throw toFriendlyDbError(err);
  }
}

export async function restoreNoteFromHistory(
  noteId: string,
  historyId: string,
  retentionCount = 30
): Promise<Note> {
  const note = await db.notes.get(noteId);
  const hist = await db.noteHistories.get(historyId);
  if (!note || !hist) {
    throw new Error('復元対象のノートまたは履歴が見つかりません。');
  }
  // Save current state before restoring so no data is lost
  await recordNoteHistory(note, '復元前の自動バックアップ', retentionCount);
  return saveNoteContent(noteId, {
    title: hist.titleSnapshot,
    contentJson: structuredClone(hist.contentSnapshot),
  });
}

export async function duplicateNote(noteId: string): Promise<Note> {
  const orig = await db.notes.get(noteId);
  if (!orig) throw new Error('複製元のノートが見つかりません。');
  return createNewNote({
    title: orig.title ? `${orig.title} (コピー)` : '無題のノート (コピー)',
    folderId: orig.folderId,
    tags: [...orig.tags],
    contentJson: structuredClone(orig.contentJson),
  });
}

export async function moveNoteToTrash(noteId: string): Promise<void> {
  await db.notes.update(noteId, { deletedAt: Date.now() });
}

export async function restoreNoteFromTrash(noteId: string): Promise<void> {
  await db.notes.update(noteId, { deletedAt: null, updatedAt: Date.now() } as Partial<Note>);
}

export async function permanentlyDeleteNotes(noteIds: string[]): Promise<void> {
  if (noteIds.length === 0) return;
  const idSet = new Set(noteIds);
  const toDeleteNotes = await db.notes.bulkGet(noteIds);
  const candidateAssets = new Set<string>();
  for (const n of toDeleteNotes) {
    if (!n) continue;
    for (const aid of extractAssetIds(n.contentJson)) {
      candidateAssets.add(aid);
    }
  }

  // Delete notes and their histories
  await db.notes.bulkDelete(noteIds);
  for (const nid of noteIds) {
    await db.noteHistories.where('noteId').equals(nid).delete();
  }

  // Only delete assets NOT referenced by any remaining note!
  if (candidateAssets.size > 0) {
    const remainingNotes = await db.notes.toArray();
    const stillUsedAssets = new Set<string>();
    for (const rn of remainingNotes) {
      if (idSet.has(rn.id)) continue;
      for (const aid of extractAssetIds(rn.contentJson)) {
        stillUsedAssets.add(aid);
      }
    }
    const orphanIds = Array.from(candidateAssets).filter((aid) => !stillUsedAssets.has(aid));
    if (orphanIds.length > 0) {
      await db.assets.bulkDelete(orphanIds);
    }
  }
}

export async function saveAssetFile(file: File | Blob, fileName: string): Promise<Asset> {
  const asset: Asset = {
    id: crypto.randomUUID(),
    fileName,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    blob: file,
    createdAt: Date.now(),
  };
  try {
    await db.assets.put(asset);
    return asset;
  } catch (err) {
    throw toFriendlyDbError(err);
  }
}

export async function deleteFolderWithMigration(
  folderId: string,
  targetFolderId: string | null
): Promise<void> {
  const allFolders = await db.folders.toArray();
  // Move direct child folders to targetFolderId (or root) to avoid orphan hierarchy
  for (const f of allFolders) {
    if (f.parentId === folderId) {
      await db.folders.update(f.id, { parentId: targetFolderId });
    }
  }
  const notesInFolder = await db.notes.where('folderId').equals(folderId).toArray();
  for (const n of notesInFolder) {
    await db.notes.update(n.id, { folderId: targetFolderId });
  }
  await db.folders.delete(folderId);
}

export async function getStorageStatus(): Promise<{
  supported: boolean;
  persisted: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
}> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return { supported: false, persisted: false, usageBytes: null, quotaBytes: null };
  }
  let persisted = false;
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  try {
    if (navigator.storage.persisted) {
      persisted = await navigator.storage.persisted();
    }
    if (navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      usageBytes = est.usage ?? null;
      quotaBytes = est.quota ?? null;
    }
  } catch {
    // ignore storage estimate errors
  }
  return { supported: true, persisted, usageBytes, quotaBytes };
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
