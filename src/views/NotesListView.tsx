import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckSquare,
  Copy,
  Edit3,
  FilePlus2,
  FolderInput,
  LayoutGrid,
  List as ListIcon,
  MoreVertical,
  Paperclip,
  Star,
  Tag as TagIcon,
  Trash2,
} from 'lucide-react';
import {
  MdButton,
  MdDialog,
  MdIconButton,
  MdMenu,
  MdSegmentedButton,
} from '../components/md3';
import { useApp } from '../store/AppContext';
import type { Note, SortDirection, SortField } from '../types/models';
import { formatDateTime } from '../utils/formatters';
import { extractAssetIds } from '../utils/noteAnalysis';
import { getDescendantFolderIds } from '../utils/searchEngine';
import { sortNotes } from '../utils/smartViews';

interface NotesListViewProps {
  mode: 'all' | 'recent' | 'favorites' | 'folder' | 'tag';
}

export const NotesListView: React.FC<NotesListViewProps> = ({ mode }) => {
  const {
    activeNotes,
    folders,
    tags,
    activeFolderId,
    activeTagId,
    settings,
    updateSettings,
    openNote,
    handleCreateNote,
    handleSaveNote,
    handleDuplicateNote,
    handleTrashNote,
    handleBulkMoveFolder,
    handleBulkToggleTag,
    handleBulkTrash,
  } = useApp();

  const [sortField, setSortField] = useState<SortField>(settings.defaultSortField);
  const [sortDir, setSortDir] = useState<SortDirection>(settings.defaultSortDirection);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);

  const [renameTarget, setRenameTarget] = useState<{ note: Note; draft: string } | null>(null);
  const [bulkFolderModal, setBulkFolderModal] = useState(false);
  const [bulkTargetFolder, setBulkTargetFolder] = useState('');
  const [bulkTagModal, setBulkTagModal] = useState(false);
  const [bulkTagId, setBulkTagId] = useState(tags[0]?.id ?? '');

  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);
  const tagMap = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  const headingTitle = useMemo(() => {
    if (mode === 'recent') return '最近使ったノート';
    if (mode === 'favorites') return 'お気に入りノート';
    if (mode === 'folder') {
      return activeFolderId ? folderMap.get(activeFolderId) || 'フォルダ' : 'フォルダ';
    }
    if (mode === 'tag') {
      return activeTagId ? `タグ: ${tagMap.get(activeTagId)?.name || ''}` : 'タグ';
    }
    return 'すべてのノート';
  }, [mode, activeFolderId, activeTagId, folderMap, tagMap]);

  const filteredNotes = useMemo(() => {
    let base = activeNotes;
    if (mode === 'favorites') {
      base = base.filter((n) => n.favorite);
    } else if (mode === 'folder' && activeFolderId) {
      const allowed = getDescendantFolderIds(activeFolderId, folders);
      base = base.filter((n) => n.folderId && allowed.has(n.folderId));
    } else if (mode === 'tag' && activeTagId) {
      base = base.filter((n) => n.tags.includes(activeTagId));
    }

    if (mode === 'recent') {
      return [...base].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
    }
    return sortNotes(base, sortField, sortDir);
  }, [activeNotes, mode, activeFolderId, activeTagId, folders, sortField, sortDir]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const swapManualOrder = async (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= filteredNotes.length) return;
    const a = filteredNotes[idx];
    const b = filteredNotes[targetIdx];
    const orderA = a.sortOrder || a.createdAt;
    const orderB = b.sortOrder || b.createdAt;
    await handleSaveNote(a.id, { sortOrder: orderB });
    await handleSaveNote(b.id, { sortOrder: orderA });
  };

  const selectedArray = Array.from(selectedIds);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header Toolbar */}
      <header className="px-4 sm:px-6 py-4 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--md-on-surface)]">{headingTitle}</h1>
          <p className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
            {filteredNotes.length}件のノート
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sort Controls */}
          <div className="inline-flex items-center gap-1">
            <select
              aria-label="並び替え項目"
              value={sortField}
              onChange={(e) => setSortField(e.target.value as SortField)}
              className="h-9 px-2.5 rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] text-xs font-medium cursor-pointer"
            >
              <option value="updatedAt">更新日時順</option>
              <option value="createdAt">作成日時順</option>
              <option value="title">タイトル順</option>
              <option value="sortOrder">手動順</option>
            </select>
            <MdIconButton
              label={sortDir === 'desc' ? '降順（クリックで昇順へ）' : '昇順（クリックで降順へ）'}
              size="sm"
              onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
            >
              <ArrowUpDown className="w-4 h-4" />
            </MdIconButton>
          </div>

          <MdSegmentedButton
            ariaLabel="表示形式"
            value={settings.listLayout}
            onChange={(val) => updateSettings({ listLayout: val })}
            options={[
              { value: 'card', label: 'カード', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
              { value: 'list', label: 'リスト', icon: <ListIcon className="w-3.5 h-3.5" /> },
            ]}
          />

          <MdButton
            variant={selectionMode ? 'tonal' : 'outlined'}
            size="sm"
            icon={<CheckSquare className="w-3.5 h-3.5" />}
            onClick={() => {
              setSelectionMode((v) => !v);
              setSelectedIds(new Set());
            }}
          >
            {selectionMode ? '選択終了' : '複数選択'}
          </MdButton>

          <MdButton
            variant="filled"
            size="sm"
            icon={<FilePlus2 className="w-3.5 h-3.5" />}
            onClick={() => handleCreateNote()}
          >
            新規ノート
          </MdButton>
        </div>
      </header>

      {/* Bulk Action Bar */}
      {selectionMode && (
        <div className="px-4 sm:px-6 py-2.5 bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-semibold tabular-nums">{selectedArray.length}件選択中</span>
            <button
              type="button"
              onClick={() =>
                setSelectedIds(
                  selectedIds.size === filteredNotes.length
                    ? new Set()
                    : new Set(filteredNotes.map((n) => n.id))
                )
              }
              className="underline cursor-pointer"
            >
              {selectedIds.size === filteredNotes.length ? 'すべて解除' : 'すべて選択'}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <MdButton
              variant="outlined"
              size="sm"
              disabled={selectedArray.length === 0}
              icon={<FolderInput className="w-3.5 h-3.5" />}
              onClick={() => setBulkFolderModal(true)}
            >
              一括フォルダ移動
            </MdButton>
            <MdButton
              variant="outlined"
              size="sm"
              disabled={selectedArray.length === 0 || tags.length === 0}
              icon={<TagIcon className="w-3.5 h-3.5" />}
              onClick={() => {
                setBulkTagId(tags[0]?.id ?? '');
                setBulkTagModal(true);
              }}
            >
              一括タグ変更
            </MdButton>
            <MdButton
              variant="danger"
              size="sm"
              disabled={selectedArray.length === 0}
              icon={<Trash2 className="w-3.5 h-3.5" />}
              onClick={async () => {
                await handleBulkTrash(selectedArray);
                setSelectedIds(new Set());
                setSelectionMode(false);
              }}
            >
              ゴミ箱へ移動
            </MdButton>
          </div>
        </div>
      )}

      {/* List / Grid Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {filteredNotes.length === 0 ? (
          <div className="max-w-md mx-auto my-12 p-8 text-center rounded-[var(--nb-radius-xl)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] space-y-3">
            <h2 className="text-base font-bold">表示できるノートがありません</h2>
            <p className="text-xs text-[var(--md-on-surface-variant)] leading-relaxed">
              この一覧にはまだノートがありません。「新規ノート」から作成できます。
            </p>
            <MdButton
              variant="filled"
              icon={<FilePlus2 className="w-4 h-4" />}
              onClick={() => handleCreateNote()}
            >
              新しいノートを作成
            </MdButton>
          </div>
        ) : settings.listLayout === 'card' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredNotes.map((note, idx) => {
              const checked = selectedIds.has(note.id);
              const folderName = note.folderId ? folderMap.get(note.folderId) : null;
              const noteTagNames = note.tags
                .map((id) => tagMap.get(id)?.name)
                .filter(Boolean);
              const hasAttachment = extractAssetIds(note.contentJson).length > 0;

              return (
                <div
                  key={note.id}
                  className={`group rounded-[var(--nb-radius-lg)] border bg-[var(--md-surface)] p-4 flex flex-col justify-between gap-3 transition-colors ${
                    checked
                      ? 'border-[var(--md-primary)] ring-1 ring-[var(--md-primary)]'
                      : 'border-[var(--md-outline-variant)] hover:border-[var(--md-primary)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      {selectionMode && (
                        <input
                          type="checkbox"
                          checked={checked}
                          aria-label={`${note.title || '無題のノート'}を選択`}
                          onChange={() => toggleSelect(note.id)}
                          className="mt-1 w-4 h-4 accent-[var(--md-primary)] cursor-pointer"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          selectionMode ? toggleSelect(note.id) : openNote(note.id)
                        }
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <h3 className="text-base font-bold text-[var(--md-on-surface)] truncate">
                          {note.title || '無題のノート'}
                        </h3>
                        {settings.showListPreview && (
                          <p className="text-xs text-[var(--md-on-surface-variant)] line-clamp-3 mt-1.5 leading-relaxed">
                            {note.contentText || '本文なし'}
                          </p>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <MdIconButton
                        label={note.favorite ? 'お気に入り解除' : 'お気に入り登録'}
                        size="sm"
                        active={note.favorite}
                        onClick={() => handleSaveNote(note.id, { favorite: !note.favorite })}
                      >
                        <Star className={`w-4 h-4 ${note.favorite ? 'fill-current' : ''}`} />
                      </MdIconButton>
                      <MdMenu
                        trigger={
                          <MdIconButton label="ノートの操作" size="sm">
                            <MoreVertical className="w-4 h-4" />
                          </MdIconButton>
                        }
                        items={[
                          {
                            label: '開く',
                            icon: <Edit3 className="w-4 h-4" />,
                            onClick: () => openNote(note.id),
                          },
                          {
                            label: '名前を変更',
                            icon: <Edit3 className="w-4 h-4" />,
                            onClick: () => setRenameTarget({ note, draft: note.title }),
                          },
                          {
                            label: '複製',
                            icon: <Copy className="w-4 h-4" />,
                            onClick: () => handleDuplicateNote(note.id),
                          },
                          {
                            label: 'ゴミ箱へ移動',
                            icon: <Trash2 className="w-4 h-4" />,
                            danger: true,
                            onClick: () => handleTrashNote(note.id),
                          },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--md-outline-variant)] text-[11px] text-[var(--md-on-surface-variant)]">
                    <div className="truncate tabular-nums">
                      {[
                        settings.showListUpdatedAt ? formatDateTime(note.updatedAt) : null,
                        settings.showListFolder && folderName ? folderName : null,
                        settings.showListTags && noteTagNames.length
                          ? noteTagNames.join(' / ')
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {hasAttachment && (
                        <span title="添付ファイル・画像あり">
                          <Paperclip className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {sortField === 'sortOrder' && (
                        <>
                          <button
                            type="button"
                            aria-label="上へ移動"
                            onClick={() => swapManualOrder(idx, -1)}
                            className="p-0.5 rounded hover:bg-[var(--md-surface-container)] cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="下へ移動"
                            onClick={() => swapManualOrder(idx, 1)}
                            className="p-0.5 rounded hover:bg-[var(--md-surface-container)] cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Compact List Layout */
          <div className="rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] divide-y divide-[var(--md-outline-variant)] overflow-hidden">
            {filteredNotes.map((note, idx) => {
              const checked = selectedIds.has(note.id);
              const folderName = note.folderId ? folderMap.get(note.folderId) : null;
              const noteTagNames = note.tags
                .map((id) => tagMap.get(id)?.name)
                .filter(Boolean);
              const hasAttachment = extractAssetIds(note.contentJson).length > 0;

              return (
                <div
                  key={note.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[var(--md-surface-container)]/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {selectionMode && (
                      <input
                        type="checkbox"
                        checked={checked}
                        aria-label={`${note.title || '無題のノート'}を選択`}
                        onChange={() => toggleSelect(note.id)}
                        className="w-4 h-4 accent-[var(--md-primary)] cursor-pointer"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        selectionMode ? toggleSelect(note.id) : openNote(note.id)
                      }
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--md-on-surface)] truncate">
                          {note.title || '無題のノート'}
                        </span>
                        {hasAttachment && (
                          <Paperclip className="w-3.5 h-3.5 text-[var(--md-on-surface-variant)] shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-[var(--md-on-surface-variant)] truncate tabular-nums">
                        {[
                          settings.showListFolder && folderName ? folderName : null,
                          settings.showListTags && noteTagNames.length
                            ? noteTagNames.join(' / ')
                            : null,
                          settings.showListPreview ? note.contentText.slice(0, 60) : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {settings.showListUpdatedAt && (
                      <span className="hidden sm:inline text-xs text-[var(--md-on-surface-variant)] tabular-nums">
                        {formatDateTime(note.updatedAt)}
                      </span>
                    )}
                    {sortField === 'sortOrder' && (
                      <div className="flex items-center">
                        <button
                          type="button"
                          aria-label="上へ移動"
                          onClick={() => swapManualOrder(idx, -1)}
                          className="p-1 rounded hover:bg-[var(--md-surface-container)] cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="下へ移動"
                          onClick={() => swapManualOrder(idx, 1)}
                          className="p-1 rounded hover:bg-[var(--md-surface-container)] cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    <MdIconButton
                      label={note.favorite ? 'お気に入り解除' : 'お気に入り登録'}
                      size="sm"
                      active={note.favorite}
                      onClick={() => handleSaveNote(note.id, { favorite: !note.favorite })}
                    >
                      <Star className={`w-4 h-4 ${note.favorite ? 'fill-current' : ''}`} />
                    </MdIconButton>
                    <MdMenu
                      trigger={
                        <MdIconButton label="操作" size="sm">
                          <MoreVertical className="w-4 h-4" />
                        </MdIconButton>
                      }
                      items={[
                        {
                          label: '名前を変更',
                          icon: <Edit3 className="w-4 h-4" />,
                          onClick: () => setRenameTarget({ note, draft: note.title }),
                        },
                        {
                          label: '複製',
                          icon: <Copy className="w-4 h-4" />,
                          onClick: () => handleDuplicateNote(note.id),
                        },
                        {
                          label: 'ゴミ箱へ移動',
                          icon: <Trash2 className="w-4 h-4" />,
                          danger: true,
                          onClick: () => handleTrashNote(note.id),
                        },
                      ]}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Rename Modal */}
      <MdDialog
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="ノートの名前を変更"
        maxWidthClass="max-w-md"
        footer={
          <>
            <MdButton variant="text" onClick={() => setRenameTarget(null)}>
              キャンセル
            </MdButton>
            <MdButton
              variant="filled"
              onClick={async () => {
                if (!renameTarget) return;
                await handleSaveNote(renameTarget.note.id, { title: renameTarget.draft });
                setRenameTarget(null);
              }}
            >
              保存する
            </MdButton>
          </>
        }
      >
        <input
          type="text"
          autoFocus
          value={renameTarget?.draft ?? ''}
          onChange={(e) =>
            setRenameTarget((prev) => (prev ? { ...prev, draft: e.target.value } : null))
          }
          className="w-full rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-sm"
        />
      </MdDialog>

      {/* Bulk Folder Move Modal */}
      <MdDialog
        open={bulkFolderModal}
        onClose={() => setBulkFolderModal(false)}
        title="一括でフォルダを移動"
        maxWidthClass="max-w-md"
        footer={
          <>
            <MdButton variant="text" onClick={() => setBulkFolderModal(false)}>
              キャンセル
            </MdButton>
            <MdButton
              variant="filled"
              onClick={async () => {
                await handleBulkMoveFolder(selectedArray, bulkTargetFolder || null);
                setBulkFolderModal(false);
              }}
            >
              移動する
            </MdButton>
          </>
        }
      >
        <select
          value={bulkTargetFolder}
          onChange={(e) => setBulkTargetFolder(e.target.value)}
          className="w-full rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-sm"
        >
          <option value="">フォルダなし</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </MdDialog>

      {/* Bulk Tag Modal */}
      <MdDialog
        open={bulkTagModal}
        onClose={() => setBulkTagModal(false)}
        title="一括でタグを変更"
        maxWidthClass="max-w-md"
        footer={
          <div className="flex gap-2">
            <MdButton variant="text" onClick={() => setBulkTagModal(false)}>
              閉じる
            </MdButton>
            <MdButton
              variant="outlined"
              disabled={!bulkTagId}
              onClick={async () => {
                await handleBulkToggleTag(selectedArray, bulkTagId, false);
                setBulkTagModal(false);
              }}
            >
              このタグを外す
            </MdButton>
            <MdButton
              variant="filled"
              disabled={!bulkTagId}
              onClick={async () => {
                await handleBulkToggleTag(selectedArray, bulkTagId, true);
                setBulkTagModal(false);
              }}
            >
              このタグを追加
            </MdButton>
          </div>
        }
      >
        <select
          value={bulkTagId}
          onChange={(e) => setBulkTagId(e.target.value)}
          className="w-full rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-sm"
        >
          {tags.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </MdDialog>
    </div>
  );
};
