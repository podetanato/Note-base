import React, { useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { MdButton, MdDialog } from '../components/md3';
import { useApp } from '../store/AppContext';
import { formatDateTime } from '../utils/formatters';

export const TrashView: React.FC = () => {
  const {
    trashedNotes,
    handleRestoreNote,
    handlePermanentDelete,
    handleEmptyTrash,
  } = useApp();

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState<{
    mode: 'selected' | 'all' | 'single';
    ids: string[];
  } | null>(null);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-8 py-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">ゴミ箱</h1>
            <p className="text-xs text-[var(--md-on-surface-variant)] mt-1">
              削除したノートを一時保管しています。復元または完全に削除できます。
            </p>
          </div>
          {trashedNotes.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {selected.size > 0 && (
                <MdButton
                  variant="danger"
                  size="sm"
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() =>
                    setConfirmDelete({ mode: 'selected', ids: Array.from(selected) })
                  }
                >
                  選択した {selected.size}件を完全削除
                </MdButton>
              )}
              <MdButton
                variant="outlined"
                size="sm"
                icon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={() =>
                  setConfirmDelete({
                    mode: 'all',
                    ids: trashedNotes.map((n) => n.id),
                  })
                }
              >
                ゴミ箱を空にする
              </MdButton>
            </div>
          )}
        </div>

        {trashedNotes.length === 0 ? (
          <div className="p-8 text-center rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-sm text-[var(--md-on-surface-variant)]">
            ゴミ箱は空です。
          </div>
        ) : (
          <div className="divide-y divide-[var(--md-outline-variant)] rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] overflow-hidden">
            {trashedNotes.map((note) => (
              <div
                key={note.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={selected.has(note.id)}
                    onChange={() => toggle(note.id)}
                    aria-label={`${note.title || '無題のノート'}を選択`}
                    className="w-4 h-4 accent-[var(--md-primary)] cursor-pointer"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">
                      {note.title || '無題のノート'}
                    </div>
                    <div className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
                      削除日時: {note.deletedAt ? formatDateTime(note.deletedAt) : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <MdButton
                    variant="tonal"
                    size="sm"
                    icon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={() => handleRestoreNote(note.id)}
                  >
                    復元
                  </MdButton>
                  <MdButton
                    variant="danger"
                    size="sm"
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    onClick={() =>
                      setConfirmDelete({ mode: 'single', ids: [note.id] })
                    }
                  >
                    完全削除
                  </MdButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <MdDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="完全に削除しますか？"
        maxWidthClass="max-w-md"
        footer={
          <>
            <MdButton variant="text" onClick={() => setConfirmDelete(null)}>
              キャンセル
            </MdButton>
            <MdButton
              variant="danger"
              onClick={async () => {
                if (!confirmDelete) return;
                if (confirmDelete.mode === 'all') {
                  await handleEmptyTrash();
                } else {
                  await handlePermanentDelete(confirmDelete.ids);
                }
                setSelected(new Set());
                setConfirmDelete(null);
              }}
            >
              完全に削除する
            </MdButton>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-[var(--md-on-surface-variant)]">
          {confirmDelete?.mode === 'all'
            ? 'ゴミ箱内のすべてのノートと編集履歴を完全に削除します。この操作は元に戻せません。'
            : `${confirmDelete?.ids.length ?? 0}件のノートを完全に削除します。他のノートから参照されていない画像・添付ファイルのみ整理されます。`}
        </p>
      </MdDialog>
    </div>
  );
};
