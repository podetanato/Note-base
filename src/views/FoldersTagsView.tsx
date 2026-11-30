import React, { useMemo, useState } from 'react';
import { Folder as FolderIcon, FolderPlus, Plus, Tag as TagIcon, Trash2 } from 'lucide-react';
import { MdButton, MdDialog } from '../components/md3';
import { useApp } from '../store/AppContext';
import { TAG_COLORS } from '../utils/formatters';

export const FoldersTagsView: React.FC = () => {
  const {
    folders,
    tags,
    activeNotes,
    navigateTo,
    handleCreateFolder,
    handleRenameFolder,
    handleMoveFolder,
    handleDeleteFolder,
    handleCreateTag,
    handleUpdateTag,
    handleDeleteTag,
  } = useApp();

  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderParent, setNewFolderParent] = useState('');
  const [deleteFolderState, setDeleteFolderState] = useState<{
    id: string;
    name: string;
    targetId: string;
  } | null>(null);

  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState(TAG_COLORS[0]);

  const folderCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of activeNotes) {
      if (n.folderId) m.set(n.folderId, (m.get(n.folderId) ?? 0) + 1);
    }
    return m;
  }, [activeNotes]);

  const tagCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of activeNotes) {
      for (const tid of n.tags) m.set(tid, (m.get(tid) ?? 0) + 1);
    }
    return m;
  }, [activeNotes]);

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="text-xl font-bold">フォルダとタグの管理</h1>
          <p className="text-xs text-[var(--md-on-surface-variant)] mt-1">
            フォルダの階層変更・名前変更、タグの色設定やノート数を確認できます
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Folders Management */}
          <section className="p-5 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <FolderIcon className="w-4 h-4 text-[var(--md-primary)]" />
              <span>フォルダ一覧</span>
            </h2>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newFolderName.trim()) return;
                await handleCreateFolder(newFolderName.trim(), newFolderParent || null);
                setNewFolderName('');
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="新しいフォルダ名"
                aria-label="新しいフォルダ名"
                className="flex-1 min-w-[140px] rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-sm"
              />
              <select
                value={newFolderParent}
                onChange={(e) => setNewFolderParent(e.target.value)}
                aria-label="親フォルダ"
                className="rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-2 text-xs"
              >
                <option value="">最上位（親なし）</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    親: {f.name}
                  </option>
                ))}
              </select>
              <MdButton
                type="submit"
                variant="filled"
                size="sm"
                icon={<FolderPlus className="w-4 h-4" />}
              >
                作成
              </MdButton>
            </form>

            {folders.length === 0 ? (
              <p className="text-xs text-[var(--md-on-surface-variant)] py-4 text-center">
                フォルダはまだありません。
              </p>
            ) : (
              <div className="divide-y divide-[var(--md-outline-variant)] border border-[var(--md-outline-variant)] rounded-[var(--nb-radius-md)]">
                {folders.map((f) => (
                  <div key={f.id} className="p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        defaultValue={f.name}
                        aria-label={`フォルダ名 ${f.name}`}
                        onBlur={(e) => {
                          if (e.target.value !== f.name) {
                            handleRenameFolder(f.id, e.target.value);
                          }
                        }}
                        className="font-medium text-sm bg-transparent border-b border-transparent focus:border-[var(--md-primary)] focus:outline-none flex-1 min-w-0"
                      />
                      <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums shrink-0">
                        {folderCounts.get(f.id) ?? 0}件
                      </span>
                      <button
                        type="button"
                        onClick={() => navigateTo('folder', { folderId: f.id })}
                        className="text-xs text-[var(--md-primary)] hover:underline cursor-pointer shrink-0"
                      >
                        開く
                      </button>
                      <button
                        type="button"
                        aria-label={`${f.name}を削除`}
                        onClick={() =>
                          setDeleteFolderState({ id: f.id, name: f.name, targetId: '' })
                        }
                        className="p-1.5 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)]">
                      <span>親フォルダ:</span>
                      <select
                        value={f.parentId ?? ''}
                        aria-label={`${f.name}の親フォルダ`}
                        onChange={(e) => handleMoveFolder(f.id, e.target.value || null)}
                        className="rounded border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2 py-0.5 text-xs"
                      >
                        <option value="">なし（最上位）</option>
                        {folders
                          .filter((other) => other.id !== f.id)
                          .map((other) => (
                            <option key={other.id} value={other.id}>
                              {other.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Tags Management */}
          <section className="p-5 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <TagIcon className="w-4 h-4 text-[var(--md-tertiary)]" />
              <span>タグ一覧</span>
            </h2>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newTagName.trim()) return;
                await handleCreateTag(newTagName.trim(), newTagColor);
                setNewTagName('');
              }}
              className="space-y-2.5"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder="新しいタグ名"
                  aria-label="新しいタグ名"
                  className="flex-1 rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-sm"
                />
                <MdButton
                  type="submit"
                  variant="filled"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                >
                  追加
                </MdButton>
              </div>
              <div className="flex items-center gap-1.5">
                {TAG_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`タグ色 ${color}`}
                    onClick={() => setNewTagColor(color)}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      newTagColor === color ? 'ring-2 ring-offset-2 ring-[var(--md-primary)] scale-110' : ''
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </form>

            {tags.length === 0 ? (
              <p className="text-xs text-[var(--md-on-surface-variant)] py-4 text-center">
                タグはまだありません。
              </p>
            ) : (
              <div className="divide-y divide-[var(--md-outline-variant)] border border-[var(--md-outline-variant)] rounded-[var(--nb-radius-md)]">
                {tags.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-2 p-3">
                    <input
                      type="color"
                      value={t.color}
                      aria-label={`${t.name}の色`}
                      onChange={(e) => handleUpdateTag(t.id, t.name, e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent shrink-0"
                    />
                    <input
                      type="text"
                      defaultValue={t.name}
                      aria-label={`タグ名 ${t.name}`}
                      onBlur={(e) => {
                        if (e.target.value !== t.name) {
                          handleUpdateTag(t.id, e.target.value, t.color);
                        }
                      }}
                      className="flex-1 min-w-0 text-sm font-medium bg-transparent border-b border-transparent focus:border-[var(--md-primary)] focus:outline-none"
                    />
                    <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums shrink-0">
                      {tagCounts.get(t.id) ?? 0}件
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateTo('tag', { tagId: t.id })}
                      className="text-xs text-[var(--md-primary)] hover:underline cursor-pointer shrink-0"
                    >
                      絞込
                    </button>
                    <button
                      type="button"
                      aria-label={`${t.name}を削除`}
                      onClick={() => handleDeleteTag(t.id)}
                      className="p-1.5 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <MdDialog
        open={Boolean(deleteFolderState)}
        onClose={() => setDeleteFolderState(null)}
        title={`フォルダ「${deleteFolderState?.name ?? ''}」を削除`}
        maxWidthClass="max-w-md"
        footer={
          <>
            <MdButton variant="text" onClick={() => setDeleteFolderState(null)}>
              キャンセル
            </MdButton>
            <MdButton
              variant="danger"
              onClick={async () => {
                if (!deleteFolderState) return;
                await handleDeleteFolder(
                  deleteFolderState.id,
                  deleteFolderState.targetId || null
                );
                setDeleteFolderState(null);
              }}
            >
              削除する
            </MdButton>
          </>
        }
      >
        <label className="block text-xs text-[var(--md-on-surface-variant)] mb-1.5">
          中にあるノートの移動先を選択してください
        </label>
        <select
          value={deleteFolderState?.targetId ?? ''}
          onChange={(e) =>
            setDeleteFolderState((prev) =>
              prev ? { ...prev, targetId: e.target.value } : null
            )
          }
          className="w-full rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-sm"
        >
          <option value="">フォルダなし</option>
          {folders
            .filter((f) => f.id !== deleteFolderState?.id)
            .map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
        </select>
      </MdDialog>
    </div>
  );
};
