import { Extension, mergeAttributes, Node } from '@tiptap/core';
import Heading from '@tiptap/extension-heading';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { common, createLowlight } from 'lowlight';
import { MathNodeView } from './nodeViews/MathNodeView';
import { CodeBlockView } from './nodeViews/CodeBlockView';
import { CalloutView, CollapsibleView } from './nodeViews/CalloutAndCollapsibleView';
import { AttachmentBlockView, ImageBlockView } from './nodeViews/MediaBlocksView';
import { NoteLinkView, SyncBlockView } from './nodeViews/LinkAndSyncView';

export const lowlightInstance = createLowlight(common);

export const HeadingWithId = Heading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      id: {
        default: null,
        parseHTML: (el) => el.getAttribute('id'),
        renderHTML: (attrs) => {
          const id = attrs.id || `h-${Math.random().toString(36).slice(2, 8)}`;
          return { id };
        },
      },
      collapsed: {
        default: false,
        parseHTML: (el) => el.getAttribute('data-collapsed') === 'true',
        renderHTML: (attrs) => (attrs.collapsed ? { 'data-collapsed': 'true' } : {}),
      },
    };
  },
  onCreate() {
    // Ensure all headings get deterministic unique ids
    const { tr, doc } = this.editor.state;
    let modified = false;
    doc.descendants((node, pos) => {
      if (node.type.name === 'heading' && !node.attrs.id) {
        tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          id: `h-${crypto.randomUUID().slice(0, 8)}`,
        });
        modified = true;
      }
    });
    if (modified) {
      this.editor.view.dispatch(tr);
    }
  },
  onUpdate() {
    const { tr, doc } = this.editor.state;
    const seen = new Set<string>();
    let modified = false;
    doc.descendants((node, pos) => {
      if (node.type.name === 'heading') {
        const cur = node.attrs.id as string | null;
        if (!cur || seen.has(cur)) {
          const nextId = `h-${crypto.randomUUID().slice(0, 8)}`;
          seen.add(nextId);
          tr.setNodeMarkup(pos, undefined, { ...node.attrs, id: nextId });
          modified = true;
        } else {
          seen.add(cur);
        }
      }
    });
    if (modified) {
      this.editor.view.dispatch(tr);
    }
  },
});

export const IndentExtension = Extension.create({
  name: 'indent',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (el) => Number(el.getAttribute('data-indent') || 0),
            renderHTML: (attrs) => {
              const lvl = Number(attrs.indent || 0);
              if (!lvl) return {};
              return {
                'data-indent': String(lvl),
                style: `margin-left: ${lvl * 1.75}em`,
              };
            },
          },
          blockId: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-block-id'),
            renderHTML: (attrs) =>
              attrs.blockId ? { 'data-block-id': String(attrs.blockId) } : {},
          },
        },
      },
      {
        types: ['blockquote', 'codeBlock', 'table'],
        attributes: {
          blockId: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-block-id'),
            renderHTML: (attrs) =>
              attrs.blockId ? { 'data-block-id': String(attrs.blockId) } : {},
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      increaseIndent:
        () =>
        ({ tr, state, dispatch }: { tr: any; state: any; dispatch: any }) => {
          const { from, to } = state.selection;
          let changed = false;
          state.doc.nodesBetween(from, to, (node: any, pos: number) => {
            if (node.type.name === 'paragraph' || node.type.name === 'heading') {
              const next = Math.min(6, Number(node.attrs.indent || 0) + 1);
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next });
              changed = true;
            }
          });
          if (changed && dispatch) dispatch(tr);
          return changed;
        },
      decreaseIndent:
        () =>
        ({ tr, state, dispatch }: { tr: any; state: any; dispatch: any }) => {
          const { from, to } = state.selection;
          let changed = false;
          state.doc.nodesBetween(from, to, (node: any, pos: number) => {
            if (node.type.name === 'paragraph' || node.type.name === 'heading') {
              const next = Math.max(0, Number(node.attrs.indent || 0) - 1);
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next });
              changed = true;
            }
          });
          if (changed && dispatch) dispatch(tr);
          return changed;
        },
    } as any;
  },
});

export const CustomCodeBlock = CodeBlockLowlight.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView);
  },
}).configure({
  lowlight: lowlightInstance,
  defaultLanguage: 'javascript',
});

export const MathInline = Node.create({
  name: 'mathInline',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return {
      latex: { default: 'x^2 + y^2 = r^2' },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-type="math-inline"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-type': 'math-inline' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(MathNodeView);
  },
});

export const MathBlock = Node.create({
  name: 'mathBlock',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      latex: { default: '\\int_{a}^{b} f(x)\\,dx' },
      blockId: { default: null },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="math-block"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'math-block' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(MathNodeView);
  },
});

export const ImageBlock = Node.create({
  name: 'imageBlock',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      assetId: { default: '' },
      width: { default: 100 },
      align: { default: 'center' },
      caption: { default: '' },
      blockId: { default: null },
    };
  },
  parseHTML() {
    return [{ tag: 'figure[data-type="image-block"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['figure', mergeAttributes(HTMLAttributes, { 'data-type': 'image-block' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageBlockView);
  },
});

export const AttachmentBlock = Node.create({
  name: 'attachmentBlock',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      assetId: { default: '' },
      fileName: { default: 'file' },
      mimeType: { default: 'application/octet-stream' },
      size: { default: 0 },
      blockId: { default: null },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="attachment-block"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'attachment-block' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(AttachmentBlockView);
  },
});

export const CalloutBlock = Node.create({
  name: 'calloutBlock',
  group: 'block',
  content: 'block+',
  draggable: true,
  addAttributes() {
    return {
      kind: { default: 'info' }, // 'info' | 'warning' | 'important'
      blockId: { default: null },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="callout-block"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'callout-block' }), 0];
  },
  addNodeView() {
    return ReactNodeViewRenderer(CalloutView);
  },
});

export const CollapsibleBlock = Node.create({
  name: 'collapsibleBlock',
  group: 'block',
  content: 'block+',
  draggable: true,
  addAttributes() {
    return {
      title: { default: '折りたたみセクション' },
      open: { default: true },
      blockId: { default: null },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="collapsible-block"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'collapsible-block' }), 0];
  },
  addNodeView() {
    return ReactNodeViewRenderer(CollapsibleView);
  },
});

export const NoteLinkNode = Node.create({
  name: 'noteLink',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return {
      noteId: { default: '' },
      label: { default: 'ノート' },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-type="note-link"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-type': 'note-link' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(NoteLinkView);
  },
});

export const SyncBlockNode = Node.create({
  name: 'syncBlock',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      sourceNoteId: { default: '' },
      blockId: { default: '' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="sync-block"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'sync-block' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(SyncBlockView);
  },
});
