import React, { useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  ChevronDown,
  Code,
  FileText,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Layers,
  Link2,
  List,
  ListOrdered,
  Minus,
  MoreHorizontal,
  Palette,
  Paperclip,
  Plus,
  Quote,
  Redo2,
  RefreshCw,
  Sigma,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
  AlertCircle,
  ChevronsDownUp,
  ExternalLink,
} from 'lucide-react';
import { MdIconButton } from '../components/md3';
import { useApp } from '../store/AppContext';

const TEXT_COLORS = [
  { name: '標準', value: '' },
  { name: 'インディゴ', value: '#5267B8' },
  { name: 'レッド', value: '#C62828' },
  { name: 'オレンジ', value: '#C75B00' },
  { name: 'グリーン', value: '#1B7A43' },
  { name: 'ブルー', value: '#0277BD' },
  { name: 'パープル', value: '#76568A' },
  { name: 'グレー', value: '#5F667A' },
];

const HIGHLIGHT_COLORS = [
  { name: 'なし', value: '' },
  { name: 'イエロー', value: '#FEF08A' },
  { name: 'ブルー', value: '#DBEAFE' },
  { name: 'グリーン', value: '#DCFCE7' },
  { name: 'ピンク', value: '#FCE7F3' },
  { name: 'ラベンダー', value: '#EDE9FE' },
];

interface EditorToolbarProps {
  editor: Editor | null;
  onOpenNoteLink: () => void;
  onOpenWebLink: () => void;
  onOpenMath: (isBlock: boolean) => void;
  onOpenReusableOrSync: (mode: 'reusable' | 'sync') => void;
  onInsertImages: (files: FileList) => void;
  onInsertAttachment: (files: FileList) => void;
  onOpenTableMobile: () => void;
  onOpenSearchInNote: () => void;
}

export const EditorToolbar: React.FC<EditorToolbarProps> = ({
  editor,
  onOpenNoteLink,
  onOpenWebLink,
  onOpenMath,
  onOpenReusableOrSync,
  onInsertImages,
  onInsertAttachment,
  onOpenTableMobile,
  onOpenSearchInNote,
}) => {
  const { settings, notify } = useApp();
  const [openMenu, setOpenMenu] = useState<'insert' | 'color' | 'highlight' | 'more' | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const attachInputRef = useRef<HTMLInputElement>(null);

  if (!editor) return null;

  const currentHeadingValue = editor.isActive('heading', { level: 1 })
    ? 'h1'
    : editor.isActive('heading', { level: 2 })
    ? 'h2'
    : editor.isActive('heading', { level: 3 })
    ? 'h3'
    : editor.isActive('blockquote')
    ? 'quote'
    : editor.isActive('codeBlock')
    ? 'code'
    : 'p';

  const handleParagraphStyleChange = (val: string) => {
    const chain = editor.chain().focus();
    if (val === 'p') chain.setParagraph().run();
    else if (val === 'h1') chain.setHeading({ level: 1 }).run();
    else if (val === 'h2') chain.setHeading({ level: 2 }).run();
    else if (val === 'h3') chain.setHeading({ level: 3 }).run();
    else if (val === 'quote') chain.toggleBlockquote().run();
    else if (val === 'code') chain.toggleCodeBlock().run();
  };

  const inTable = editor.isActive('table');

  return (
    <div
      className="no-print sticky top-0 z-20 bg-[var(--md-surface)] border-b border-[var(--md-outline-variant)] px-2 sm:px-4 py-1.5"
      onMouseLeave={() => setOpenMenu(null)}
    >
      <div className="flex items-center gap-0.5 sm:gap-1 flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible pb-0.5">
        {/* Undo / Redo */}
        <MdIconButton
          label="元に戻す (Ctrl+Z)"
          size="sm"
          disabled={!editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <Undo2 className="w-4 h-4" />
        </MdIconButton>
        <MdIconButton
          label="やり直す (Ctrl+Shift+Z)"
          size="sm"
          disabled={!editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <Redo2 className="w-4 h-4" />
        </MdIconButton>

        <div className="w-px h-5 bg-[var(--md-outline-variant)] mx-1 shrink-0" />

        {/* Paragraph / Heading selector (works before and after typing) */}
        <select
          aria-label="段落スタイル（見出し・本文・引用・コード）"
          title="段落スタイルを変更"
          value={currentHeadingValue}
          onChange={(e) => handleParagraphStyleChange(e.target.value)}
          className="h-8 px-2 rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] text-xs font-medium text-[var(--md-on-surface)] cursor-pointer shrink-0"
        >
          <option value="p">通常段落</option>
          <option value="h1">見出し 1</option>
          <option value="h2">見出し 2</option>
          <option value="h3">見出し 3</option>
          <option value="quote">引用ブロック</option>
          <option value="code">コードブロック</option>
        </select>

        {settings.toolbarItems.fontSize && (
          <select
            aria-label="文字サイズ"
            title="選択文字のサイズを変更"
            value={String(editor.getAttributes('textStyle').fontSize || '')}
            onChange={(e) => {
              const size = e.target.value;
              if (!size) {
                (editor.chain().focus() as any).unsetFontSize?.().run();
              } else {
                (editor.chain().focus() as any).setFontSize?.(size).run();
              }
            }}
            className="h-8 px-1.5 rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] text-xs text-[var(--md-on-surface)] cursor-pointer shrink-0"
          >
            <option value="">標準</option>
            <option value="13px">小 (13px)</option>
            <option value="16px">中 (16px)</option>
            <option value="19px">大 (19px)</option>
            <option value="24px">特大 (24px)</option>
          </select>
        )}

        <div className="w-px h-5 bg-[var(--md-outline-variant)] mx-1 shrink-0" />

        {/* Inline formatting */}
        <MdIconButton
          label="太字 (Ctrl+B)"
          size="sm"
          active={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="w-4 h-4" />
        </MdIconButton>
        <MdIconButton
          label="斜体 (Ctrl+I)"
          size="sm"
          active={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="w-4 h-4" />
        </MdIconButton>
        <MdIconButton
          label="下線 (Ctrl+U)"
          size="sm"
          active={editor.isActive('underline')}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon className="w-4 h-4" />
        </MdIconButton>
        <MdIconButton
          label="取り消し線"
          size="sm"
          active={editor.isActive('strike')}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="w-4 h-4" />
        </MdIconButton>

        {settings.toolbarItems.colorAndHighlight && (
          <>
            <div className="relative shrink-0">
              <MdIconButton
                label="文字色"
                size="sm"
                active={openMenu === 'color'}
                onClick={() => setOpenMenu((m) => (m === 'color' ? null : 'color'))}
              >
                <Palette className="w-4 h-4" />
              </MdIconButton>
            </div>
            <div className="relative shrink-0">
              <MdIconButton
                label="ハイライト"
                size="sm"
                active={openMenu === 'highlight' || editor.isActive('highlight')}
                onClick={() => setOpenMenu((m) => (m === 'highlight' ? null : 'highlight'))}
              >
                <Highlighter className="w-4 h-4" />
              </MdIconButton>
            </div>
          </>
        )}

        <div className="w-px h-5 bg-[var(--md-outline-variant)] mx-1 shrink-0" />

        {/* Lists */}
        <MdIconButton
          label="箇条書きリスト"
          size="sm"
          active={editor.isActive('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List className="w-4 h-4" />
        </MdIconButton>
        <MdIconButton
          label="番号付きリスト"
          size="sm"
          active={editor.isActive('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="w-4 h-4" />
        </MdIconButton>
        {settings.toolbarItems.taskList && (
          <MdIconButton
            label="タスクリスト"
            size="sm"
            active={editor.isActive('taskList')}
            onClick={() => editor.chain().focus().toggleTaskList().run()}
          >
            <CheckSquare className="w-4 h-4" />
          </MdIconButton>
        )}

        <div className="w-px h-5 bg-[var(--md-outline-variant)] mx-1 shrink-0" />

        {/* Links */}
        <MdIconButton
          label="Webリンクを挿入 (Ctrl+K)"
          size="sm"
          active={editor.isActive('link')}
          onClick={onOpenWebLink}
        >
          <ExternalLink className="w-4 h-4" />
        </MdIconButton>
        {settings.features.noteLinks && (
          <MdIconButton
            label="別のノートへのリンクを追加"
            size="sm"
            onClick={onOpenNoteLink}
          >
            <Link2 className="w-4 h-4" />
          </MdIconButton>
        )}

        <div className="w-px h-5 bg-[var(--md-outline-variant)] mx-1 shrink-0" />

        {/* Insert Menu Trigger */}
        <button
          type="button"
          onClick={() => setOpenMenu((m) => (m === 'insert' ? null : 'insert'))}
          aria-expanded={openMenu === 'insert'}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[var(--nb-radius-sm)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs font-medium cursor-pointer shrink-0 hover:brightness-95"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>挿入</span>
          <ChevronDown className="w-3 h-3" />
        </button>

        {/* Quick Table Controls when inside a table */}
        {inTable && (
          <div className="flex items-center gap-1 ml-1 pl-2 border-l border-[var(--md-outline-variant)] shrink-0">
            <button
              type="button"
              onClick={() => editor.chain().focus().addRowAfter().run()}
              className="px-2 py-1 text-xs rounded bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-high)] cursor-pointer whitespace-nowrap"
            >
              +行
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().addColumnAfter().run()}
              className="px-2 py-1 text-xs rounded bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-high)] cursor-pointer whitespace-nowrap"
            >
              +列
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().deleteRow().run()}
              className="px-2 py-1 text-xs rounded bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-high)] cursor-pointer whitespace-nowrap"
            >
              行削除
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().deleteColumn().run()}
              className="px-2 py-1 text-xs rounded bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-high)] cursor-pointer whitespace-nowrap"
            >
              列削除
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleHeaderRow().run()}
              className="px-2 py-1 text-xs rounded bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-high)] cursor-pointer whitespace-nowrap"
            >
              見出し行
            </button>
            <button
              type="button"
              onClick={onOpenTableMobile}
              className="px-2 py-1 text-xs rounded bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] cursor-pointer whitespace-nowrap"
            >
              詳細編集
            </button>
            <button
              type="button"
              onClick={() => {
                const { state } = editor;
                const { $from } = state.selection;
                for (let d = $from.depth; d > 0; d--) {
                  if ($from.node(d).type.name === 'table') {
                    navigator.clipboard?.writeText($from.node(d).textContent);
                    notify('表の内容をコピーしました', 'info');
                    break;
                  }
                }
              }}
              className="px-2 py-1 text-xs rounded bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-high)] cursor-pointer whitespace-nowrap"
            >
              表コピー
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().deleteTable().run()}
              className="px-2 py-1 text-xs rounded text-[var(--md-error)] hover:bg-[var(--md-error-container)] cursor-pointer whitespace-nowrap"
            >
              表削除
            </button>
          </div>
        )}

        {/* Other / Less frequent */}
        <MdIconButton
          label="その他の書式・操作"
          size="sm"
          active={openMenu === 'more'}
          onClick={() => setOpenMenu((m) => (m === 'more' ? null : 'more'))}
        >
          <MoreHorizontal className="w-4 h-4" />
        </MdIconButton>
      </div>

      {/* Dropdown Panels */}
      {openMenu === 'color' && (
        <div className="mt-1.5 p-2 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] shadow-lg inline-flex flex-wrap gap-1.5">
          {TEXT_COLORS.map((c) => (
            <button
              key={c.name}
              type="button"
              onClick={() => {
                if (!c.value) editor.chain().focus().unsetColor().run();
                else editor.chain().focus().setColor(c.value).run();
                setOpenMenu(null);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] text-xs hover:bg-[var(--md-surface-container)] cursor-pointer"
            >
              <span
                className="w-3 h-3 rounded-full border border-black/15"
                style={{ backgroundColor: c.value || 'var(--md-on-surface)' }}
              />
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      )}

      {openMenu === 'highlight' && (
        <div className="mt-1.5 p-2 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] shadow-lg inline-flex flex-wrap gap-1.5">
          {HIGHLIGHT_COLORS.map((c) => (
            <button
              key={c.name}
              type="button"
              onClick={() => {
                if (!c.value) editor.chain().focus().unsetHighlight().run();
                else editor.chain().focus().setHighlight({ color: c.value }).run();
                setOpenMenu(null);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] text-xs hover:bg-[var(--md-surface-container)] cursor-pointer"
            >
              <span
                className="w-3 h-3 rounded-full border border-black/15"
                style={{ backgroundColor: c.value || 'transparent' }}
              />
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      )}

      {openMenu === 'insert' && (
        <div className="mt-1.5 p-2.5 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] shadow-xl grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-w-2xl">
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              imageInputRef.current?.click();
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium text-left cursor-pointer"
          >
            <ImagePlus className="w-4 h-4 text-[var(--md-primary)]" />
            <span>画像を挿入</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              attachInputRef.current?.click();
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium text-left cursor-pointer"
          >
            <Paperclip className="w-4 h-4 text-[var(--md-primary)]" />
            <span>ファイルを添付</span>
          </button>
          {settings.toolbarItems.tableAndCallout && (
            <button
              type="button"
              onClick={() => {
                editor
                  .chain()
                  .focus()
                  .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                  .run();
                setOpenMenu(null);
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium text-left cursor-pointer"
            >
              <TableIcon className="w-4 h-4 text-[var(--md-primary)]" />
              <span>表を挿入</span>
            </button>
          )}
          {settings.toolbarItems.codeAndMath && (
            <>
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenMath(false);
                }}
                className="flex items-center gap-2 px-3 py-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium text-left cursor-pointer"
              >
                <Sigma className="w-4 h-4 text-[var(--md-primary)]" />
                <span>文章中の数式</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenMath(true);
                }}
                className="flex items-center gap-2 px-3 py-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium text-left cursor-pointer"
              >
                <Sigma className="w-4 h-4 text-[var(--md-tertiary)]" />
                <span>数式ブロック</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().toggleCodeBlock().run();
                  setOpenMenu(null);
                }}
                className="flex items-center gap-2 px-3 py-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium text-left cursor-pointer"
              >
                <Code className="w-4 h-4 text-[var(--md-primary)]" />
                <span>コードブロック</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              editor
                .chain()
                .focus()
                .insertContent({
                  type: 'calloutBlock',
                  attrs: { kind: 'info' },
                  content: [{ type: 'paragraph' }],
                })
                .run();
              setOpenMenu(null);
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium text-left cursor-pointer"
          >
            <AlertCircle className="w-4 h-4 text-[var(--md-primary)]" />
            <span>情報メッセージ</span>
          </button>
          {settings.features.collapsible && (
            <button
              type="button"
              onClick={() => {
                editor
                  .chain()
                  .focus()
                  .insertContent({
                    type: 'collapsibleBlock',
                    attrs: { title: 'クリックして詳細を表示', open: true },
                    content: [{ type: 'paragraph' }],
                  })
                  .run();
                setOpenMenu(null);
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium text-left cursor-pointer"
            >
              <ChevronsDownUp className="w-4 h-4 text-[var(--md-primary)]" />
              <span>折りたたみ</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              editor.chain().focus().setHorizontalRule().run();
              setOpenMenu(null);
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium text-left cursor-pointer"
          >
            <Minus className="w-4 h-4 text-[var(--md-on-surface-variant)]" />
            <span>区切り線</span>
          </button>
          {settings.features.noteLinks && (
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onOpenNoteLink();
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium text-left cursor-pointer"
            >
              <Link2 className="w-4 h-4 text-[var(--md-primary)]" />
              <span>別のノートへリンク</span>
            </button>
          )}
          {settings.features.reusableBlocks && (
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onOpenReusableOrSync('reusable');
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium text-left cursor-pointer"
            >
              <Layers className="w-4 h-4 text-[var(--md-primary)]" />
              <span>再利用ブロック</span>
            </button>
          )}
          {settings.features.syncBlocks && (
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onOpenReusableOrSync('sync');
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium text-left cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-[var(--md-primary)]" />
              <span>同期参照ブロック</span>
            </button>
          )}
        </div>
      )}

      {openMenu === 'more' && (
        <div className="mt-1.5 p-2 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] shadow-xl flex flex-wrap items-center gap-1 max-w-xl">
          <MdIconButton
            label="インラインコード"
            size="sm"
            active={editor.isActive('code')}
            onClick={() => editor.chain().focus().toggleCode().run()}
          >
            <Code className="w-4 h-4" />
          </MdIconButton>
          <MdIconButton
            label="引用ブロック"
            size="sm"
            active={editor.isActive('blockquote')}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            <Quote className="w-4 h-4" />
          </MdIconButton>
          {settings.toolbarItems.alignAndIndent && (
            <>
              <MdIconButton
                label="左揃え"
                size="sm"
                active={editor.isActive({ textAlign: 'left' })}
                onClick={() => editor.chain().focus().setTextAlign('left').run()}
              >
                <AlignLeft className="w-4 h-4" />
              </MdIconButton>
              <MdIconButton
                label="中央揃え"
                size="sm"
                active={editor.isActive({ textAlign: 'center' })}
                onClick={() => editor.chain().focus().setTextAlign('center').run()}
              >
                <AlignCenter className="w-4 h-4" />
              </MdIconButton>
              <MdIconButton
                label="右揃え"
                size="sm"
                active={editor.isActive({ textAlign: 'right' })}
                onClick={() => editor.chain().focus().setTextAlign('right').run()}
              >
                <AlignRight className="w-4 h-4" />
              </MdIconButton>
              <MdIconButton
                label="インデントを増やす"
                size="sm"
                onClick={() => (editor.chain().focus() as any).increaseIndent?.().run()}
              >
                <IndentIncrease className="w-4 h-4" />
              </MdIconButton>
              <MdIconButton
                label="インデントを減らす"
                size="sm"
                onClick={() => (editor.chain().focus() as any).decreaseIndent?.().run()}
              >
                <IndentDecrease className="w-4 h-4" />
              </MdIconButton>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onOpenSearchInNote();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-xs font-medium cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>ノート内検索 (Ctrl+F)</span>
          </button>
        </div>
      )}

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => {
          if (e.target.files?.length) onInsertImages(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={attachInputRef}
        type="file"
        multiple
        onChange={(e) => {
          if (e.target.files?.length) onInsertAttachment(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
    </div>
  );
};
