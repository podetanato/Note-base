import React, { useMemo, useState } from 'react';
import { BookmarkPlus, Layers, RefreshCw, Trash2 } from 'lucide-react';
import { MdButton, MdDialog, MdSegmentedButton } from '../../components/md3';
import { useApp } from '../../store/AppContext';
import type { TiptapNode } from '../../types/models';
import { extractPlainText, wouldCreateSyncCycle } from '../../utils/noteAnalysis';

interface SyncAndReusableModalProps {
  open: boolean;
  currentNoteId: string;
  initialMode?: 'reusable' | 'sync';
  onClose: () => void;
  onInsertReusable: (block: TiptapNode) => void;
  onInsertSync: (sourceNoteId: string, blockId: string) => void;
}

export const SyncAndReusableModal: React.FC<SyncAndReusableModalProps> = ({
  open,
  currentNoteId,
  initialMode = 'reusable',
  onClose,
  onInsertReusable,
  onInsertSync,
}) => {
  const {
    activeNotes,
    reusableBlocks,
    handleDeleteReusableBlock,
    handleSaveNote,
    notify,
  } = useApp();

  const [tab, setTab] = useState<'reusable' | 'sync'>(initialMode);
  const [selectedNoteId, setSelectedNoteId] = useState<string>('');

  const notesById = useMemo(
    () => new Map(activeNotes.map((n) => [n.id, n])),
    [activeNotes]
  );

  const otherNotes = useMemo(
    () => activeNotes.filter((n) => n.id !== currentNoteId),
    [activeNotes, currentNoteId]
  );

  const selectedSourceNote = useMemo(
    () => otherNotes.find((n) => n.id === selectedNoteId) ?? null,
    [otherNotes, selectedNoteId]
  );

  const sourceBlocks = useMemo(() => {
    if (!selectedSourceNote) return [];
    const list = selectedSourceNote.contentJson.content ?? [];
    return list.map((block, index) => ({
      index,
      block,
      text: extractPlainText(block).slice(0, 100) || `(${block.type})`,
      blockId: typeof block.attrs?.blockId === 'string' ? block.attrs.blockId : null,
    }));
  }, [selectedSourceNote]);

  const handlePickSyncBlock = async (index: number) => {
    if (!selectedSourceNote) return;
    if (wouldCreateSyncCycle(currentNoteId, selectedSourceNote.id, notesById)) {
      notify('循環参照になるため、このノートからの同期参照は挿入できません', 'warning');
      return;
    }

    const existingBlock = selectedSourceNote.contentJson.content?.[index];
    if (!existingBlock) return;

    let blockId =
      typeof existingBlock.attrs?.blockId === 'string' && existingBlock.attrs.blockId
        ? existingBlock.attrs.blockId
        : '';

    if (!blockId) {
      blockId = `blk-${crypto.randomUUID().slice(0, 8)}`;
      const cloned = structuredClone(selectedSourceNote.contentJson);
      if (cloned.content && cloned.content[index]) {
        cloned.content[index] = {
          ...cloned.content[index],
          attrs: { ...(cloned.content[index].attrs ?? {}), blockId },
        };
        await handleSaveNote(selectedSourceNote.id, { contentJson: cloned });
      }
    }

    onInsertSync(selectedSourceNote.id, blockId);
    onClose();
  };

  return (
    <MdDialog
      open={open}
      onClose={onClose}
      title="ブロックの再利用と同期参照"
      subtitle="登録したブロックのコピー挿入、または元ノートと連動する同期参照を挿入します"
      maxWidthClass="max-w-xl"
      footer={
        <MdButton variant="text" onClick={onClose}>
          閉じる
        </MdButton>
      }
    >
      <div className="space-y-4">
        <MdSegmentedButton
          ariaLabel="ブロック挿入モード"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'reusable', label: '再利用ブロック', icon: <Layers className="w-3.5 h-3.5" /> },
            { value: 'sync', label: '同期参照ブロック', icon: <RefreshCw className="w-3.5 h-3.5" /> },
          ]}
        />

        {tab === 'reusable' ? (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {reusableBlocks.length === 0 ? (
              <div className="p-6 text-center rounded-[var(--nb-radius-md)] border border-dashed border-[var(--md-outline-variant)] text-sm text-[var(--md-on-surface-variant)] space-y-2">
                <BookmarkPlus className="w-6 h-6 mx-auto opacity-60" />
                <p>登録された再利用ブロックはまだありません。</p>
                <p className="text-xs">
                  エディタ右パネルの「ブロック再利用」またはブロックメニューから現在のブロックを登録できます。
                </p>
              </div>
            ) : (
              reusableBlocks.map((rb) => (
                <div
                  key={rb.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{rb.name}</div>
                    <div className="text-xs text-[var(--md-on-surface-variant)] truncate">
                      {extractPlainText(rb.contentJson).slice(0, 80) || rb.type}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <MdButton
                      variant="tonal"
                      size="sm"
                      onClick={() => {
                        onInsertReusable(structuredClone(rb.contentJson));
                        onClose();
                      }}
                    >
                      挿入
                    </MdButton>
                    <button
                      type="button"
                      onClick={() => handleDeleteReusableBlock(rb.id)}
                      aria-label={`${rb.name}を削除`}
                      className="p-2 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] text-[var(--md-on-surface-variant)] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label
                htmlFor="sync-source-note-select"
                className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1"
              >
                参照元のノートを選択
              </label>
              <select
                id="sync-source-note-select"
                value={selectedNoteId}
                onChange={(e) => setSelectedNoteId(e.target.value)}
                className="w-full rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2 text-sm"
              >
                <option value="">ノートを選択してください</option>
                {otherNotes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title || '無題のノート'}
                  </option>
                ))}
              </select>
            </div>

            {selectedSourceNote && (
              <div className="max-h-64 overflow-y-auto space-y-1.5">
                {sourceBlocks.length === 0 ? (
                  <p className="text-xs text-[var(--md-on-surface-variant)]">
                    このノートには参照できるブロックがありません。
                  </p>
                ) : (
                  sourceBlocks.map((item) => (
                    <button
                      key={item.index}
                      type="button"
                      onClick={() => handlePickSyncBlock(item.index)}
                      className="w-full text-left p-2.5 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] hover:bg-[var(--md-surface-container)] cursor-pointer transition-colors"
                    >
                      <div className="text-xs font-medium text-[var(--md-primary)]">
                        ブロック #{item.index + 1} ({item.block.type})
                      </div>
                      <div className="text-sm text-[var(--md-on-surface)] truncate mt-0.5">
                        {item.text}
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </MdDialog>
  );
};
