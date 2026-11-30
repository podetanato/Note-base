import React from 'react';
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import {
  AlertTriangle,
  Bookmark,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Info,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../store/AppContext';

export const CalloutView: React.FC<NodeViewProps> = ({
  node,
  updateAttributes,
  deleteNode,
  selected,
}) => {
  const kind = (node.attrs.kind as 'info' | 'warning' | 'important') || 'info';

  const config =
    kind === 'warning'
      ? {
          label: '注意',
          icon: <AlertTriangle className="w-4 h-4 text-[var(--md-warning)]" />,
          bg: 'bg-[var(--md-warning-container)]/35',
          border: 'border-[var(--md-warning)]/30',
        }
      : kind === 'important'
      ? {
          label: '重要',
          icon: <Bookmark className="w-4 h-4 text-[var(--md-tertiary)]" />,
          bg: 'bg-[var(--md-tertiary-container)]/40',
          border: 'border-[var(--md-tertiary)]/30',
        }
      : {
          label: '情報',
          icon: <Info className="w-4 h-4 text-[var(--md-primary)]" />,
          bg: 'bg-[var(--md-primary-container)]/35',
          border: 'border-[var(--md-primary)]/30',
        };

  return (
    <NodeViewWrapper
      className={`my-3 rounded-[var(--nb-radius-md)] border p-3.5 transition-colors ${config.bg} ${
        selected ? 'border-[var(--md-primary)] ring-1 ring-[var(--md-primary)]' : config.border
      }`}
    >
      <div
        contentEditable={false}
        className="flex items-center justify-between gap-2 mb-2 text-xs"
      >
        <div className="flex items-center gap-2">
          <span
            data-drag-handle
            className="cursor-grab text-[var(--md-on-surface-variant)]"
            title="ドラッグして移動"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </span>
          {config.icon}
          <select
            value={kind}
            onChange={(e) => updateAttributes({ kind: e.target.value })}
            aria-label="メッセージの種類"
            className="bg-transparent font-semibold text-[var(--md-on-surface)] cursor-pointer focus:outline-none"
          >
            <option value="info">情報メッセージ</option>
            <option value="warning">注意メッセージ</option>
            <option value="important">重要メッセージ</option>
          </select>
        </div>
        <button
          type="button"
          onClick={deleteNode}
          aria-label="メッセージブロックを削除"
          className="p-1 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] text-[var(--md-on-surface-variant)] cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="pl-1">
        <NodeViewContent />
      </div>
    </NodeViewWrapper>
  );
};

export const CollapsibleView: React.FC<NodeViewProps> = ({
  node,
  updateAttributes,
  deleteNode,
  selected,
}) => {
  const { settings } = useApp();
  const isOpen = settings.collapsibleEnabled && settings.features.collapsible
    ? node.attrs.open !== false
    : true;
  const title = String(node.attrs.title || '');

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
        className="flex items-center gap-2 px-3 py-2.5 bg-[var(--md-surface-container)]/60 border-b border-[var(--md-outline-variant)]"
      >
        <span
          data-drag-handle
          className="cursor-grab text-[var(--md-on-surface-variant)]"
          title="ドラッグして移動"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </span>
        {settings.collapsibleEnabled && settings.features.collapsible && (
          <button
            type="button"
            onClick={() => updateAttributes({ open: !isOpen })}
            aria-label={isOpen ? 'セクションを折りたたむ' : 'セクションを開く'}
            aria-expanded={isOpen}
            className="p-1 rounded hover:bg-[var(--md-surface-high)] text-[var(--md-on-surface)] cursor-pointer"
          >
            {isOpen ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </button>
        )}
        <input
          type="text"
          value={title}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          placeholder="セクションのタイトルを入力"
          aria-label="折りたたみ見出しタイトル"
          className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-[var(--md-on-surface)] focus:outline-none"
        />
        <button
          type="button"
          onClick={deleteNode}
          aria-label="折りたたみセクションを削除"
          className="p-1 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] text-[var(--md-on-surface-variant)] cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className={`px-4 py-3 ${isOpen ? 'block' : 'hidden'}`}>
        <NodeViewContent />
      </div>
    </NodeViewWrapper>
  );
};
