import React, { useMemo } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { AlertCircle, ExternalLink, FileWarning, GripVertical, Link2, RefreshCw, Trash2 } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { extractPlainText, findBlockById } from '../../utils/noteAnalysis';

export const NoteLinkView: React.FC<NodeViewProps> = ({ node, selected }) => {
  const { notes, openNote } = useApp();
  const noteId = String(node.attrs.noteId || '');
  const fallbackLabel = String(node.attrs.label || 'ノートリンク');

  const target = useMemo(() => notes.find((n) => n.id === noteId), [notes, noteId]);
  const isBroken = !target || target.deletedAt !== null;

  return (
    <NodeViewWrapper as="span" className="inline-block align-baseline mx-0.5">
      <button
        type="button"
        onClick={() => {
          if (target && target.deletedAt === null) {
            openNote(target.id);
          }
        }}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--nb-radius-sm)] text-[0.92em] font-medium transition-colors cursor-pointer ${
          isBroken
            ? 'bg-[var(--md-error-container)]/60 text-[var(--md-error)] border border-[var(--md-error)]/30'
            : selected
            ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
            : 'bg-[var(--md-primary-container)]/70 text-[var(--md-on-primary-container)] hover:bg-[var(--md-primary-container)]'
        }`}
        title={
          isBroken
            ? 'リンク先のノートは削除されたかゴミ箱にあります'
            : `「${target.title || '無題のノート'}」を開く`
        }
      >
        {isBroken ? (
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Link2 className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{target ? target.title || '無題のノート' : fallbackLabel}</span>
        {isBroken && <span className="text-[11px] opacity-85">（リンク切れ）</span>}
      </button>
    </NodeViewWrapper>
  );
};

export const SyncBlockView: React.FC<NodeViewProps> = ({ node, deleteNode, selected }) => {
  const { notes, openNote, settings } = useApp();
  const sourceNoteId = String(node.attrs.sourceNoteId || '');
  const blockId = String(node.attrs.blockId || '');

  const sourceNote = useMemo(
    () => notes.find((n) => n.id === sourceNoteId && n.deletedAt === null),
    [notes, sourceNoteId]
  );

  const syncedBlock = useMemo(() => {
    if (!sourceNote) return null;
    return findBlockById(sourceNote.contentJson, blockId);
  }, [sourceNote, blockId]);

  const syncedText = useMemo(() => {
    if (!syncedBlock) return '';
    return extractPlainText(syncedBlock);
  }, [syncedBlock]);

  if (!settings.features.syncBlocks) {
    return (
      <NodeViewWrapper className="my-3 p-3 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] text-xs text-[var(--md-on-surface-variant)]">
        同期参照ブロックは設定で非表示になっています（データは保持されています）。
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper
      className={`my-3 rounded-[var(--nb-radius-md)] border bg-[var(--md-surface-low)] overflow-hidden ${
        selected
          ? 'border-[var(--md-primary)] ring-1 ring-[var(--md-primary)]'
          : 'border-[var(--md-outline-variant)]'
      }`}
    >
      <div
        contentEditable={false}
        className="flex items-center justify-between gap-2 px-3.5 py-2 bg-[var(--md-surface-container)] border-b border-[var(--md-outline-variant)] text-xs"
      >
        <div className="flex items-center gap-2 min-w-0 text-[var(--md-on-surface-variant)]">
          <span data-drag-handle className="cursor-grab">
            <GripVertical className="w-3.5 h-3.5" />
          </span>
          <RefreshCw className="w-3.5 h-3.5 text-[var(--md-primary)] shrink-0" />
          <span className="font-medium text-[var(--md-on-surface)] truncate">
            同期参照: {sourceNote ? sourceNote.title || '無題のノート' : '参照元なし'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {sourceNote && (
            <button
              type="button"
              onClick={() => openNote(sourceNote.id)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-[var(--md-surface-high)] text-[var(--md-primary)] font-medium cursor-pointer"
            >
              <span>元ノートを編集</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={deleteNode}
            aria-label="同期参照を削除"
            className="p-1 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] text-[var(--md-on-surface-variant)] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div contentEditable={false} className="px-4 py-3 text-sm select-text">
        {!sourceNote || !syncedBlock ? (
          <div className="flex items-center gap-2 text-xs text-[var(--md-error)]">
            <FileWarning className="w-4 h-4 shrink-0" />
            <span>
              参照元のノートまたはブロックが見つかりません（削除された可能性があります）。
            </span>
          </div>
        ) : (
          <div className="whitespace-pre-wrap text-[var(--md-on-surface)] leading-relaxed">
            {syncedText || '（空のブロック）'}
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
};
