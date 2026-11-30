import React, { useMemo, useState } from 'react';
import { FilePlus2, Link2, Search } from 'lucide-react';
import { MdButton, MdDialog } from '../../components/md3';
import { useApp } from '../../store/AppContext';
import type { Note } from '../../types/models';

interface NoteLinkModalProps {
  open: boolean;
  currentNoteId: string;
  onClose: () => void;
  onSelectNote: (note: Note) => void;
}

export const NoteLinkModal: React.FC<NoteLinkModalProps> = ({
  open,
  currentNoteId,
  onClose,
  onSelectNote,
}) => {
  const { activeNotes, folders, handleCreateNote } = useApp();
  const [query, setQuery] = useState('');

  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeNotes
      .filter((n) => n.id !== currentNoteId)
      .filter((n) => {
        if (!q) return true;
        return (
          (n.title || '').toLowerCase().includes(q) ||
          (n.contentText || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 30);
  }, [activeNotes, currentNoteId, query]);

  const handleCreateAndLink = async () => {
    const title = query.trim() || '新しいリンク先ノート';
    const created = await handleCreateNote({ title });
    onSelectNote(created);
    setQuery('');
  };

  return (
    <MdDialog
      open={open}
      onClose={onClose}
      title="別のノートへのリンクを追加"
      subtitle="タイトルが変わってもIDで参照するためリンクが切れません"
      maxWidthClass="max-w-lg"
      footer={
        <MdButton variant="text" onClick={onClose}>
          閉じる
        </MdButton>
      }
    >
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--md-on-surface-variant)]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="リンク先のノートを検索..."
            aria-label="リンク先のノートを検索"
            className="w-full pl-9 pr-3 py-2.5 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] text-sm focus:outline-none focus:border-[var(--md-primary)]"
          />
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-[var(--md-outline-variant)] border border-[var(--md-outline-variant)] rounded-[var(--nb-radius-md)]">
          {candidates.length === 0 ? (
            <div className="p-6 text-center text-sm text-[var(--md-on-surface-variant)] space-y-3">
              <p>一致するノートが見つかりません</p>
              {query.trim() && (
                <MdButton
                  variant="tonal"
                  size="sm"
                  icon={<FilePlus2 className="w-4 h-4" />}
                  onClick={handleCreateAndLink}
                >
                  「{query.trim()}」を新規作成してリンク
                </MdButton>
              )}
            </div>
          ) : (
            candidates.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  onSelectNote(n);
                  setQuery('');
                }}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--md-surface-container)] cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--md-on-surface)] truncate flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[var(--md-primary)] shrink-0" />
                    <span>{n.title || '無題のノート'}</span>
                  </div>
                  <div className="text-xs text-[var(--md-on-surface-variant)] truncate mt-0.5">
                    {n.folderId ? `${folderMap.get(n.folderId) ?? ''} · ` : ''}
                    {n.contentText.slice(0, 60) || '本文なし'}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </MdDialog>
  );
};
