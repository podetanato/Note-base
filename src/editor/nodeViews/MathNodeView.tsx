import React, { useMemo } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import katex from 'katex';
import { Copy, Edit3, Trash2 } from 'lucide-react';
import { useApp } from '../../store/AppContext';

export const MathNodeView: React.FC<NodeViewProps> = ({
  node,
  selected,
  getPos,
  deleteNode,
  editor,
}) => {
  const { settings, notify } = useApp();
  const isBlock = node.type.name === 'mathBlock';
  const latex = String(node.attrs.latex || '');

  const html = useMemo(() => {
    if (!settings.mathPreviewEnabled) return '';
    try {
      return katex.renderToString(latex || '\\text{数式を入力}', {
        displayMode: isBlock,
        throwOnError: false,
      });
    } catch {
      return '';
    }
  }, [isBlock, latex, settings.mathPreviewEnabled]);

  const handleOpenEdit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    window.dispatchEvent(
      new CustomEvent('notebase-edit-math', {
        detail: {
          editor,
          pos,
          latex,
          isBlock,
        },
      })
    );
  };

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(latex);
    notify('数式（LaTeX）をコピーしました', 'info');
  };

  if (!isBlock) {
    return (
      <NodeViewWrapper
        as="span"
        className={`inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded-md cursor-pointer transition-colors align-baseline ${
          selected
            ? 'bg-[var(--md-primary-container)] ring-1 ring-[var(--md-primary)]'
            : 'bg-[var(--md-surface-low)] hover:bg-[var(--md-surface-container)]'
        }`}
        onClick={handleOpenEdit}
        title="クリックして数式を編集"
      >
        {settings.mathPreviewEnabled && html ? (
          <span dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <code className="font-mono text-xs">{latex}</code>
        )}
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper
      className={`my-3 rounded-[var(--nb-radius-md)] border transition-colors p-4 bg-[var(--md-surface-low)] ${
        selected
          ? 'border-[var(--md-primary)] ring-1 ring-[var(--md-primary)]'
          : 'border-[var(--md-outline-variant)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2 text-xs text-[var(--md-on-surface-variant)]">
        <span className="font-medium select-none">数式ブロック</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleOpenEdit}
            aria-label="数式を編集"
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-[var(--md-surface-container)] text-[var(--md-on-surface)] cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>編集</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            aria-label="数式をコピー"
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-[var(--md-surface-container)] cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>コピー</span>
          </button>
          <button
            type="button"
            onClick={deleteNode}
            aria-label="数式を削除"
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div
        onClick={handleOpenEdit}
        className="overflow-x-auto py-2 text-center cursor-pointer"
        title="クリックして数式を編集"
      >
        {settings.mathPreviewEnabled && html ? (
          <div dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <pre className="font-mono text-sm text-left">{latex}</pre>
        )}
      </div>
    </NodeViewWrapper>
  );
};
