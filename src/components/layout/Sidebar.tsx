import React, { useMemo, useState } from 'react';
import {
  ArchiveRestore,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  FilePlus2,
  Files,
  Folder as FolderIcon,
  FolderPlus,
  GitBranch,
  HardDrive,
  Home,
  Inbox,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Search,
  Settings,
  Sparkles,
  Star,
  Tag as TagIcon,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../store/AppContext';
import type { Folder } from '../../types/models';
import { MdButton, MdDialog, MdIconButton } from '../md3';

interface FolderRowProps {
  folder: Folder;
  depth: number;
  childrenMap: Map<string | null, Folder[]>;
  noteCountMap: Map<string, number>;
  onAskDelete: (folder: Folder) => void;
}

const FolderTreeRow: React.FC<FolderRowProps> = ({
  folder,
  depth,
  childrenMap,
  noteCountMap,
  onAskDelete,
}) => {
  const {
    activeSection,
    activeFolderId,
    settings,
    updateSettings,
    navigateTo,
    handleCreateFolder,
    handleRenameFolder,
  } = useApp();

  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(folder.name);

  const subFolders = childrenMap.get(folder.id) ?? [];
  const expanded = settings.expandedFolderIds.includes(folder.id);
  const isActive = activeSection === 'folder' && activeFolderId === folder.id;
  const count = noteCountMap.get(folder.id) ?? 0;

  const toggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = expanded
      ? settings.expandedFolderIds.filter((id) => id !== folder.id)
      : [...settings.expandedFolderIds, folder.id];
    updateSettings({ expandedFolderIds: next });
  };

  return (
    <div>
      <div
        className={`group flex items-center gap-1 pr-1 rounded-[var(--nb-radius-sm)] transition-colors ${
          isActive
            ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-semibold'
            : 'text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container)]'
        }`}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
      >
        <button
          type="button"
          onClick={toggleExpand}
          aria-label={expanded ? 'サブフォルダを閉じる' : 'サブフォルダを開く'}
          className={`p-1 rounded hover:bg-black/5 cursor-pointer ${
            subFolders.length === 0 ? 'opacity-25' : ''
          }`}
        >
          {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>

        {renaming ? (
          <input
            type="text"
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={() => {
              handleRenameFolder(folder.id, nameDraft);
              setRenaming(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleRenameFolder(folder.id, nameDraft);
                setRenaming(false);
              } else if (e.key === 'Escape') {
                setNameDraft(folder.name);
                setRenaming(false);
              }
            }}
            className="flex-1 min-w-0 my-1 px-1.5 py-0.5 text-xs rounded border border-[var(--md-primary)] bg-[var(--md-surface)]"
          />
        ) : (
          <button
            type="button"
            onClick={() => navigateTo('folder', { folderId: folder.id })}
            className="flex-1 min-w-0 flex items-center gap-2 py-1.5 text-left text-sm cursor-pointer truncate"
          >
            <FolderIcon className="w-4 h-4 shrink-0 opacity-75" />
            <span className="truncate">{folder.name}</span>
          </button>
        )}

        <span className="text-[11px] text-[var(--md-on-surface-variant)] tabular-nums px-1 group-hover:hidden">
          {count}
        </span>
        <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            title="サブフォルダを作成"
            aria-label={`${folder.name}にサブフォルダを作成`}
            onClick={(e) => {
              e.stopPropagation();
              handleCreateFolder('新しいサブフォルダ', folder.id);
              if (!expanded) {
                updateSettings({
                  expandedFolderIds: [...settings.expandedFolderIds, folder.id],
                });
              }
            }}
            className="p-1 rounded hover:bg-[var(--md-surface-high)] cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="名前を変更"
            aria-label={`${folder.name}の名前を変更`}
            onClick={(e) => {
              e.stopPropagation();
              setNameDraft(folder.name);
              setRenaming(true);
            }}
            className="p-1 rounded hover:bg-[var(--md-surface-high)] cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="フォルダを削除"
            aria-label={`${folder.name}を削除`}
            onClick={(e) => {
              e.stopPropagation();
              onAskDelete(folder);
            }}
            className="p-1 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {expanded &&
        subFolders.map((sub) => (
          <FolderTreeRow
            key={sub.id}
            folder={sub}
            depth={depth + 1}
            childrenMap={childrenMap}
            noteCountMap={noteCountMap}
            onAskDelete={onAskDelete}
          />
        ))}
    </div>
  );
};

export const Sidebar: React.FC = () => {
  const {
    settings,
    updateSettings,
    activeSection,
    activeTagId,
    activeSmartViewId,
    activeNotes,
    trashedNotes,
    folders,
    tags,
    savedViews,
    mobileDrawerOpen,
    setMobileDrawerOpen,
    navigateTo,
    handleCreateNote,
    handleCreateFolder,
    handleDeleteFolder,
  } = useApp();

  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<{
    folder: Folder | null;
    targetFolderId: string;
  }>({ folder: null, targetFolderId: '' });

  const childrenMap = useMemo(() => {
    const map = new Map<string | null, Folder[]>();
    for (const f of folders) {
      const list = map.get(f.parentId) ?? [];
      list.push(f);
      map.set(f.parentId, list);
    }
    return map;
  }, [folders]);

  const noteCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of activeNotes) {
      if (n.folderId) map.set(n.folderId, (map.get(n.folderId) ?? 0) + 1);
    }
    return map;
  }, [activeNotes]);

  const tagCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of activeNotes) {
      for (const tid of n.tags) {
        map.set(tid, (map.get(tid) ?? 0) + 1);
      }
    }
    return map;
  }, [activeNotes]);

  const rootFolders = childrenMap.get(null) ?? [];

  const navItemClass = (active: boolean) =>
    `w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-[var(--nb-radius-md)] text-sm transition-colors cursor-pointer ${
      active
        ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-semibold'
        : 'text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container)]'
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--md-surface-low)] border-r border-[var(--md-outline-variant)] select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-[var(--md-outline-variant)]">
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="text-lg font-bold tracking-tight text-[var(--md-on-surface)] whitespace-nowrap cursor-pointer"
        >
          NOTEBASE
        </button>
        <MdIconButton
          label="サイドバーを折りたたむ"
          size="sm"
          className="hidden lg:inline-flex"
          onClick={() => updateSettings({ sidebarCollapsed: true })}
        >
          <PanelLeftClose className="w-4 h-4" />
        </MdIconButton>
      </div>

      {/* Primary Action CTA */}
      <div className="p-3">
        <MdButton
          variant="filled"
          className="w-full justify-center"
          icon={<FilePlus2 className="w-4 h-4" />}
          onClick={() => handleCreateNote()}
        >
          新しいノート
        </MdButton>
      </div>

      {/* Scrollable Navigation */}
      <nav aria-label="メインナビゲーション" className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-5">
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className={navItemClass(activeSection === 'home')}
          >
            <span className="flex items-center gap-2.5">
              <Home className="w-4 h-4 shrink-0" />
              <span>ホーム</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('all')}
            className={navItemClass(activeSection === 'all')}
          >
            <span className="flex items-center gap-2.5">
              <Files className="w-4 h-4 shrink-0" />
              <span>すべてのノート</span>
            </span>
            <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
              {activeNotes.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('recent')}
            className={navItemClass(activeSection === 'recent')}
          >
            <span className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 shrink-0" />
              <span>最近使ったノート</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('favorites')}
            className={navItemClass(activeSection === 'favorites')}
          >
            <span className="flex items-center gap-2.5">
              <Star className="w-4 h-4 shrink-0" />
              <span>お気に入り</span>
            </span>
            <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
              {activeNotes.filter((n) => n.favorite).length}
            </span>
          </button>
          {settings.features.fullTextSearch && (
            <button
              type="button"
              onClick={() => navigateTo('search')}
              className={navItemClass(activeSection === 'search')}
            >
              <span className="flex items-center gap-2.5">
                <Search className="w-4 h-4 shrink-0" />
                <span>全文検索</span>
              </span>
            </button>
          )}
          {settings.features.linkGraph && (
            <button
              type="button"
              onClick={() => navigateTo('graph')}
              className={navItemClass(activeSection === 'graph')}
            >
              <span className="flex items-center gap-2.5">
                <GitBranch className="w-4 h-4 shrink-0" />
                <span>リンクグラフ</span>
              </span>
            </button>
          )}
        </div>

        {/* Smart Views */}
        {settings.features.smartViews && (
          <div>
            <div className="flex items-center justify-between px-3 mb-1">
              <button
                type="button"
                onClick={() => navigateTo('smart-views', { smartViewId: null })}
                className="text-xs font-semibold text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] cursor-pointer"
              >
                スマートビュー
              </button>
              <button
                type="button"
                aria-label="スマートビュー管理を開く"
                onClick={() => navigateTo('smart-views', { smartViewId: null })}
                className="text-xs text-[var(--md-primary)] hover:underline cursor-pointer"
              >
                管理
              </button>
            </div>
            <div className="space-y-0.5">
              {savedViews.map((sv) => (
                <button
                  key={sv.id}
                  type="button"
                  onClick={() => navigateTo('smart-views', { smartViewId: sv.id })}
                  className={navItemClass(
                    activeSection === 'smart-views' && activeSmartViewId === sv.id
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Sparkles className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span className="truncate">{sv.name}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Folders */}
        <div>
          <div className="flex items-center justify-between px-3 mb-1">
            <button
              type="button"
              onClick={() => navigateTo('folders-tags')}
              className="text-xs font-semibold text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] cursor-pointer"
            >
              フォルダ
            </button>
            <button
              type="button"
              aria-label="新しいフォルダを作成"
              onClick={() => setCreatingFolder((v) => !v)}
              className="p-1 rounded hover:bg-[var(--md-surface-container)] text-[var(--md-primary)] cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>

          {creatingFolder && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newFolderName.trim()) return;
                await handleCreateFolder(newFolderName.trim(), null);
                setNewFolderName('');
                setCreatingFolder(false);
              }}
              className="px-2 mb-2 flex gap-1"
            >
              <input
                type="text"
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="フォルダ名"
                className="flex-1 min-w-0 px-2 py-1 text-xs rounded-[var(--nb-radius-sm)] border border-[var(--md-primary)] bg-[var(--md-surface)]"
              />
              <button
                type="submit"
                className="px-2 py-1 text-xs rounded-[var(--nb-radius-sm)] bg-[var(--md-primary)] text-[var(--md-on-primary)] cursor-pointer"
              >
                追加
              </button>
            </form>
          )}

          {rootFolders.length === 0 ? (
            <p className="px-3 py-1 text-xs text-[var(--md-on-surface-variant)]">
              フォルダはありません
            </p>
          ) : (
            <div className="space-y-0.5">
              {rootFolders.map((folder) => (
                <FolderTreeRow
                  key={folder.id}
                  folder={folder}
                  depth={0}
                  childrenMap={childrenMap}
                  noteCountMap={noteCountMap}
                  onAskDelete={(f) => setDeleteDialog({ folder: f, targetFolderId: '' })}
                />
              ))}
            </div>
          )}
        </div>

        {/* Tags */}
        <div>
          <div className="flex items-center justify-between px-3 mb-1">
            <button
              type="button"
              onClick={() => navigateTo('folders-tags')}
              className="text-xs font-semibold text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] cursor-pointer"
            >
              タグ
            </button>
            <button
              type="button"
              onClick={() => navigateTo('folders-tags')}
              className="text-xs text-[var(--md-primary)] hover:underline cursor-pointer"
            >
              編集
            </button>
          </div>
          {tags.length === 0 ? (
            <p className="px-3 py-1 text-xs text-[var(--md-on-surface-variant)]">
              タグはありません
            </p>
          ) : (
            <div className="space-y-0.5">
              {tags.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => navigateTo('tag', { tagId: t.id })}
                  className={navItemClass(activeSection === 'tag' && activeTagId === t.id)}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: t.color }}
                    />
                    <span className="truncate">{t.name}</span>
                  </span>
                  <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
                    {tagCountMap.get(t.id) ?? 0}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Utilities */}
        <div className="pt-2 border-t border-[var(--md-outline-variant)] space-y-0.5">
          <button
            type="button"
            onClick={() => navigateTo('folders-tags')}
            className={navItemClass(activeSection === 'folders-tags')}
          >
            <span className="flex items-center gap-2.5">
              <TagIcon className="w-4 h-4 shrink-0" />
              <span>フォルダ・タグ管理</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('assets')}
            className={navItemClass(activeSection === 'assets')}
          >
            <span className="flex items-center gap-2.5">
              <Paperclip className="w-4 h-4 shrink-0" />
              <span>添付ファイル管理</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('export-import')}
            className={navItemClass(activeSection === 'export-import')}
          >
            <span className="flex items-center gap-2.5">
              <Layers className="w-4 h-4 shrink-0" />
              <span>書き出し・読み込み</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('backup')}
            className={navItemClass(activeSection === 'backup')}
          >
            <span className="flex items-center gap-2.5">
              <HardDrive className="w-4 h-4 shrink-0" />
              <span>バックアップと復元</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('trash')}
            className={navItemClass(activeSection === 'trash')}
          >
            <span className="flex items-center gap-2.5">
              <Inbox className="w-4 h-4 shrink-0" />
              <span>ゴミ箱</span>
            </span>
            {trashedNotes.length > 0 && (
              <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
                {trashedNotes.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigateTo('settings')}
            className={navItemClass(activeSection === 'settings')}
          >
            <span className="flex items-center gap-2.5">
              <Settings className="w-4 h-4 shrink-0" />
              <span>設定</span>
            </span>
          </button>
        </div>
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      {settings.sidebarCollapsed ? (
        <div className="no-print hidden lg:flex flex-col items-center py-3 px-1.5 border-r border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] gap-2 shrink-0">
          <MdIconButton
            label="ナビゲーションを開く"
            onClick={() => updateSettings({ sidebarCollapsed: false })}
          >
            <PanelLeftOpen className="w-5 h-5" />
          </MdIconButton>
          <MdIconButton label="新しいノート" onClick={() => handleCreateNote()}>
            <FilePlus2 className="w-5 h-5 text-[var(--md-primary)]" />
          </MdIconButton>
          <MdIconButton label="ホーム" onClick={() => navigateTo('home')}>
            <Home className="w-5 h-5" />
          </MdIconButton>
          <MdIconButton label="検索" onClick={() => navigateTo('search')}>
            <Search className="w-5 h-5" />
          </MdIconButton>
          <MdIconButton label="設定" onClick={() => navigateTo('settings')}>
            <Settings className="w-5 h-5" />
          </MdIconButton>
        </div>
      ) : (
        <aside
          className="no-print hidden lg:block shrink-0 h-full"
          style={{ width: `${settings.sidebarWidth}px` }}
        >
          {sidebarContent}
        </aside>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileDrawerOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden flex bg-black/45"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <aside className="w-[280px] max-w-[84vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Folder Delete with Note Migration Dialog */}
      <MdDialog
        open={Boolean(deleteDialog.folder)}
        onClose={() => setDeleteDialog({ folder: null, targetFolderId: '' })}
        title={`フォルダ「${deleteDialog.folder?.name ?? ''}」を削除`}
        subtitle="このフォルダ内のノートやサブフォルダの移動先を選んでください"
        maxWidthClass="max-w-md"
        footer={
          <>
            <MdButton
              variant="text"
              onClick={() => setDeleteDialog({ folder: null, targetFolderId: '' })}
            >
              キャンセル
            </MdButton>
            <MdButton
              variant="danger"
              icon={<ArchiveRestore className="w-4 h-4" />}
              onClick={async () => {
                if (!deleteDialog.folder) return;
                await handleDeleteFolder(
                  deleteDialog.folder.id,
                  deleteDialog.targetFolderId || null
                );
                setDeleteDialog({ folder: null, targetFolderId: '' });
              }}
            >
              移動してフォルダを削除
            </MdButton>
          </>
        }
      >
        <div>
          <label
            htmlFor="folder-migration-target"
            className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1.5"
          >
            所属ノートの移動先
          </label>
          <select
            id="folder-migration-target"
            value={deleteDialog.targetFolderId}
            onChange={(e) =>
              setDeleteDialog((prev) => ({ ...prev, targetFolderId: e.target.value }))
            }
            className="w-full rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-sm"
          >
            <option value="">フォルダなし（すべてのノート）</option>
            {folders
              .filter((f) => f.id !== deleteDialog.folder?.id)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
          </select>
        </div>
      </MdDialog>
    </>
  );
};
