import type { Note, TiptapNode } from '../types/models';

export interface HeadingItem {
  id: string;
  level: number;
  text: string;
  index: number;
}

export interface NoteLinkRef {
  targetNoteId: string;
  snippet: string;
}

export interface SyncRef {
  sourceNoteId: string;
  blockId: string;
}

export interface BacklinkItem {
  sourceNote: Note;
  snippet: string;
}

export function extractNodeText(node: TiptapNode | null | undefined): string {
  if (!node) return '';
  if (node.text) return node.text;

  const parts: string[] = [];
  if (node.type === 'mathInline' || node.type === 'mathBlock') {
    const latex = typeof node.attrs?.latex === 'string' ? node.attrs.latex : '';
    if (latex) parts.push(latex);
  }
  if (node.type === 'noteLink') {
    const label = typeof node.attrs?.label === 'string' ? node.attrs.label : '';
    if (label) parts.push(label);
  }
  if (node.type === 'attachmentBlock') {
    const fileName = typeof node.attrs?.fileName === 'string' ? node.attrs.fileName : '';
    if (fileName) parts.push(fileName);
  }
  if (node.type === 'imageBlock') {
    const caption = typeof node.attrs?.caption === 'string' ? node.attrs.caption : '';
    if (caption) parts.push(caption);
  }
  if (node.type === 'collapsibleBlock') {
    const title = typeof node.attrs?.title === 'string' ? node.attrs.title : '';
    if (title) parts.push(title);
  }

  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      const text = extractNodeText(child);
      if (text) parts.push(text);
    }
  }

  const blockLike =
    node.type === 'paragraph' ||
    node.type === 'heading' ||
    node.type === 'blockquote' ||
    node.type === 'codeBlock' ||
    node.type === 'listItem' ||
    node.type === 'taskItem' ||
    node.type === 'tableRow' ||
    node.type === 'calloutBlock' ||
    node.type === 'collapsibleBlock' ||
    node.type === 'doc';

  return parts.join(blockLike ? '\n' : '');
}

export function extractPlainText(doc: TiptapNode | null | undefined): string {
  return extractNodeText(doc).replace(/\n{3,}/g, '\n\n').trim();
}

export function extractHeadings(doc: TiptapNode | null | undefined): HeadingItem[] {
  const headings: HeadingItem[] = [];
  if (!doc) return headings;

  let counter = 0;
  function walk(node: TiptapNode) {
    if (node.type === 'heading') {
      const level = typeof node.attrs?.level === 'number' ? node.attrs.level : 1;
      const id =
        typeof node.attrs?.id === 'string' && node.attrs.id.length > 0
          ? node.attrs.id
          : `heading-${counter}`;
      const text = extractNodeText(node).trim() || '(無題の見出し)';
      headings.push({ id, level, text, index: counter });
      counter++;
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        walk(child);
      }
    }
  }

  walk(doc);
  return headings;
}

export function extractNoteLinks(doc: TiptapNode | null | undefined): NoteLinkRef[] {
  const refs: NoteLinkRef[] = [];
  if (!doc) return refs;

  function walk(node: TiptapNode, parentBlockText: string) {
    const isBlock =
      node.type === 'paragraph' ||
      node.type === 'heading' ||
      node.type === 'blockquote' ||
      node.type === 'listItem' ||
      node.type === 'taskItem' ||
      node.type === 'tableCell' ||
      node.type === 'tableHeader';
    const currentText = isBlock ? extractNodeText(node).trim() : parentBlockText;

    if (node.type === 'noteLink') {
      const targetNoteId = typeof node.attrs?.noteId === 'string' ? node.attrs.noteId : '';
      if (targetNoteId) {
        refs.push({
          targetNoteId,
          snippet: currentText.slice(0, 140),
        });
      }
    }

    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        walk(child, currentText);
      }
    }
  }

  walk(doc, '');
  return refs;
}

export function extractLinkedNoteIds(doc: TiptapNode | null | undefined): string[] {
  const seen = new Set<string>();
  for (const ref of extractNoteLinks(doc)) {
    seen.add(ref.targetNoteId);
  }
  return Array.from(seen);
}

export function extractAssetIds(doc: TiptapNode | null | undefined): string[] {
  const ids = new Set<string>();
  if (!doc) return [];

  function walk(node: TiptapNode) {
    if (node.type === 'imageBlock' || node.type === 'attachmentBlock') {
      const assetId = typeof node.attrs?.assetId === 'string' ? node.attrs.assetId : '';
      if (assetId) ids.add(assetId);
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) walk(child);
    }
  }

  walk(doc);
  return Array.from(ids);
}

export function extractSyncRefs(doc: TiptapNode | null | undefined): SyncRef[] {
  const refs: SyncRef[] = [];
  if (!doc) return refs;

  function walk(node: TiptapNode) {
    if (node.type === 'syncBlock') {
      const sourceNoteId =
        typeof node.attrs?.sourceNoteId === 'string' ? node.attrs.sourceNoteId : '';
      const blockId = typeof node.attrs?.blockId === 'string' ? node.attrs.blockId : '';
      if (sourceNoteId && blockId) {
        refs.push({ sourceNoteId, blockId });
      }
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) walk(child);
    }
  }

  walk(doc);
  return refs;
}

export function findBlockById(
  doc: TiptapNode | null | undefined,
  blockId: string
): TiptapNode | null {
  if (!doc || !blockId) return null;
  if (doc.attrs?.blockId === blockId) return doc;
  if (Array.isArray(doc.content)) {
    for (const child of doc.content) {
      const found = findBlockById(child, blockId);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Prevents circular references when inserting a syncBlock into `targetNoteId`
 * pointing to `sourceNoteId`.
 */
export function wouldCreateSyncCycle(
  targetNoteId: string,
  sourceNoteId: string,
  notesById: Map<string, Note>
): boolean {
  if (targetNoteId === sourceNoteId) return true;
  const visited = new Set<string>([targetNoteId]);
  const stack = [sourceNoteId];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (visited.has(current)) return true;
    visited.add(current);
    const note = notesById.get(current);
    if (!note) continue;
    const refs = extractSyncRefs(note.contentJson);
    for (const r of refs) {
      if (r.sourceNoteId === targetNoteId) return true;
      if (!visited.has(r.sourceNoteId)) {
        stack.push(r.sourceNoteId);
      }
    }
  }
  return false;
}

export function computeBacklinks(targetNoteId: string, allActiveNotes: Note[]): BacklinkItem[] {
  const results: BacklinkItem[] = [];
  for (const note of allActiveNotes) {
    if (note.id === targetNoteId || note.deletedAt !== null) continue;
    const links = extractNoteLinks(note.contentJson);
    const match = links.find((l) => l.targetNoteId === targetNoteId);
    if (match) {
      results.push({
        sourceNote: note,
        snippet: match.snippet || note.contentText.slice(0, 100),
      });
    }
  }
  return results.sort((a, b) => b.sourceNote.updatedAt - a.sourceNote.updatedAt);
}

export function countContentStats(text: string): {
  chars: number;
  charsNoSpaces: number;
  words: number;
} {
  const chars = text.length;
  const charsNoSpaces = text.replace(/\s+/g, '').length;
  const trimmed = text.trim();
  if (!trimmed) return { chars: 0, charsNoSpaces: 0, words: 0 };
  // Count space-separated tokens plus CJK characters appropriately
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  return {
    chars,
    charsNoSpaces,
    words: tokens.length,
  };
}

export function hasNodeType(doc: TiptapNode | null | undefined, types: string[]): boolean {
  if (!doc) return false;
  if (types.includes(doc.type)) return true;
  if (Array.isArray(doc.content)) {
    return doc.content.some((c) => hasNodeType(c, types));
  }
  return false;
}

export interface GraphNode {
  id: string;
  title: string;
  folderId: string | null;
  favorite: boolean;
  linkCount: number;
}

export interface GraphEdge {
  source: string;
  target: string;
}

export function buildLinkGraph(
  notes: Note[],
  options?: { folderId?: string | null; tagId?: string | null; onlyConnected?: boolean }
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const active = notes.filter((n) => n.deletedAt === null);
  const filtered = active.filter((n) => {
    if (options?.folderId && n.folderId !== options.folderId) return false;
    if (options?.tagId && !n.tags.includes(options.tagId)) return false;
    return true;
  });

  const idSet = new Set(filtered.map((n) => n.id));
  const edges: GraphEdge[] = [];
  const degree = new Map<string, number>();

  for (const note of filtered) {
    const links = extractLinkedNoteIds(note.contentJson);
    for (const targetId of links) {
      if (idSet.has(targetId) && targetId !== note.id) {
        edges.push({ source: note.id, target: targetId });
        degree.set(note.id, (degree.get(note.id) ?? 0) + 1);
        degree.set(targetId, (degree.get(targetId) ?? 0) + 1);
      }
    }
  }

  let nodes: GraphNode[] = filtered.map((n) => ({
    id: n.id,
    title: n.title || '無題のノート',
    folderId: n.folderId,
    favorite: n.favorite,
    linkCount: degree.get(n.id) ?? 0,
  }));

  if (options?.onlyConnected) {
    nodes = nodes.filter((n) => n.linkCount > 0);
  }

  return { nodes, edges };
}
