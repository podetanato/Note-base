import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyleKit } from '@tiptap/extension-text-style';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { TableKit } from '@tiptap/extension-table';
import Placeholder from '@tiptap/extension-placeholder';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  BookmarkPlus,
  Check,
  Columns2,
  Copy,
  ExternalLink,
  Folder as FolderIcon,
  Highlighter,
  Italic,
  Link2,
  MoreVertical,
  PanelRight,
  Printer,
  Search,
  Star,
  Strikethrough,
  Tag as TagIcon,
  Trash2,
  Underline as UnderlineIcon,
  X,
} from 'lucide-react';
import type { Note, TiptapNode } from '../types/models';
import { useApp } from '../store/AppContext';
import {
  AttachmentBlock,
  CalloutBlock,
  CollapsibleBlock,
  CustomCodeBlock,
  HeadingWithId,
  ImageBlock,
  IndentExtension,
  MathBlock,
  MathInline,
  NoteLinkNode,
  SyncBlockNode,
} from './extensions';
import { EditorToolbar } from './EditorToolbar';
import { MathInputModal } from './modals/MathInputModal';
import { NoteLinkModal } from './modals/NoteLinkModal';
import { SyncAndReusableModal } from './modals/SyncAndReusableModal';
import { LinkUrlModal } from './modals/LinkUrlModal';
import { TableMobileModal } from './modals/TableMobileModal';
import { MdButton, MdDialog, MdIconButton, MdMenu } from '../components/md3';
import { extractPlainText } from '../utils/noteAnalysis';

interface NoteEditorProps {
  note: Note;
  pane?: 'primary' | 'secondary';
  onClosePane?: () => void;
}

export const NoteEditor: React.FC<NoteEditorProps> = ({
  note,
  pane = 'primary',
  onClosePane,
}) => {
  const {
    settings,
    folders,
    tags,
    inspectorOpen,
    setInspectorOpen,
    splitMode,
    activeNotes,
    openNote,
    swapSplitNotes,
    handleSaveNote,
    handleDuplicateNote,
    handleTrashNote,
    handleUploadAsset,
    handleSaveReusableBlock,
    scrollToHeadingId,
    setScrollToHeadingId,
    setHasUnsavedChanges,
    notify,
  } = useApp();

  const [title, setTitle] = useState(note.title);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [tagMenuOpen, setTagMenuOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');

  // Modals state
  const [mathModal, setMathModal] = useState<{
    open: boolean;
    latex: string;
    isBlock: boolean;
    pos?: number;
  }>({ open: false, latex: '', isBlock: false });
  const [noteLinkModalOpen, setNoteLinkModalOpen] = useState(false);
  const [webLinkModal, setWebLinkModal] = useState<{ open: boolean; url: string }>({
    open: false,
    url: '',
  });
  const [reusableModal, setReusableModal] = useState<{
    open: boolean;
    mode: 'reusable' | 'sync';
  }>({ open: false, mode: 'reusable' });
  const [saveBlockDialog, setSaveBlockDialog] = useState<{
    open: boolean;
    name: string;
    blockJson: TiptapNode | null;
  }>({ open: false, name: '', blockJson: null });
  const [tableMobileOpen, setTableMobileOpen] = useState(false);

  // Floating menu state
  const [floatingRect, setFloatingRect] = useState<{ top: number; left: number } | null>(null);

  const isComposingRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const lastHistoryAtRef = useRef<number>(Date.now());
  const latestTitleRef = useRef(title);
  latestTitleRef.current = title;
  const noteIdRef = useRef(note.id);
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const lastSavedJsonStrRef = useRef<string>(JSON.stringify(note.contentJson));
  const pendingSaveRef = useRef<{ noteId: string; title: string; json: TiptapNode } | null>(null);
  const handleSaveNoteRef = useRef(handleSaveNote);
  handleSaveNoteRef.current = handleSaveNote;

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          codeBlock: false,
          heading: false,
          link: {
            openOnClick: false,
            autolink: true,
          },
        }),
        HeadingWithId.configure({ levels: [1, 2, 3] }),
        IndentExtension,
        TextStyleKit,
        Highlight.configure({ multicolor: true }),
        TextAlign.configure({ types: ['heading', 'paragraph'] }),
        TaskList,
        TaskItem.configure({ nested: true }),
        TableKit.configure({
          table: { resizable: true },
        }),
        CustomCodeBlock,
        Placeholder.configure({
          placeholder: 'ここに文章を書くか、上の「挿入」から表・画像・数式を追加できます…',
        }),
        MathInline,
        MathBlock,
        ImageBlock,
        AttachmentBlock,
        CalloutBlock,
        CollapsibleBlock,
        NoteLinkNode,
        SyncBlockNode,
      ],
      content: note.contentJson,
      editorProps: {
        attributes: {
          class: 'notebase-prose focus:outline-none',
          spellcheck: settings.spellcheckEnabled ? 'true' : 'false',
        },
        handleDOMEvents: {
          compositionstart: () => {
            isComposingRef.current = true;
            setFloatingRect(null);
            return false;
          },
          compositionend: () => {
            isComposingRef.current = false;
            return false;
          },
        },
        handleDrop: (view, event) => {
          const files = event.dataTransfer?.files;
          if (!files || files.length === 0) return false;
          event.preventDefault();
          const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
          handleFilesInsert(files, coords?.pos);
          return true;
        },
        handlePaste: (_view, event) => {
          const items = event.clipboardData?.files;
          if (!items || items.length === 0) return false;
          event.preventDefault();
          handleFilesInsert(items);
          return true;
        },
      },
      onUpdate: ({ editor: ed }) => {
        const json = ed.getJSON() as TiptapNode;
        const jsonStr = JSON.stringify(json);
        if (jsonStr === lastSavedJsonStrRef.current) return;
        scheduleAutosave(latestTitleRef.current, json);
      },
      onSelectionUpdate: ({ editor: ed }) => {
        if (!settings.showFloatingMenu || isComposingRef.current) {
          setFloatingRect(null);
          return;
        }
        // Avoid colliding with OS text selection bars on coarse touch pointers
        if (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches) {
          setFloatingRect(null);
          return;
        }
        const sel = ed.state.selection;
        // Only show text formatting menu for actual text selections, not NodeSelection (e.g. MathBlock/ImageBlock)
        if ('node' in sel && sel.node) {
          setFloatingRect(null);
          return;
        }
        const { from, to, empty } = sel;
        const selectedText = ed.state.doc.textBetween(from, to, '').trim();
        if (empty || from === to || !selectedText) {
          setFloatingRect(null);
          return;
        }
        try {
          const start = ed.view.coordsAtPos(from);
          const end = ed.view.coordsAtPos(to);
          const containerRect = editorContainerRef.current?.getBoundingClientRect();
          if (!containerRect) return;
          const midX = (start.left + end.left) / 2 - containerRect.left;
          const topY = Math.min(start.top, end.top) - containerRect.top - 48;
          setFloatingRect({
            left: Math.max(12, Math.min(containerRect.width - 260, midX - 110)),
            top: Math.max(8, topY),
          });
        } catch {
          setFloatingRect(null);
        }
      },
    },
    [note.id]
  );

  // Sync external updates (e.g. history restore or switching note)
  useEffect(() => {
    if (noteIdRef.current !== note.id) {
      noteIdRef.current = note.id;
      setTitle(note.title);
      lastSavedJsonStrRef.current = JSON.stringify(note.contentJson);
      setSaveState('saved');
      setFloatingRect(null);
      if (editor && !editor.isDestroyed) {
        editor.commands.setContent(note.contentJson, { emitUpdate: false });
      }
      return;
    }

    // Same note updated externally (e.g., restored from history)
    const incomingStr = JSON.stringify(note.contentJson);
    if (editor && !editor.isDestroyed && incomingStr !== lastSavedJsonStrRef.current) {
      const currentStr = JSON.stringify(editor.getJSON());
      if (currentStr === lastSavedJsonStrRef.current) {
        lastSavedJsonStrRef.current = incomingStr;
        setTitle(note.title);
        editor.commands.setContent(note.contentJson, { emitUpdate: false });
      }
    }
  }, [note.id, note.title, note.contentJson, editor]);

  const flushSave = useCallback(
    async (nextTitle: string, nextJson: TiptapNode, forceHistory = false) => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      pendingSaveRef.current = null;
      setSaveState('saving');
      try {
        const now = Date.now();
        const intervalMs = Math.max(1, settings.historySnapshotIntervalMin) * 60 * 1000;
        const shouldRecord = forceHistory || now - lastHistoryAtRef.current >= intervalMs;
        await handleSaveNote(
          note.id,
          { title: nextTitle, contentJson: nextJson },
          {
            recordHistory: shouldRecord,
            historyDesc: forceHistory ? '手動保存' : '自動スナップショット',
          }
        );
        if (shouldRecord) lastHistoryAtRef.current = now;
        lastSavedJsonStrRef.current = JSON.stringify(nextJson);
        setSaveState('saved');
        setHasUnsavedChanges(false);
      } catch {
        setSaveState('error');
      }
    },
    [
      handleSaveNote,
      note.id,
      setHasUnsavedChanges,
      settings.historySnapshotIntervalMin,
    ]
  );

  const scheduleAutosave = useCallback(
    (nextTitle: string, nextJson: TiptapNode) => {
      pendingSaveRef.current = { noteId: note.id, title: nextTitle, json: nextJson };
      setSaveState('saving');
      setHasUnsavedChanges(true);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        flushSave(nextTitle, nextJson, false);
      }, settings.autosaveIntervalMs);
    },
    [flushSave, note.id, setHasUnsavedChanges, settings.autosaveIntervalMs]
  );

  // Flush pending autosave on unmount or note switch so quick edits are never lost
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const pending = pendingSaveRef.current;
      if (pending) {
        pendingSaveRef.current = null;
        handleSaveNoteRef
          .current(pending.noteId, {
            title: pending.title,
            contentJson: pending.json,
          })
          .catch(() => {});
        setHasUnsavedChanges(false);
      }
    };
  }, [note.id, setHasUnsavedChanges]);

  // Scroll to heading requested from TOC or Search
  useEffect(() => {
    if (!scrollToHeadingId || pane !== 'primary') return;
    const timer = window.setTimeout(() => {
      const target = editorContainerRef.current?.querySelector(
        `[id="${CSS.escape(scrollToHeadingId)}"]`
      );
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setScrollToHeadingId(null);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [scrollToHeadingId, pane, setScrollToHeadingId]);

  // Listen to MathNodeView click-to-edit event
  useEffect(() => {
    const handler = (ev: Event) => {
      const custom = ev as CustomEvent<{
        editor: unknown;
        pos?: number;
        latex: string;
        isBlock: boolean;
      }>;
      if (custom.detail?.editor !== editor) return;
      setMathModal({
        open: true,
        latex: custom.detail.latex,
        isBlock: custom.detail.isBlock,
        pos: custom.detail.pos,
      });
    };
    window.addEventListener('notebase-edit-math', handler);
    return () => window.removeEventListener('notebase-edit-math', handler);
  }, [editor]);

  // Keyboard shortcuts (Ctrl/Cmd+S, Ctrl/Cmd+K, Ctrl/Cmd+F)
  useEffect(() => {
    if (pane !== 'primary') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (isComposingRef.current) return;
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (editor) {
          flushSave(latestTitleRef.current, editor.getJSON() as TiptapNode, true);
          notify('保存しました', 'success');
        }
      } else if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const prev = editor?.getAttributes('link').href || '';
        setWebLinkModal({ open: true, url: String(prev) });
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editor, flushSave, notify, pane]);

  const handleFilesInsert = useCallback(
    async (files: FileList, pos?: number) => {
      if (!editor) return;
      for (const file of Array.from(files)) {
        try {
          const asset = await handleUploadAsset(file, file.name);
          const nodeJson = file.type.startsWith('image/')
            ? {
                type: 'imageBlock',
                attrs: { assetId: asset.id, width: 100, align: 'center', caption: '' },
              }
            : {
                type: 'attachmentBlock',
                attrs: {
                  assetId: asset.id,
                  fileName: asset.fileName,
                  mimeType: asset.mimeType,
                  size: asset.size,
                },
              };
          if (typeof pos === 'number') {
            editor.chain().focus().insertContentAt(pos, nodeJson).run();
          } else {
            editor.chain().focus().insertContent(nodeJson).run();
          }
          notify(
            file.type.startsWith('image/')
              ? `画像「${asset.fileName}」を挿入しました`
              : `ファイル「${asset.fileName}」を添付しました`,
            'success'
          );
        } catch {
          // error notified by handleUploadAsset
        }
      }
    },
    [editor, handleUploadAsset, notify]
  );

  // Move current top-level block up/down, duplicate, or save as reusable
  const getCurrentTopBlock = () => {
    if (!editor) return null;
    const { state } = editor;
    const { $from } = state.selection;
    if ($from.depth < 1) return null;
    const index = $from.index(0);
    const node = state.doc.child(index);
    const pos = $from.before(1);
    return { index, node, pos };
  };

  const moveCurrentBlock = (dir: -1 | 1) => {
    if (!editor) return;
    const info = getCurrentTopBlock();
    if (!info) return;
    const doc = editor.state.doc;
    const targetIdx = info.index + dir;
    if (targetIdx < 0 || targetIdx >= doc.childCount) return;
    const json = editor.getJSON() as TiptapNode;
    const items = [...(json.content ?? [])];
    const [moved] = items.splice(info.index, 1);
    items.splice(targetIdx, 0, moved);
    editor.commands.setContent({ ...json, content: items }, { emitUpdate: true });
  };

  const duplicateCurrentBlock = () => {
    if (!editor) return;
    const info = getCurrentTopBlock();
    if (!info) return;
    const json = editor.getJSON() as TiptapNode;
    const items = [...(json.content ?? [])];
    const clone = structuredClone(items[info.index]);
    items.splice(info.index + 1, 0, clone);
    editor.commands.setContent({ ...json, content: items }, { emitUpdate: true });
  };

  const openSaveReusableForCurrentBlock = () => {
    if (!editor) return;
    const info = getCurrentTopBlock();
    if (!info) return;
    const json = info.node.toJSON() as TiptapNode;
    const defaultName = extractPlainText(json).slice(0, 24) || '再利用ブロック';
    setSaveBlockDialog({ open: true, name: defaultName, blockJson: json });
  };

  const noteTagsSet = useMemo(() => new Set(note.tags), [note.tags]);
  const otherNotesForSplit = useMemo(
    () => activeNotes.filter((n) => n.id !== note.id),
    [activeNotes, note.id]
  );

  return (
    <div className="flex flex-col h-full bg-[var(--md-surface)] overflow-hidden">
      {/* Top Meta & Status Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface-low)]">
        <div className="flex items-center gap-2 min-w-0">
          {pane === 'secondary' && (
            <select
              aria-label="比較表示するノートを選択"
              value={note.id}
              onChange={(e) => openNote(e.target.value, { inSplit: true })}
              className="h-8 max-w-[200px] px-2 rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-xs font-medium"
            >
              <option value={note.id}>{note.title || '無題のノート'}</option>
              {otherNotesForSplit.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title || '無題のノート'}
                </option>
              ))}
            </select>
          )}
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded-[var(--nb-radius-sm)] whitespace-nowrap ${
              saveState === 'error'
                ? 'bg-[var(--md-error-container)] text-[var(--md-error)]'
                : saveState === 'saving'
                ? 'bg-[var(--md-warning-container)] text-[var(--md-on-surface)]'
                : 'text-[var(--md-on-surface-variant)]'
            }`}
            aria-live="polite"
          >
            {saveState === 'saving'
              ? '保存中…'
              : saveState === 'error'
              ? '保存に失敗しました'
              : '保存済み'}
          </span>
          {saveState === 'error' && editor && (
            <MdButton
              variant="tonal"
              size="sm"
              onClick={() => flushSave(title, editor.getJSON() as TiptapNode, false)}
            >
              再試行
            </MdButton>
          )}
        </div>

        <div className="flex items-center gap-1">
          <MdIconButton
            label={note.favorite ? 'お気に入り解除' : 'お気に入り登録'}
            size="sm"
            active={note.favorite}
            onClick={() => handleSaveNote(note.id, { favorite: !note.favorite })}
          >
            <Star className={`w-4 h-4 ${note.favorite ? 'fill-current' : ''}`} />
          </MdIconButton>

          {pane === 'primary' && settings.features.splitView && (
            <MdIconButton
              label={splitMode ? '2画面分割を終了' : '別のノートと並べて表示'}
              size="sm"
              active={splitMode}
              onClick={async () => {
                if (splitMode && onClosePane) {
                  onClosePane();
                } else {
                  const candidate = otherNotesForSplit[0];
                  if (!candidate) {
                    notify('並べて表示する他のノートがまだありません', 'info');
                    return;
                  }
                  if (pendingSaveRef.current && editor && !editor.isDestroyed) {
                    await flushSave(latestTitleRef.current, editor.getJSON() as TiptapNode, false);
                  }
                  openNote(candidate.id, { inSplit: true });
                }
              }}
            >
              <Columns2 className="w-4 h-4" />
            </MdIconButton>
          )}

          {pane === 'secondary' && (
            <>
              <MdButton variant="text" size="sm" onClick={swapSplitNotes}>
                左右入替
              </MdButton>
              {onClosePane && (
                <MdIconButton label="分割パネルを閉じる" size="sm" onClick={onClosePane}>
                  <X className="w-4 h-4" />
                </MdIconButton>
              )}
            </>
          )}

          {pane === 'primary' && (
            <MdIconButton
              label={inspectorOpen ? '詳細パネルを閉じる' : '目次・情報パネルを開く'}
              size="sm"
              active={inspectorOpen}
              onClick={() => setInspectorOpen(!inspectorOpen)}
            >
              <PanelRight className="w-4 h-4" />
            </MdIconButton>
          )}

          <MdMenu
            trigger={
              <MdIconButton label="ノート操作メニュー" size="sm">
                <MoreVertical className="w-4 h-4" />
              </MdIconButton>
            }
            items={[
              {
                label: '印刷 / PDFとして保存',
                icon: <Printer className="w-4 h-4" />,
                onClick: () => window.print(),
              },
              {
                label: '現在の履歴を手動保存',
                icon: <Check className="w-4 h-4" />,
                onClick: () => {
                  if (editor) {
                    flushSave(title, editor.getJSON() as TiptapNode, true);
                    notify('編集履歴を保存しました', 'success');
                  }
                },
              },
              {
                label: 'このノートを複製',
                icon: <Copy className="w-4 h-4" />,
                onClick: () => handleDuplicateNote(note.id),
              },
              {
                label: 'ゴミ箱へ移動',
                icon: <Trash2 className="w-4 h-4" />,
                danger: true,
                onClick: () => handleTrashNote(note.id),
              },
            ]}
          />
        </div>
      </div>

      {/* Always-visible Editor Toolbar */}
      <EditorToolbar
        editor={editor}
        onOpenNoteLink={() => setNoteLinkModalOpen(true)}
        onOpenWebLink={() => {
          const prev = editor?.getAttributes('link').href || '';
          setWebLinkModal({ open: true, url: String(prev) });
        }}
        onOpenMath={(isBlock) => setMathModal({ open: true, latex: '', isBlock })}
        onOpenReusableOrSync={(mode) => setReusableModal({ open: true, mode })}
        onInsertImages={(files) => handleFilesInsert(files)}
        onInsertAttachment={(files) => handleFilesInsert(files)}
        onOpenTableMobile={() => setTableMobileOpen(true)}
        onOpenSearchInNote={() => setFindOpen(true)}
      />

      {/* In-note Search Bar (Ctrl+F) */}
      {findOpen && (
        <div className="no-print flex items-center gap-2 px-4 py-2 bg-[var(--md-surface-container)] border-b border-[var(--md-outline-variant)]">
          <Search className="w-4 h-4 text-[var(--md-on-surface-variant)]" />
          <input
            type="text"
            autoFocus
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="このノート内を検索..."
            className="flex-1 min-w-0 bg-[var(--md-surface)] rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] px-2.5 py-1 text-sm"
          />
          <button
            type="button"
            onClick={() => {
              if (!findQuery.trim()) return;
              // Use window.find safely for instant visual match jump
              const found = (window as unknown as { find?: (q: string) => boolean }).find?.(
                findQuery
              );
              if (!found) notify('一致する文字が見つかりませんでした', 'info');
            }}
            className="px-3 py-1 rounded-[var(--nb-radius-sm)] bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-medium cursor-pointer"
          >
            次を検索
          </button>
          <MdIconButton label="検索バーを閉じる" size="sm" onClick={() => setFindOpen(false)}>
            <X className="w-4 h-4" />
          </MdIconButton>
        </div>
      )}

      {/* Main Scrollable Document Canvas */}
      <div
        ref={editorContainerRef}
        className="relative flex-1 overflow-y-auto print-only-content"
      >
        {/* Floating Selection Menu */}
        {floatingRect && editor && (
          <div
            className="no-print absolute z-30 flex items-center gap-0.5 px-1.5 py-1 rounded-[var(--nb-radius-md)] bg-[var(--md-surface)] border border-[var(--md-outline-variant)] shadow-xl"
            style={{ top: floatingRect.top, left: floatingRect.left }}
            onMouseDown={(e) => e.preventDefault()}
          >
            <MdIconButton
              label="太字"
              size="sm"
              active={editor.isActive('bold')}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold className="w-3.5 h-3.5" />
            </MdIconButton>
            <MdIconButton
              label="斜体"
              size="sm"
              active={editor.isActive('italic')}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic className="w-3.5 h-3.5" />
            </MdIconButton>
            <MdIconButton
              label="下線"
              size="sm"
              active={editor.isActive('underline')}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
            >
              <UnderlineIcon className="w-3.5 h-3.5" />
            </MdIconButton>
            <MdIconButton
              label="取り消し線"
              size="sm"
              active={editor.isActive('strike')}
              onClick={() => editor.chain().focus().toggleStrike().run()}
            >
              <Strikethrough className="w-3.5 h-3.5" />
            </MdIconButton>
            <MdIconButton
              label="ハイライト"
              size="sm"
              active={editor.isActive('highlight')}
              onClick={() => editor.chain().focus().toggleHighlight({ color: '#FEF08A' }).run()}
            >
              <Highlighter className="w-3.5 h-3.5" />
            </MdIconButton>
            <MdIconButton
              label="Webリンク"
              size="sm"
              active={editor.isActive('link')}
              onClick={() => {
                const prev = editor.getAttributes('link').href || '';
                setWebLinkModal({ open: true, url: String(prev) });
              }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </MdIconButton>
            {settings.features.noteLinks && (
              <MdIconButton
                label="別ノートへのリンク"
                size="sm"
                onClick={() => setNoteLinkModalOpen(true)}
              >
                <Link2 className="w-3.5 h-3.5" />
              </MdIconButton>
            )}
          </div>
        )}

        <div
          className="mx-auto w-full"
          style={{
            maxWidth: 'var(--nb-editor-max-width)',
            padding: 'var(--nb-editor-padding)',
          }}
        >
          {/* Note Title */}
          <input
            type="text"
            value={title}
            aria-label="ノートタイトル"
            placeholder="タイトルを入力..."
            onCompositionStart={() => {
              isComposingRef.current = true;
            }}
            onCompositionEnd={() => {
              isComposingRef.current = false;
            }}
            onChange={(e) => {
              const nextTitle = e.target.value;
              setTitle(nextTitle);
              if (editor) {
                scheduleAutosave(nextTitle, editor.getJSON() as TiptapNode);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !isComposingRef.current) {
                e.preventDefault();
                editor?.commands.focus('start');
              }
            }}
            className="w-full bg-transparent text-2xl sm:text-3xl font-bold tracking-tight text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/45 focus:outline-none mb-3"
          />

          {/* Folder & Tags Strip */}
          <div className="no-print flex flex-wrap items-center gap-3 pb-4 mb-5 border-b border-[var(--md-outline-variant)] text-xs text-[var(--md-on-surface-variant)]">
            <div className="inline-flex items-center gap-1.5">
              <FolderIcon className="w-3.5 h-3.5" />
              <select
                aria-label="所属フォルダ"
                value={note.folderId ?? ''}
                onChange={(e) =>
                  handleSaveNote(note.id, { folderId: e.target.value || null })
                }
                className="bg-transparent text-xs font-medium text-[var(--md-on-surface)] cursor-pointer focus:outline-none"
              >
                <option value="">フォルダなし</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <span aria-hidden="true">·</span>

            <div className="relative flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTagMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--md-primary)] hover:underline cursor-pointer"
              >
                <TagIcon className="w-3.5 h-3.5" />
                <span>タグを編集</span>
              </button>
              {note.tags.length > 0 && (
                <span className="text-xs text-[var(--md-on-surface)]">
                  {note.tags
                    .map((tid) => tags.find((t) => t.id === tid)?.name)
                    .filter(Boolean)
                    .join(' / ')}
                </span>
              )}

              {tagMenuOpen && (
                <div className="absolute left-0 top-7 z-30 w-60 p-2.5 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] shadow-xl space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold pb-1 border-b border-[var(--md-outline-variant)]">
                    <span>タグを選択</span>
                    <button
                      type="button"
                      onClick={() => setTagMenuOpen(false)}
                      className="text-[var(--md-on-surface-variant)] cursor-pointer"
                    >
                      閉じる
                    </button>
                  </div>
                  {tags.length === 0 ? (
                    <p className="text-xs text-[var(--md-on-surface-variant)] py-2">
                      左メニューの「フォルダ・タグ管理」からタグを作成できます。
                    </p>
                  ) : (
                    tags.map((t) => {
                      const active = noteTagsSet.has(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? note.tags.filter((x) => x !== t.id)
                              : [...note.tags, t.id];
                            handleSaveNote(note.id, { tags: next });
                          }}
                          className={`w-full flex items-center justify-between px-2 py-1.5 rounded-[var(--nb-radius-sm)] text-xs cursor-pointer ${
                            active
                              ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-medium'
                              : 'hover:bg-[var(--md-surface-container)]'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: t.color }}
                            />
                            <span>{t.name}</span>
                          </span>
                          {active && <Check className="w-3.5 h-3.5" />}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Tiptap ProseMirror Document */}
          <EditorContent editor={editor} />

          {/* Subtle Block Action Footer for Keyboard/Touch Reordering & Reuse */}
          {editor && (
            <div className="no-print mt-10 pt-4 border-t border-[var(--md-outline-variant)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--md-on-surface-variant)]">
              <span>カーソル中のブロック操作:</span>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => moveCurrentBlock(-1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                  <span>上へ</span>
                </button>
                <button
                  type="button"
                  onClick={() => moveCurrentBlock(1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>下へ</span>
                </button>
                <button
                  type="button"
                  onClick={duplicateCurrentBlock}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>複製</span>
                </button>
                {settings.features.reusableBlocks && (
                  <button
                    type="button"
                    onClick={openSaveReusableForCurrentBlock}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-[var(--md-primary)] cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>再利用ブロックに登録</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <MathInputModal
        open={mathModal.open}
        initialLatex={mathModal.latex}
        initialBlock={mathModal.isBlock}
        isEditing={typeof mathModal.pos === 'number'}
        onClose={() => setMathModal({ open: false, latex: '', isBlock: false })}
        onConfirm={(latex, isBlock) => {
          if (!editor) return;
          if (typeof mathModal.pos === 'number') {
            const nodeAtPos = editor.state.doc.nodeAt(mathModal.pos);
            if (nodeAtPos) {
              const targetType = isBlock ? 'mathBlock' : 'mathInline';
              if (nodeAtPos.type.name === targetType) {
                editor
                  .chain()
                  .focus()
                  .command(({ tr }) => {
                    tr.setNodeMarkup(mathModal.pos!, undefined, { ...nodeAtPos.attrs, latex });
                    return true;
                  })
                  .run();
              } else {
                editor
                  .chain()
                  .focus()
                  .insertContentAt(
                    { from: mathModal.pos, to: mathModal.pos + nodeAtPos.nodeSize },
                    { type: targetType, attrs: { latex } }
                  )
                  .run();
              }
            }
          } else {
            editor
              .chain()
              .focus()
              .insertContent({
                type: isBlock ? 'mathBlock' : 'mathInline',
                attrs: { latex },
              })
              .run();
          }
          setMathModal({ open: false, latex: '', isBlock: false });
        }}
      />

      <NoteLinkModal
        open={noteLinkModalOpen}
        currentNoteId={note.id}
        onClose={() => setNoteLinkModalOpen(false)}
        onSelectNote={(target) => {
          editor
            ?.chain()
            .focus()
            .insertContent([
              {
                type: 'noteLink',
                attrs: { noteId: target.id, label: target.title || '無題のノート' },
              },
              { type: 'text', text: ' ' },
            ])
            .run();
          setNoteLinkModalOpen(false);
        }}
      />

      <LinkUrlModal
        open={webLinkModal.open}
        initialUrl={webLinkModal.url}
        onClose={() => setWebLinkModal({ open: false, url: '' })}
        onConfirm={(url) => {
          if (!editor) return;
          if (editor.state.selection.empty) {
            editor
              .chain()
              .focus()
              .insertContent({
                type: 'text',
                text: url,
                marks: [{ type: 'link', attrs: { href: url } }],
              })
              .run();
          } else {
            editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
          }
        }}
        onRemove={() => {
          editor?.chain().focus().extendMarkRange('link').unsetLink().run();
        }}
      />

      <SyncAndReusableModal
        open={reusableModal.open}
        currentNoteId={note.id}
        initialMode={reusableModal.mode}
        onClose={() => setReusableModal({ open: false, mode: 'reusable' })}
        onInsertReusable={(blockJson) => {
          editor?.chain().focus().insertContent(blockJson).run();
        }}
        onInsertSync={(sourceNoteId, blockId) => {
          editor
            ?.chain()
            .focus()
            .insertContent({
              type: 'syncBlock',
              attrs: { sourceNoteId, blockId },
            })
            .run();
        }}
      />

      <TableMobileModal
        open={tableMobileOpen}
        editor={editor}
        onClose={() => setTableMobileOpen(false)}
      />

      <MdDialog
        open={saveBlockDialog.open}
        onClose={() => setSaveBlockDialog({ open: false, name: '', blockJson: null })}
        title="再利用ブロックとして保存"
        maxWidthClass="max-w-md"
        footer={
          <>
            <MdButton
              variant="text"
              onClick={() => setSaveBlockDialog({ open: false, name: '', blockJson: null })}
            >
              キャンセル
            </MdButton>
            <MdButton
              variant="filled"
              disabled={!saveBlockDialog.name.trim() || !saveBlockDialog.blockJson}
              onClick={async () => {
                if (!saveBlockDialog.blockJson) return;
                await handleSaveReusableBlock(
                  saveBlockDialog.name,
                  saveBlockDialog.blockJson.type,
                  saveBlockDialog.blockJson
                );
                setSaveBlockDialog({ open: false, name: '', blockJson: null });
              }}
            >
              登録する
            </MdButton>
          </>
        }
      >
        <label
          htmlFor="reusable-block-name"
          className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1.5"
        >
          ブロックの名前
        </label>
        <input
          id="reusable-block-name"
          type="text"
          autoFocus
          value={saveBlockDialog.name}
          onChange={(e) =>
            setSaveBlockDialog((prev) => ({ ...prev, name: e.target.value }))
          }
          className="w-full rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-sm"
        />
      </MdDialog>
    </div>
  );
};
