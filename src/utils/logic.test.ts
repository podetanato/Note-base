import test from 'node:test';
import assert from 'node:assert/strict';
import type { Asset, Folder, Note, SavedView, Tag, TiptapNode } from '../types/models';
import {
  buildLinkGraph,
  computeBacklinks,
  countContentStats,
  extractAssetIds,
  extractHeadings,
  extractLinkedNoteIds,
  extractPlainText,
  wouldCreateSyncCycle,
} from './noteAnalysis';
import { searchNotes } from './searchEngine';
import { evaluateSmartView } from './smartViews';
import { markdownToTiptapJson, noteToHtml, noteToMarkdown } from './exporters';

function makeNote(partial: Partial<Note> & { id: string }): Note {
  const contentJson: TiptapNode = partial.contentJson ?? {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: partial.contentText ?? '' }] }],
  };
  return {
    id: partial.id,
    title: partial.title ?? 'テストノート',
    contentJson,
    contentText: partial.contentText ?? extractPlainText(contentJson),
    folderId: partial.folderId ?? null,
    tags: partial.tags ?? [],
    favorite: partial.favorite ?? false,
    createdAt: partial.createdAt ?? 1000,
    updatedAt: partial.updatedAt ?? 2000,
    lastOpenedAt: partial.lastOpenedAt ?? 2000,
    deletedAt: partial.deletedAt ?? null,
    sortOrder: partial.sortOrder ?? 0,
  };
}

test('extractHeadings and extractPlainText handle headings, math, and custom blocks', () => {
  const doc: TiptapNode = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 1, id: 'h-intro' }, content: [{ type: 'text', text: '導入' }] },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: '方程式: ' },
          { type: 'mathInline', attrs: { latex: 'E=mc^2' } },
        ],
      },
      { type: 'heading', attrs: { level: 2, id: 'h-sub' }, content: [{ type: 'text', text: '詳細' }] },
    ],
  };

  const headings = extractHeadings(doc);
  assert.equal(headings.length, 2);
  assert.equal(headings[0].id, 'h-intro');
  assert.equal(headings[1].level, 2);

  const plain = extractPlainText(doc);
  assert.ok(plain.includes('導入'));
  assert.ok(plain.includes('E=mc^2'));
});

test('backlinks, link graph, and circular sync reference prevention work accurately', () => {
  const noteA = makeNote({
    id: 'a',
    title: 'ノートA',
    contentJson: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: '参照: ' },
            { type: 'noteLink', attrs: { noteId: 'b', label: 'ノートB' } },
          ],
        },
        {
          type: 'syncBlock',
          attrs: { sourceNoteId: 'b', blockId: 'blk-1' },
        },
      ],
    },
  });
  const noteB = makeNote({
    id: 'b',
    title: 'ノートB',
    contentJson: {
      type: 'doc',
      content: [{ type: 'paragraph', attrs: { blockId: 'blk-1' }, content: [{ type: 'text', text: '同期元の文章' }] }],
    },
  });
  const noteDeleted = makeNote({
    id: 'c',
    title: '削除済み',
    deletedAt: 5000,
    contentJson: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'noteLink', attrs: { noteId: 'b', label: 'ノートB' } }] }],
    },
  });

  const backlinks = computeBacklinks('b', [noteA, noteB, noteDeleted]);
  assert.equal(backlinks.length, 1);
  assert.equal(backlinks[0].sourceNote.id, 'a');

  const graph = buildLinkGraph([noteA, noteB, noteDeleted]);
  assert.equal(graph.nodes.length, 2);
  assert.equal(graph.edges.length, 1);
  assert.equal(graph.edges[0].source, 'a');
  assert.equal(graph.edges[0].target, 'b');

  const notesMap = new Map([
    ['a', noteA],
    ['b', noteB],
  ]);
  // Inserting sync block in B pointing to A would create cycle A -> B -> A
  assert.equal(wouldCreateSyncCycle('b', 'a', notesMap), true);
  assert.equal(wouldCreateSyncCycle('b', 'b', notesMap), true);
  assert.equal(wouldCreateSyncCycle('c', 'b', notesMap), false);
});

test('searchNotes matches title, body, tags, folder names, and attachments with filters', () => {
  const folders: Folder[] = [
    { id: 'f1', name: '大学研究', parentId: null, createdAt: 1, sortOrder: 0 },
    { id: 'f2', name: '量子力学', parentId: 'f1', createdAt: 1, sortOrder: 1 },
  ];
  const tags: Tag[] = [{ id: 't1', name: '重要', color: '#5267B8', createdAt: 1 }];
  const assets: Asset[] = [
    {
      id: 'asset-1',
      fileName: 'experiment_data.pdf',
      mimeType: 'application/pdf',
      size: 1024,
      blob: new Blob(['pdf']),
      createdAt: 1,
    },
  ];

  const n1 = makeNote({
    id: 'n1',
    title: 'シュレディンガー方程式',
    folderId: 'f2',
    tags: ['t1'],
    favorite: true,
    contentJson: {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: '波動関数の時間発展' }] },
        { type: 'attachmentBlock', attrs: { assetId: 'asset-1', fileName: 'experiment_data.pdf' } },
      ],
    },
  });
  const n2 = makeNote({
    id: 'n2',
    title: '買い物メモ',
    contentText: '牛乳とパン',
  });

  // Search by attachment filename + subfolder filter
  const res1 = searchNotes([n1, n2], folders, tags, assets, 'experiment_data', {
    folderId: 'f1',
    includeSubfolders: true,
  });
  assert.equal(res1.length, 1);
  assert.equal(res1[0].note.id, 'n1');
  assert.ok(res1[0].matchedFields.includes('attachment'));

  // Search by tag name
  const res2 = searchNotes([n1, n2], folders, tags, assets, '重要');
  assert.equal(res2.length, 1);
  assert.equal(res2[0].note.id, 'n1');
});

test('evaluateSmartView filters by recent days, favorites, and attachments', () => {
  const now = 100 * 24 * 60 * 60 * 1000;
  const day = 24 * 60 * 60 * 1000;
  const nRecent = makeNote({ id: 'r', updatedAt: now - 2 * day, favorite: true });
  const nOld = makeNote({ id: 'o', updatedAt: now - 40 * day, favorite: false });

  const view: SavedView = {
    id: 'v1',
    name: '最近の重要ノート',
    filters: { updatedWithinDays: 7, favoriteOnly: true },
    sortSettings: { field: 'updatedAt', direction: 'desc' },
    createdAt: 1,
    updatedAt: 1,
  };

  const matched = evaluateSmartView([nRecent, nOld], [], view, now);
  assert.equal(matched.length, 1);
  assert.equal(matched[0].id, 'r');
});

test('Markdown and HTML export/import preserve structure cleanly', () => {
  const mdInput = `# 議事録\n\n## 決定事項\n\n- [x] 仕様確定\n- [ ] デザイン確認\n\n\`\`\`ts\nconst x = 1;\n\`\`\`\n\n$$\na^2 + b^2 = c^2\n$$\n`;
  const parsed = markdownToTiptapJson(mdInput);
  assert.equal(parsed.title, '議事録');
  assert.ok(parsed.contentText.includes('決定事項'));
  assert.ok(parsed.contentText.includes('a^2 + b^2 = c^2'));

  const note = makeNote({
    id: 'exp-1',
    title: parsed.title,
    contentJson: parsed.contentJson,
    contentText: parsed.contentText,
  });

  const mdOut = noteToMarkdown(note);
  assert.ok(mdOut.includes('# 議事録'));
  assert.ok(mdOut.includes('## 決定事項'));
  assert.ok(mdOut.includes('- [x] 仕様確定'));
  assert.ok(mdOut.includes('```ts'));
  assert.ok(mdOut.includes('$$'));

  const htmlOut = noteToHtml(note);
  assert.ok(htmlOut.includes('<h1 class="doc-title">議事録</h1>'));
  assert.ok(htmlOut.includes('const x = 1;'));

  assert.deepEqual(extractAssetIds(note.contentJson), []);
  assert.deepEqual(extractLinkedNoteIds(note.contentJson), []);
  assert.ok(countContentStats('こんにちは 世界').chars > 0);
});
