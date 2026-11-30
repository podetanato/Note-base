import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_APP_SETTINGS,
  type ActiveSection,
  type AppSettings,
  type Asset,
  type Folder,
  type InspectorTab,
  type Note,
  type ReusableBlock,
  type SavedView,
  type SearchHistoryEntry,
  type Tag,
  type TiptapNode,
} from '../types/models';
import {
  createNewNote,
  db,
  deleteFolderWithMigration,
  duplicateNote,
  initializeDatabase,
  moveNoteToTrash,
  permanentlyDeleteNotes,
  recordNoteHistory,
  restoreNoteFromHistory,
  restoreNoteFromTrash,
  saveAssetFile,
  saveNoteContent,
  toFriendlyDbError,
} from '../db/database';
import { applySettingsToDocument } from '../utils/formatters';
import type { SnackbarMessage } from '../components/md3';

interface AppContextValue {
  ready: boolean;
  dbError: string | null;
  settings: AppSettings;
  notes: Note[];
  activeNotes: Note[];
  trashedNotes: Note[];
  folders: Folder[];
  tags: Tag[];
  assets: Asset[];
  savedViews: SavedView[];
  reusableBlocks: ReusableBlock[];
  searchHistory: SearchHistoryEntry[];

  activeSection: ActiveSection;
  activeFolderId: string | null;
  activeTagId: string | null;
  activeSmartViewId: string | null;
  activeNoteId: string | null;
  secondaryNoteId: string | null;
  splitMode: boolean;
  inspectorOpen: boolean;
  inspectorTab: InspectorTab;
  mobileDrawerOpen: boolean;
  showOnboarding: boolean;
  scrollToHeadingId: string | null;
  snackbar: SnackbarMessage | null;
  hasUnsavedChanges: boolean;

  setMobileDrawerOpen: (open: boolean) => void;
  setInspectorOpen: (open: boolean) => void;
  setInspectorTab: (tab: InspectorTab) => void;
  setShowOnboarding: (show: boolean) => void;
  setScrollToHeadingId: (id: string | null) => void;
  setHasUnsavedChanges: (dirty: boolean) => void;
  dismissSnackbar: () => void;
  notify: (
    text: string,
    tone?: SnackbarMessage['tone'],
    action?: { label: string; onClick: () => void }
  ) => void;

  navigateTo: (
    section: ActiveSection,
    opts?: { folderId?: string | null; tagId?: string | null; smartViewId?: string | null }
  ) => void;
  openNote: (noteId: string, opts?: { inSplit?: boolean; headingId?: string }) => Promise<void>;
  closeSplitView: () => void;
  swapSplitNotes: () => void;

  handleCreateNote: (opts?: {
    title?: string;
    folderId?: string | null;
    tags?: string[];
    contentJson?: TiptapNode;
  }) => Promise<Note>;
  handleSaveNote: (
    noteId: string,
    updates: Partial<Pick<Note, 'title' | 'contentJson' | 'folderId' | 'tags' | 'favorite' | 'sortOrder'>>,
    opts?: { recordHistory?: boolean; historyDesc?: string }
  ) => Promise<Note>;
  handleDuplicateNote: (noteId: string) => Promise<void>;
  handleTrashNote: (noteId: string) => Promise<void>;
  handleRestoreNote: (noteId: string) => Promise<void>;
  handlePermanentDelete: (noteIds: string[]) => Promise<void>;
  handleEmptyTrash: () => Promise<void>;
  handleBulkMoveFolder: (noteIds: string[], folderId: string | null) => Promise<void>;
  handleBulkToggleTag: (noteIds: string[], tagId: string, add: boolean) => Promise<void>;
  handleBulkTrash: (noteIds: string[]) => Promise<void>;
  handleRestoreHistory: (noteId: string, historyId: string) => Promise<Note>;

  handleCreateFolder: (name: string, parentId?: string | null) => Promise<Folder>;
  handleRenameFolder: (folderId: string, name: string) => Promise<void>;
  handleMoveFolder: (folderId: string, newParentId: string | null) => Promise<void>;
  handleDeleteFolder: (folderId: string, targetFolderId: string | null) => Promise<void>;

  handleCreateTag: (name: string, color: string) => Promise<Tag>;
  handleUpdateTag: (tagId: string, name: string, color: string) => Promise<void>;
  handleDeleteTag: (tagId: string) => Promise<void>;

  handleUploadAsset: (file: File | Blob, fileName: string) => Promise<Asset>;
  handleSaveReusableBlock: (name: string, type: string, contentJson: TiptapNode) => Promise<ReusableBlock>;
  handleDeleteReusableBlock: (id: string) => Promise<void>;
  handleSaveSmartView: (view: SavedView) => Promise<void>;
  handleDeleteSmartView: (id: string) => Promise<void>;
  handleAddSearchHistory: (query: string) => Promise<void>;
  handleClearSearchHistory: () => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  refreshAll: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [notes, setNotes] = useState<Note[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [savedViews, setSavedViews] = useState<SavedView[]>([]);
  const [reusableBlocks, setReusableBlocks] = useState<ReusableBlock[]>([]);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>([]);

  const [activeSection, setActiveSection] = useState<ActiveSection>('home');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [activeTagId, setActiveTagId] = useState<string | null>(null);
  const [activeSmartViewId, setActiveSmartViewId] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [secondaryNoteId, setSecondaryNoteId] = useState<string | null>(null);
  const [splitMode, setSplitMode] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('toc');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [scrollToHeadingId, setScrollToHeadingId] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState<SnackbarMessage | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const snackbarTimerRef = useRef<number | null>(null);

  const notify = useCallback(
    (
      text: string,
      tone: SnackbarMessage['tone'] = 'info',
      action?: { label: string; onClick: () => void }
    ) => {
      if (snackbarTimerRef.current) window.clearTimeout(snackbarTimerRef.current);
      setSnackbar({
        id: crypto.randomUUID(),
        text,
        tone,
        actionLabel: action?.label,
        onAction: action?.onClick,
      });
      snackbarTimerRef.current = window.setTimeout(() => {
        setSnackbar(null);
      }, 4500);
    },
    []
  );

  const dismissSnackbar = useCallback(() => setSnackbar(null), []);

  const refreshAll = useCallback(async () => {
    try {
      const [n, f, t, a, sv, rb, sh, st] = await Promise.all([
        db.notes.toArray(),
        db.folders.orderBy('sortOrder').toArray(),
        db.tags.orderBy('createdAt').toArray(),
        db.assets.toArray(),
        db.savedViews.toArray(),
        db.reusableBlocks.toArray(),
        db.searchHistory.orderBy('createdAt').reverse().toArray(),
        db.settings.get('app'),
      ]);
      setNotes(n);
      setFolders(f);
      setTags(t);
      setAssets(a);
      setSavedViews(sv);
      setReusableBlocks(rb);
      setSearchHistory(sh);
      if (st) {
        setSettings(st);
        applySettingsToDocument(st);
      }
    } catch (err) {
      setDbError(toFriendlyDbError(err).message);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const initSettings = await initializeDatabase();
        if (cancelled) return;
        setSettings(initSettings);
        applySettingsToDocument(initSettings);
        setInspectorOpen(initSettings.rightPanelDefaultOpen);

        const params = new URLSearchParams(window.location.search);
        const autostart = params.get('autostart') === '1';
        if (!initSettings.onboardingCompleted && !autostart) {
          setShowOnboarding(true);
        }
        await refreshAll();
        if (!cancelled) setReady(true);
      } catch (err) {
        if (!cancelled) {
          setDbError(toFriendlyDbError(err).message);
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshAll]);

  // Listen to system dark mode changes when theme === 'system'
  useEffect(() => {
    if (settings.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applySettingsToDocument(settings);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [settings]);

  // Warn user on tab close if unsaved changes exist
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges]);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next: AppSettings = {
        ...prev,
        ...patch,
        toolbarItems: { ...prev.toolbarItems, ...(patch.toolbarItems ?? {}) },
        infoFields: { ...prev.infoFields, ...(patch.infoFields ?? {}) },
        features: { ...prev.features, ...(patch.features ?? {}) },
      };
      applySettingsToDocument(next);
      db.settings.put(next).catch((err) => {
        setDbError(toFriendlyDbError(err).message);
      });
      return next;
    });
  }, []);

  const navigateTo = useCallback(
    (
      section: ActiveSection,
      opts?: { folderId?: string | null; tagId?: string | null; smartViewId?: string | null }
    ) => {
      setActiveSection(section);
      if (opts && 'folderId' in opts) setActiveFolderId(opts.folderId ?? null);
      if (opts && 'tagId' in opts) setActiveTagId(opts.tagId ?? null);
      if (opts && 'smartViewId' in opts) setActiveSmartViewId(opts.smartViewId ?? null);
      setMobileDrawerOpen(false);
    },
    []
  );

  const openNote = useCallback(
    async (noteId: string, opts?: { inSplit?: boolean; headingId?: string }) => {
      const now = Date.now();
      if (opts?.inSplit && settings.features.splitView) {
        setSecondaryNoteId(noteId);
        setSplitMode(true);
      } else {
        setActiveNoteId(noteId);
        setActiveSection('editor');
      }
      if (opts?.headingId) {
        setScrollToHeadingId(opts.headingId);
      }
      setMobileDrawerOpen(false);
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, lastOpenedAt: now } : n))
      );
      await db.notes.update(noteId, { lastOpenedAt: now } as any).catch(() => {});
    },
    [settings.features.splitView]
  );

  const closeSplitView = useCallback(() => {
    setSplitMode(false);
    setSecondaryNoteId(null);
  }, []);

  const swapSplitNotes = useCallback(() => {
    if (!secondaryNoteId) return;
    const primary = activeNoteId;
    setActiveNoteId(secondaryNoteId);
    setSecondaryNoteId(primary);
  }, [activeNoteId, secondaryNoteId]);

  const handleCreateNote = useCallback(
    async (opts?: {
      title?: string;
      folderId?: string | null;
      tags?: string[];
      contentJson?: TiptapNode;
    }) => {
      try {
        const folderId =
          opts && 'folderId' in opts
            ? opts.folderId
            : activeSection === 'folder'
            ? activeFolderId
            : null;
        const noteTags =
          opts?.tags ?? (activeSection === 'tag' && activeTagId ? [activeTagId] : []);
        const created = await createNewNote({
          title: opts?.title ?? '',
          folderId,
          tags: noteTags,
          contentJson: opts?.contentJson,
        });
        setNotes((prev) => [created, ...prev]);
        setActiveNoteId(created.id);
        setActiveSection('editor');
        setMobileDrawerOpen(false);
        return created;
      } catch (err) {
        const msg = toFriendlyDbError(err).message;
        notify(msg, 'error');
        throw err;
      }
    },
    [activeFolderId, activeSection, activeTagId, notify]
  );

  const handleSaveNote = useCallback(
    async (
      noteId: string,
      updates: Partial<Pick<Note, 'title' | 'contentJson' | 'folderId' | 'tags' | 'favorite' | 'sortOrder'>>,
      opts?: { recordHistory?: boolean; historyDesc?: string }
    ) => {
      try {
        const saved = await saveNoteContent(noteId, updates);
        setNotes((prev) => prev.map((n) => (n.id === noteId ? saved : n)));
        if (opts?.recordHistory && settings.features.versionHistory) {
          await recordNoteHistory(
            saved,
            opts.historyDesc || '自動スナップショット',
            settings.historyRetentionCount
          );
        }
        return saved;
      } catch (err) {
        const msg = toFriendlyDbError(err).message;
        notify(msg, 'error');
        throw err;
      }
    },
    [notify, settings.features.versionHistory, settings.historyRetentionCount]
  );

  const handleDuplicateNote = useCallback(
    async (noteId: string) => {
      try {
        const copy = await duplicateNote(noteId);
        setNotes((prev) => [copy, ...prev]);
        notify('ノートを複製しました', 'success');
      } catch (err) {
        notify(toFriendlyDbError(err).message, 'error');
      }
    },
    [notify]
  );

  const handleTrashNote = useCallback(
    async (noteId: string) => {
      await moveNoteToTrash(noteId);
      const now = Date.now();
      setNotes((prev) => prev.map((n) => (n.id === noteId ? { ...n, deletedAt: now } : n)));
      if (activeNoteId === noteId) {
        setActiveNoteId(null);
        setActiveSection('all');
      }
      if (secondaryNoteId === noteId) {
        closeSplitView();
      }
      notify('ゴミ箱へ移動しました', 'info', {
        label: '元に戻す',
        onClick: () => {
          restoreNoteFromTrash(noteId).then(() => refreshAll());
        },
      });
    },
    [activeNoteId, closeSplitView, notify, refreshAll, secondaryNoteId]
  );

  const handleRestoreNote = useCallback(
    async (noteId: string) => {
      await restoreNoteFromTrash(noteId);
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, deletedAt: null, updatedAt: Date.now() } : n))
      );
      notify('ノートを復元しました', 'success');
    },
    [notify]
  );

  const handlePermanentDelete = useCallback(
    async (noteIds: string[]) => {
      await permanentlyDeleteNotes(noteIds);
      await refreshAll();
      notify(`${noteIds.length}件のノートを完全に削除しました`, 'info');
    },
    [notify, refreshAll]
  );

  const handleEmptyTrash = useCallback(async () => {
    const trashIds = notes.filter((n) => n.deletedAt !== null).map((n) => n.id);
    if (trashIds.length === 0) return;
    await permanentlyDeleteNotes(trashIds);
    await refreshAll();
    notify('ゴミ箱を空にしました', 'info');
  }, [notes, notify, refreshAll]);

  const handleBulkMoveFolder = useCallback(
    async (noteIds: string[], folderId: string | null) => {
      const now = Date.now();
      await Promise.all(noteIds.map((id) => db.notes.update(id, { folderId, updatedAt: now })));
      setNotes((prev) =>
        prev.map((n) => (noteIds.includes(n.id) ? { ...n, folderId, updatedAt: now } : n))
      );
      notify(`${noteIds.length}件のノートを移動しました`, 'success');
    },
    [notify]
  );

  const handleBulkToggleTag = useCallback(
    async (noteIds: string[], tagId: string, add: boolean) => {
      const now = Date.now();
      const updatedMap = new Map<string, string[]>();
      for (const n of notes) {
        if (!noteIds.includes(n.id)) continue;
        const nextTags = add
          ? Array.from(new Set([...n.tags, tagId]))
          : n.tags.filter((t) => t !== tagId);
        updatedMap.set(n.id, nextTags);
      }
      await Promise.all(
        Array.from(updatedMap.entries()).map(([id, nextTags]) =>
          db.notes.update(id, { tags: nextTags, updatedAt: now })
        )
      );
      setNotes((prev) =>
        prev.map((n) =>
          updatedMap.has(n.id) ? { ...n, tags: updatedMap.get(n.id)!, updatedAt: now } : n
        )
      );
      notify('タグを更新しました', 'success');
    },
    [notes, notify]
  );

  const handleBulkTrash = useCallback(
    async (noteIds: string[]) => {
      const now = Date.now();
      await Promise.all(noteIds.map((id) => db.notes.update(id, { deletedAt: now })));
      setNotes((prev) =>
        prev.map((n) => (noteIds.includes(n.id) ? { ...n, deletedAt: now } : n))
      );
      notify(`${noteIds.length}件をゴミ箱へ移動しました`, 'info');
    },
    [notify]
  );

  const handleRestoreHistory = useCallback(
    async (noteId: string, historyId: string) => {
      const restored = await restoreNoteFromHistory(
        noteId,
        historyId,
        settings.historyRetentionCount
      );
      setNotes((prev) => prev.map((n) => (n.id === noteId ? restored : n)));
      notify('選択した履歴から復元しました（復元前の状態も履歴に保存されました）', 'success');
      return restored;
    },
    [notify, settings.historyRetentionCount]
  );

  const handleCreateFolder = useCallback(
    async (name: string, parentId: string | null = null) => {
      const folder: Folder = {
        id: crypto.randomUUID(),
        name: name.trim() || '新しいフォルダ',
        parentId,
        createdAt: Date.now(),
        sortOrder: Date.now(),
      };
      await db.folders.put(folder);
      setFolders((prev) => [...prev, folder]);
      notify(`フォルダ「${folder.name}」を作成しました`, 'success');
      return folder;
    },
    [notify]
  );

  const handleRenameFolder = useCallback(
    async (folderId: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      await db.folders.update(folderId, { name: trimmed });
      setFolders((prev) => prev.map((f) => (f.id === folderId ? { ...f, name: trimmed } : f)));
    },
    []
  );

  const handleMoveFolder = useCallback(
    async (folderId: string, newParentId: string | null) => {
      if (folderId === newParentId) return;
      // Prevent moving into own descendant
      let cursor = newParentId;
      while (cursor) {
        if (cursor === folderId) {
          notify('自分のサブフォルダの中へは移動できません', 'warning');
          return;
        }
        cursor = folders.find((f) => f.id === cursor)?.parentId ?? null;
      }
      await db.folders.update(folderId, { parentId: newParentId });
      setFolders((prev) =>
        prev.map((f) => (f.id === folderId ? { ...f, parentId: newParentId } : f))
      );
    },
    [folders, notify]
  );

  const handleDeleteFolder = useCallback(
    async (folderId: string, targetFolderId: string | null) => {
      await deleteFolderWithMigration(folderId, targetFolderId);
      if (activeFolderId === folderId) {
        setActiveFolderId(targetFolderId);
        if (!targetFolderId) setActiveSection('all');
      }
      await refreshAll();
      notify('フォルダを削除しました', 'info');
    },
    [activeFolderId, notify, refreshAll]
  );

  const handleCreateTag = useCallback(
    async (name: string, color: string) => {
      const tag: Tag = {
        id: crypto.randomUUID(),
        name: name.trim() || '新しいタグ',
        color,
        createdAt: Date.now(),
      };
      await db.tags.put(tag);
      setTags((prev) => [...prev, tag]);
      notify(`タグ「${tag.name}」を作成しました`, 'success');
      return tag;
    },
    [notify]
  );

  const handleUpdateTag = useCallback(async (tagId: string, name: string, color: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    await db.tags.update(tagId, { name: trimmed, color });
    setTags((prev) => prev.map((t) => (t.id === tagId ? { ...t, name: trimmed, color } : t)));
  }, []);

  const handleDeleteTag = useCallback(
    async (tagId: string) => {
      const affected = notes.filter((n) => n.tags.includes(tagId));
      await Promise.all(
        affected.map((n) =>
          db.notes.update(n.id, { tags: n.tags.filter((t) => t !== tagId) })
        )
      );
      await db.tags.delete(tagId);
      if (activeTagId === tagId) {
        setActiveTagId(null);
        setActiveSection('all');
      }
      await refreshAll();
      notify('タグを削除しました', 'info');
    },
    [activeTagId, notes, notify, refreshAll]
  );

  const handleUploadAsset = useCallback(
    async (file: File | Blob, fileName: string) => {
      try {
        const asset = await saveAssetFile(file, fileName);
        setAssets((prev) => [asset, ...prev]);
        return asset;
      } catch (err) {
        const msg = toFriendlyDbError(err).message;
        notify(msg, 'error');
        throw err;
      }
    },
    [notify]
  );

  const handleSaveReusableBlock = useCallback(
    async (name: string, type: string, contentJson: TiptapNode) => {
      const now = Date.now();
      const item: ReusableBlock = {
        id: crypto.randomUUID(),
        name: name.trim() || '再利用ブロック',
        type,
        contentJson,
        createdAt: now,
        updatedAt: now,
      };
      await db.reusableBlocks.put(item);
      setReusableBlocks((prev) => [item, ...prev]);
      notify('再利用ブロックとして保存しました', 'success');
      return item;
    },
    [notify]
  );

  const handleDeleteReusableBlock = useCallback(
    async (id: string) => {
      await db.reusableBlocks.delete(id);
      setReusableBlocks((prev) => prev.filter((b) => b.id !== id));
      notify('再利用ブロックを削除しました', 'info');
    },
    [notify]
  );

  const handleSaveSmartView = useCallback(
    async (view: SavedView) => {
      await db.savedViews.put(view);
      setSavedViews((prev) => {
        const exists = prev.some((v) => v.id === view.id);
        return exists ? prev.map((v) => (v.id === view.id ? view : v)) : [...prev, view];
      });
      notify(`スマートビュー「${view.name}」を保存しました`, 'success');
    },
    [notify]
  );

  const handleDeleteSmartView = useCallback(
    async (id: string) => {
      await db.savedViews.delete(id);
      setSavedViews((prev) => prev.filter((v) => v.id !== id));
      if (activeSmartViewId === id) {
        setActiveSmartViewId(null);
      }
      notify('スマートビューを削除しました', 'info');
    },
    [activeSmartViewId, notify]
  );

  const handleAddSearchHistory = useCallback(
    async (query: string) => {
      const trimmed = query.trim();
      if (!trimmed || !settings.saveSearchHistory) return;
      const existing = searchHistory.find((h) => h.query === trimmed);
      if (existing) {
        await db.searchHistory.delete(existing.id);
      }
      const entry: SearchHistoryEntry = {
        id: crypto.randomUUID(),
        query: trimmed,
        createdAt: Date.now(),
      };
      await db.searchHistory.put(entry);
      const all = await db.searchHistory.orderBy('createdAt').reverse().toArray();
      if (all.length > 20) {
        await db.searchHistory.bulkDelete(all.slice(20).map((x) => x.id));
      }
      setSearchHistory(all.slice(0, 20));
    },
    [searchHistory, settings.saveSearchHistory]
  );

  const handleClearSearchHistory = useCallback(async () => {
    await db.searchHistory.clear();
    setSearchHistory([]);
    notify('検索履歴を削除しました', 'info');
  }, [notify]);

  const activeNotes = useMemo(() => notes.filter((n) => n.deletedAt === null), [notes]);
  const trashedNotes = useMemo(() => notes.filter((n) => n.deletedAt !== null), [notes]);

  return (
    <AppContext.Provider
      value={{
        ready,
        dbError,
        settings,
        notes,
        activeNotes,
        trashedNotes,
        folders,
        tags,
        assets,
        savedViews,
        reusableBlocks,
        searchHistory,
        activeSection,
        activeFolderId,
        activeTagId,
        activeSmartViewId,
        activeNoteId,
        secondaryNoteId,
        splitMode,
        inspectorOpen,
        inspectorTab,
        mobileDrawerOpen,
        showOnboarding,
        scrollToHeadingId,
        snackbar,
        hasUnsavedChanges,
        setMobileDrawerOpen,
        setInspectorOpen,
        setInspectorTab,
        setShowOnboarding,
        setScrollToHeadingId,
        setHasUnsavedChanges,
        dismissSnackbar,
        notify,
        navigateTo,
        openNote,
        closeSplitView,
        swapSplitNotes,
        handleCreateNote,
        handleSaveNote,
        handleDuplicateNote,
        handleTrashNote,
        handleRestoreNote,
        handlePermanentDelete,
        handleEmptyTrash,
        handleBulkMoveFolder,
        handleBulkToggleTag,
        handleBulkTrash,
        handleRestoreHistory,
        handleCreateFolder,
        handleRenameFolder,
        handleMoveFolder,
        handleDeleteFolder,
        handleCreateTag,
        handleUpdateTag,
        handleDeleteTag,
        handleUploadAsset,
        handleSaveReusableBlock,
        handleDeleteReusableBlock,
        handleSaveSmartView,
        handleDeleteSmartView,
        handleAddSearchHistory,
        handleClearSearchHistory,
        updateSettings,
        refreshAll,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
