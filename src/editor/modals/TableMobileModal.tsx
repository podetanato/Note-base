import React, { useEffect, useState } from 'react';
import { Columns, Plus, Rows, Trash2 } from 'lucide-react';
import { MdButton, MdDialog } from '../../components/md3';
import type { Editor } from '@tiptap/react';

interface TableMobileModalProps {
  open: boolean;
  editor: Editor | null;
  onClose: () => void;
}

export const TableMobileModal: React.FC<TableMobileModalProps> = ({
  open,
  editor,
  onClose,
}) => {
  const [rows, setRows] = useState<string[][]>([]);

  useEffect(() => {
    if (!open || !editor) return;
    const { state } = editor;
    const { $from } = state.selection;
    let tableNode: any = null;
    for (let d = $from.depth; d > 0; d--) {
      if ($from.node(d).type.name === 'table') {
        tableNode = $from.node(d);
        break;
      }
    }
    if (!tableNode) {
      setRows([]);
      return;
    }
    const matrix: string[][] = [];
    tableNode.forEach((row: any) => {
      const cells: string[] = [];
      row.forEach((cell: any) => {
        cells.push(cell.textContent || '');
      });
      matrix.push(cells);
    });
    setRows(matrix);
  }, [open, editor]);

  const applyChanges = () => {
    if (!editor || rows.length === 0) {
      onClose();
      return;
    }
    const { state } = editor;
    const { $from } = state.selection;
    let tableDepth = -1;
    for (let d = $from.depth; d > 0; d--) {
      if ($from.node(d).type.name === 'table') {
        tableDepth = d;
        break;
      }
    }
    if (tableDepth === -1) {
      onClose();
      return;
    }

    const from = $from.before(tableDepth);
    const to = $from.after(tableDepth);
    const newTableJson = {
      type: 'table',
      content: rows.map((r, rIdx) => ({
        type: 'tableRow',
        content: r.map((text) => ({
          type: rIdx === 0 ? 'tableHeader' : 'tableCell',
          content: text.split('\n').map((line) => ({
            type: 'paragraph',
            content: line ? [{ type: 'text', text: line }] : [],
          })),
        })),
      })),
    };
    editor.chain().focus().insertContentAt({ from, to }, newTableJson).run();
    onClose();
  };

  return (
    <MdDialog
      open={open}
      onClose={onClose}
      title="表の編集（専用ビュー）"
      subtitle="セル内の改行や行・列の追加をわかりやすく編集できます"
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <MdButton variant="text" onClick={onClose}>
            キャンセル
          </MdButton>
          <MdButton variant="filled" onClick={applyChanges}>
            表に反映する
          </MdButton>
        </>
      }
    >
      {rows.length === 0 ? (
        <p className="text-sm text-[var(--md-on-surface-variant)]">
          表のセル内にカーソルを置いてから開いてください。
        </p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <MdButton
              variant="tonal"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() =>
                setRows((prev) => [...prev, new Array(prev[0]?.length || 2).fill('')])
              }
            >
              行を追加
            </MdButton>
            <MdButton
              variant="tonal"
              size="sm"
              icon={<Columns className="w-3.5 h-3.5" />}
              onClick={() => setRows((prev) => prev.map((r) => [...r, '']))}
            >
              列を追加
            </MdButton>
            {rows.length > 1 && (
              <MdButton
                variant="outlined"
                size="sm"
                icon={<Rows className="w-3.5 h-3.5" />}
                onClick={() => setRows((prev) => prev.slice(0, -1))}
              >
                最終行を削除
              </MdButton>
            )}
            {(rows[0]?.length ?? 0) > 1 && (
              <MdButton
                variant="outlined"
                size="sm"
                icon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={() => setRows((prev) => prev.map((r) => r.slice(0, -1)))}
              >
                最終列を削除
              </MdButton>
            )}
          </div>

          <div className="space-y-3 max-h-80 overflow-y-auto">
            {rows.map((row, rIdx) => (
              <div
                key={rIdx}
                className="p-3 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] space-y-2"
              >
                <div className="text-xs font-semibold text-[var(--md-primary)]">
                  {rIdx === 0 ? 'ヘッダー行' : `${rIdx}行目`}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {row.map((val, cIdx) => (
                    <textarea
                      key={cIdx}
                      rows={2}
                      value={val}
                      aria-label={`${rIdx + 1}行 ${cIdx + 1}列`}
                      onChange={(e) => {
                        const next = rows.map((r) => [...r]);
                        next[rIdx][cIdx] = e.target.value;
                        setRows(next);
                      }}
                      className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-2.5 py-1.5 text-sm"
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </MdDialog>
  );
};
