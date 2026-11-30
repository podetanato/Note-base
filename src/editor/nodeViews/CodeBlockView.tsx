import React from 'react';
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { Copy, GripVertical, Trash2 } from 'lucide-react';
import { useApp } from '../../store/AppContext';

const LANGUAGES = [
  { value: 'plaintext', label: 'プレーンテキスト' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
  { value: 'c', label: 'C' },
  { value: 'cpp', label: 'C++' },
  { value: 'json', label: 'JSON' },
  { value: 'sql', label: 'SQL' },
  { value: 'bash', label: 'Bash / Shell' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'yaml', label: 'YAML' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
];

export const CodeBlockView: React.FC<NodeViewProps> = ({
  node,
  updateAttributes,
  deleteNode,
  selected,
}) => {
  const { notify, settings } = useApp();
  const language = String(node.attrs.language || 'javascript');

  const handleCopy = () => {
    navigator.clipboard?.writeText(node.textContent || '');
    notify('コードをコピーしました', 'info');
  };

  return (
    <NodeViewWrapper
      className={`my-3 rounded-[var(--nb-radius-md)] border overflow-hidden bg-[var(--md-surface-low)] ${
        selected
          ? 'border-[var(--md-primary)] ring-1 ring-[var(--md-primary)]'
          : 'border-[var(--md-outline-variant)]'
      }`}
    >
      <div
        contentEditable={false}
        className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] text-xs"
      >
        <div className="flex items-center gap-2">
          <span
            data-drag-handle
            className="cursor-grab text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
            title="ドラッグして移動"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </span>
          <label className="sr-only" htmlFor={`lang-${node.attrs.blockId ?? 'code'}`}>
            プログラミング言語
          </label>
          <select
            id={`lang-${node.attrs.blockId ?? 'code'}`}
            value={language}
            onChange={(e) => updateAttributes({ language: e.target.value })}
            aria-label="プログラミング言語"
            className="bg-[var(--md-surface)] text-[var(--md-on-surface)] border border-[var(--md-outline-variant)] rounded-[var(--nb-radius-sm)] px-2 py-1 text-xs cursor-pointer"
          >
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-[var(--md-surface-high)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] cursor-pointer"
            aria-label="コードをコピー"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>コピー</span>
          </button>
          <button
            type="button"
            onClick={deleteNode}
            className="inline-flex items-center p-1 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] text-[var(--md-on-surface-variant)] cursor-pointer"
            aria-label="コードブロックを削除"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <pre
        className={`p-4 m-0 overflow-x-auto font-mono text-sm leading-relaxed ${
          settings.codeSyntaxHighlight ? '' : 'syntax-disabled'
        }`}
      >
        <code>
          <NodeViewContent />
        </code>
      </pre>
    </NodeViewWrapper>
  );
};
