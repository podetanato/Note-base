import React, { useMemo, useRef, useState } from 'react';
import { Download, FileArchive, FileCode, FileText, Printer, Upload } from 'lucide-react';
import JSZip from 'jszip';
import { MdButton, MdDialog, MdSegmentedButton } from '../components/md3';
import { db } from '../db/database';
import { useApp } from '../store/AppContext';
import type { Asset, Folder, Note, Tag } from '../types/models';
import {
  base64ToBlob,
  createJsonExportBlob,
  createNotebaseZipBlob,
  parseNotebaseZip,
  triggerDownload,
  type NotebaseJsonPayload,
} from '../utils/backupZip';
import { htmlToTiptapJson, markdownToTiptapJson, noteToHtml, noteToMarkdown } from '../utils/exporters';
import { extractAssetIds } from '../utils/noteAnalysis';
import { getDescendantFolderIds } from '../utils/searchEngine';

type ConflictPolicy = 'duplicate' | 'overwrite' | 'skip';

interface PendingImport {
  sourceName: string;
  notes: Note[];
  folders: Folder[];
  tags: Tag[];
  assets: Asset[];
  duplicateIds: Set<string>;
}

export const ExportImportView: React.FC = () => {
  const { activeNotes, folders, tags, assets, savedViews, reusableBlocks, openNote, refreshAll, notify } =
    useApp();

  const [scope, setScope] = useState<'single' | 'folder' | 'all'>('single');
  const [selectedNoteId, setSelectedNoteId] = useState<string>(activeNotes[0]?.id ?? '');
  const [selectedFolderId, setSelectedFolderId] = useState<string>(folders[0]?.id ?? '');

  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [conflictPolicy, setConflictPolicy] = useState<ConflictPolicy>('duplicate');
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const targetNotes = useMemo(() => {
    if (scope === 'single') {
      const target = activeNotes.find((n) => n.id === selectedNoteId) ?? activeNotes[0];
      return target ? [target] : [];
    }
    if (scope === 'folder' && selectedFolderId) {
      const allowed = getDescendantFolderIds(selectedFolderId, folders);
      return activeNotes.filter((n) => n.folderId && allowed.has(n.folderId));
    }
    return activeNotes;
  }, [scope, selectedNoteId, selectedFolderId, activeNotes, folders]);

  const targetAssets = useMemo(() => {
    const ids = new Set<string>();
    for (const n of targetNotes) {
      for (const aid of extractAssetIds(n.contentJson)) ids.add(aid);
    }
    return assets.filter((a) => ids.has(a.id));
  }, [targetNotes, assets]);

  const handleExportMarkdown = async (withAssetsZip: boolean) => {
    if (targetNotes.length === 0) {
      notify('書き出すノートがありません', 'warning');
      return;
    }
    const notesById = new Map(activeNotes.map((n) => [n.id, n]));
    const assetsById = new Map(assets.map((a) => [a.id, a]));

    if (!withAssetsZip && targetNotes.length === 1) {
      const note = targetNotes[0];
      const md = noteToMarkdown(note, { notesById, assetsById });
      triggerDownload(
        new Blob([md], { type: 'text/markdown;charset=utf-8' }),
        `${note.title || 'note'}.md`
      );
      notify('Markdown (.md) を書き出しました', 'success');
      return;
    }

    const zip = new JSZip();
    const assetUrlMap = new Map<string, string>();
    const assetsDir = zip.folder('assets');
    for (const a of targetAssets) {
      const safe = `${a.id.slice(0, 6)}_${a.fileName}`;
      assetsDir?.file(safe, a.blob);
      assetUrlMap.set(a.id, `assets/${safe}`);
    }
    for (const n of targetNotes) {
      const md = noteToMarkdown(n, { notesById, assetsById, assetUrlMap });
      zip.file(`${(n.title || '無題のノート').replace(/[/\\?%*:|"<>]/g, '_')}_${n.id.slice(0, 5)}.md`, md);
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    triggerDownload(blob, `notebase_markdown_${new Date().toISOString().slice(0, 10)}.zip`);
    notify('Markdown + 関連ファイルをZIPで書き出しました', 'success');
  };

  const handleExportHtml = async () => {
    if (targetNotes.length === 0) {
      notify('書き出すノートがありません', 'warning');
      return;
    }
    const note = targetNotes[0];
    const notesById = new Map(activeNotes.map((n) => [n.id, n]));
    const assetsById = new Map(assets.map((a) => [a.id, a]));
    const assetUrlMap = new Map<string, string>();

    for (const a of targetAssets) {
      if (a.mimeType.startsWith('image/')) {
        const dataUrl = await new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ''));
          r.readAsDataURL(a.blob);
        });
        assetUrlMap.set(a.id, dataUrl);
      }
    }

    const html = noteToHtml(note, { notesById, assetsById, assetUrlMap });
    triggerDownload(
      new Blob([html], { type: 'text/html;charset=utf-8' }),
      `${note.title || 'note'}.html`
    );
    notify('HTMLファイルを書き出しました', 'success');
  };

  const handleExportJson = async () => {
    const blob = await createJsonExportBlob({
      notes: targetNotes,
      folders,
      tags,
      assets: targetAssets,
      savedViews,
      reusableBlocks,
      includeAssetData: true,
    });
    triggerDownload(blob, `notebase_export_${new Date().toISOString().slice(0, 10)}.json`);
    notify('JSONファイルを書き出しました', 'success');
  };

  const handleExportZip = async () => {
    const blob = await createNotebaseZipBlob({
      notes: targetNotes,
      folders,
      tags,
      assets: targetAssets,
      savedViews,
      reusableBlocks,
      includeMarkdownAndHtml: true,
    });
    triggerDownload(blob, `notebase_archive_${new Date().toISOString().slice(0, 10)}.zip`);
    notify('NOTEBASE ZIPアーカイブを書き出しました', 'success');
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);

    try {
      const lower = file.name.toLowerCase();
      const existingIds = new Set(activeNotes.map((n) => n.id));
      const now = Date.now();

      if (lower.endsWith('.md') || lower.endsWith('.markdown') || lower.endsWith('.txt')) {
        const text = await file.text();
        const parsed = markdownToTiptapJson(text);
        const note: Note = {
          id: crypto.randomUUID(),
          title: parsed.title || file.name.replace(/\.[^.]+$/, ''),
          contentJson: parsed.contentJson,
          contentText: parsed.contentText,
          folderId: null,
          tags: [],
          favorite: false,
          createdAt: now,
          updatedAt: now,
          lastOpenedAt: now,
          deletedAt: null,
          sortOrder: now,
        };
        setPendingImport({
          sourceName: file.name,
          notes: [note],
          folders: [],
          tags: [],
          assets: [],
          duplicateIds: new Set(),
        });
      } else if (lower.endsWith('.html') || lower.endsWith('.htm')) {
        const html = await file.text();
        const parsed = htmlToTiptapJson(html);
        const note: Note = {
          id: crypto.randomUUID(),
          title: parsed.title || file.name.replace(/\.[^.]+$/, ''),
          contentJson: parsed.contentJson,
          contentText: parsed.contentText,
          folderId: null,
          tags: [],
          favorite: false,
          createdAt: now,
          updatedAt: now,
          lastOpenedAt: now,
          deletedAt: null,
          sortOrder: now,
        };
        setPendingImport({
          sourceName: file.name,
          notes: [note],
          folders: [],
          tags: [],
          assets: [],
          duplicateIds: new Set(),
        });
      } else if (lower.endsWith('.json')) {
        const raw = await file.text();
        let parsed: NotebaseJsonPayload;
        try {
          parsed = JSON.parse(raw) as NotebaseJsonPayload;
        } catch {
          throw new Error('JSONファイルの書式が正しくないため読み込めませんでした。');
        }
        if (parsed.format !== 'NOTEBASE_BACKUP_V1' || !Array.isArray(parsed.notes)) {
          throw new Error('NOTEBASE形式のJSONファイルではありません。');
        }
        const importedAssets: Asset[] = (parsed.assetsMeta ?? [])
          .filter((a) => Boolean(a.dataBase64))
          .map((a) => ({
            id: a.id,
            fileName: a.fileName,
            mimeType: a.mimeType,
            size: a.size,
            createdAt: a.createdAt,
            blob: base64ToBlob(a.dataBase64!, a.mimeType),
          }));
        const dups = new Set(
          parsed.notes.filter((n) => existingIds.has(n.id)).map((n) => n.id)
        );
        setPendingImport({
          sourceName: file.name,
          notes: parsed.notes,
          folders: parsed.folders ?? [],
          tags: parsed.tags ?? [],
          assets: importedAssets,
          duplicateIds: dups,
        });
      } else if (lower.endsWith('.zip')) {
        const { payload, assets: zipAssets } = await parseNotebaseZip(file);
        const dups = new Set(
          payload.notes.filter((n) => existingIds.has(n.id)).map((n) => n.id)
        );
        setPendingImport({
          sourceName: file.name,
          notes: payload.notes,
          folders: payload.folders ?? [],
          tags: payload.tags ?? [],
          assets: zipAssets,
          duplicateIds: dups,
        });
      } else {
        throw new Error(
          '対応していないファイル形式です。.md / .html / .json / NOTEBASE形式の .zip を選択してください。'
        );
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'ファイルの読み込みに失敗しました。');
    }
  };

  const commitImport = async () => {
    if (!pendingImport) return;
    setImporting(true);
    try {
      await db.transaction(
        'rw',
        [db.notes, db.folders, db.tags, db.assets],
        async () => {
          for (const f of pendingImport.folders) {
            const exists = await db.folders.get(f.id);
            if (!exists) await db.folders.put(f);
          }
          for (const t of pendingImport.tags) {
            const exists = await db.tags.get(t.id);
            if (!exists) await db.tags.put(t);
          }
          for (const a of pendingImport.assets) {
            const exists = await db.assets.get(a.id);
            if (!exists) await db.assets.put(a);
          }
          for (const n of pendingImport.notes) {
            const isDup = pendingImport.duplicateIds.has(n.id);
            if (isDup && conflictPolicy === 'skip') continue;
            if (isDup && conflictPolicy === 'duplicate') {
              await db.notes.put({
                ...n,
                id: crypto.randomUUID(),
                title: `${n.title || '無題のノート'} (インポート)`,
                updatedAt: Date.now(),
              });
            } else {
              await db.notes.put({ ...n, deletedAt: null });
            }
          }
        }
      );
      await refreshAll();
      notify(`${pendingImport.notes.length}件のノートを読み込みました`, 'success');
      setPendingImport(null);
    } catch (err) {
      setImportError(
        `インポート中にエラーが発生したため、安全に中断しました（既存データは保護されています）。${
          err instanceof Error ? err.message : ''
        }`
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-8 py-6">
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-xl font-bold">エクスポート・インポート</h1>
          <p className="text-xs text-[var(--md-on-surface-variant)] mt-1">
            特定の形式に閉じ込めず、Markdown / HTML / PDF / JSON / ZIP で自由に書き出し・読み込みできます
          </p>
        </div>

        {/* Export Section */}
        <section className="p-5 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] space-y-5">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Download className="w-4 h-4 text-[var(--md-primary)]" />
            <span>エクスポート（書き出し）</span>
          </h2>

          <div className="space-y-3">
            <MdSegmentedButton
              ariaLabel="書き出し対象"
              value={scope}
              onChange={setScope}
              options={[
                { value: 'single', label: '1つのノート' },
                { value: 'folder', label: 'フォルダ全体' },
                { value: 'all', label: `すべてのノート (${activeNotes.length})` },
              ]}
            />

            {scope === 'single' && (
              <select
                aria-label="書き出すノート"
                value={selectedNoteId}
                onChange={(e) => setSelectedNoteId(e.target.value)}
                className="w-full max-w-md rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-sm"
              >
                {activeNotes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title || '無題のノート'}
                  </option>
                ))}
              </select>
            )}

            {scope === 'folder' && (
              <select
                aria-label="書き出すフォルダ"
                value={selectedFolderId}
                onChange={(e) => setSelectedFolderId(e.target.value)}
                className="w-full max-w-md rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-sm"
              >
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleExportMarkdown(false)}
              className="p-4 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] hover:border-[var(--md-primary)] bg-[var(--md-surface-low)] text-left cursor-pointer space-y-1"
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <FileText className="w-4 h-4 text-[var(--md-primary)]" />
                <span>Markdown (.md)</span>
              </div>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                他アプリでも開ける汎用テキスト形式
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleExportMarkdown(true)}
              className="p-4 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] hover:border-[var(--md-primary)] bg-[var(--md-surface-low)] text-left cursor-pointer space-y-1"
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <FileArchive className="w-4 h-4 text-[var(--md-primary)]" />
                <span>Markdown + 画像ZIP</span>
              </div>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                画像・添付ファイルを同梱して出力
              </p>
            </button>

            <button
              type="button"
              onClick={handleExportHtml}
              className="p-4 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] hover:border-[var(--md-primary)] bg-[var(--md-surface-low)] text-left cursor-pointer space-y-1"
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <FileCode className="w-4 h-4 text-[var(--md-primary)]" />
                <span>HTML (.html)</span>
              </div>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                ブラウザでそのまま綺麗に閲覧可能
              </p>
            </button>

            <button
              type="button"
              onClick={async () => {
                if (targetNotes[0]) {
                  await openNote(targetNotes[0].id);
                  setTimeout(() => window.print(), 250);
                }
              }}
              className="p-4 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] hover:border-[var(--md-primary)] bg-[var(--md-surface-low)] text-left cursor-pointer space-y-1"
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Printer className="w-4 h-4 text-[var(--md-primary)]" />
                <span>印刷 / PDF保存</span>
              </div>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                印刷用レイアウトでPDF保存
              </p>
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="p-4 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] hover:border-[var(--md-primary)] bg-[var(--md-surface-low)] text-left cursor-pointer space-y-1"
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <FileCode className="w-4 h-4 text-[var(--md-tertiary)]" />
                <span>NOTEBASE JSON</span>
              </div>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                ブロック構造・メタデータを完全保存
              </p>
            </button>

            <button
              type="button"
              onClick={handleExportZip}
              className="p-4 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] hover:border-[var(--md-primary)] bg-[var(--md-surface-low)] text-left cursor-pointer space-y-1"
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <FileArchive className="w-4 h-4 text-[var(--md-tertiary)]" />
                <span>NOTEBASE ZIP</span>
              </div>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                全ノート・画像・MD・HTML一括パッケージ
              </p>
            </button>
          </div>
        </section>

        {/* Import Section */}
        <section className="p-5 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Upload className="w-4 h-4 text-[var(--md-primary)]" />
            <span>インポート（読み込み）</span>
          </h2>
          <p className="text-xs text-[var(--md-on-surface-variant)]">
            Markdown (.md)、HTML (.html)、NOTEBASE JSON (.json)、NOTEBASE ZIP (.zip) に対応しています。読み込み前にプレビューと重複時の処理を確認できます。
          </p>

          {importError && (
            <div className="p-3 rounded-[var(--nb-radius-md)] bg-[var(--md-error-container)] text-[var(--md-on-error-container)] text-xs">
              {importError}
            </div>
          )}

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".md,.markdown,.txt,.html,.htm,.json,.zip"
              onChange={handleFileSelected}
              className="hidden"
            />
            <MdButton
              variant="tonal"
              icon={<Upload className="w-4 h-4" />}
              onClick={() => fileInputRef.current?.click()}
            >
              ファイルを選択して内容を確認
            </MdButton>
          </div>
        </section>
      </div>

      {/* Pre-Import Preview & Conflict Dialog */}
      <MdDialog
        open={Boolean(pendingImport)}
        onClose={() => setPendingImport(null)}
        title="インポート内容の確認"
        subtitle={pendingImport?.sourceName}
        maxWidthClass="max-w-lg"
        footer={
          <>
            <MdButton variant="text" onClick={() => setPendingImport(null)}>
              キャンセル
            </MdButton>
            <MdButton variant="filled" disabled={importing} onClick={commitImport}>
              {importing ? '読み込み中...' : 'インポートを実行'}
            </MdButton>
          </>
        }
      >
        {pendingImport && (
          <div className="space-y-4 text-sm">
            <div className="p-3 rounded-[var(--nb-radius-md)] bg-[var(--md-surface-low)] border border-[var(--md-outline-variant)] text-xs space-y-1 tabular-nums">
              <div>ノート: {pendingImport.notes.length}件</div>
              <div>フォルダ: {pendingImport.folders.length}件</div>
              <div>タグ: {pendingImport.tags.length}件</div>
              <div>画像・添付ファイル: {pendingImport.assets.length}件</div>
            </div>

            {pendingImport.duplicateIds.size > 0 && (
              <div className="p-3 rounded-[var(--nb-radius-md)] bg-[var(--md-warning-container)]/40 border border-[var(--md-outline-variant)] space-y-2 text-xs">
                <div className="font-semibold">
                  既存のノートとIDが重複している項目が {pendingImport.duplicateIds.size}件あります
                </div>
                <div className="space-y-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="conflict"
                      checked={conflictPolicy === 'duplicate'}
                      onChange={() => setConflictPolicy('duplicate')}
                    />
                    <span>別ノートとして複製追加（既存データを残す・推奨）</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="conflict"
                      checked={conflictPolicy === 'overwrite'}
                      onChange={() => setConflictPolicy('overwrite')}
                    />
                    <span>既存のノートを上書きする</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="conflict"
                      checked={conflictPolicy === 'skip'}
                      onChange={() => setConflictPolicy('skip')}
                    />
                    <span>重複するノートはスキップする</span>
                  </label>
                </div>
              </div>
            )}

            <div className="max-h-48 overflow-y-auto border border-[var(--md-outline-variant)] rounded-[var(--nb-radius-md)] divide-y divide-[var(--md-outline-variant)]">
              {pendingImport.notes.slice(0, 20).map((n) => (
                <div key={n.id} className="px-3 py-2 text-xs">
                  <div className="font-medium truncate">{n.title || '無題のノート'}</div>
                  <div className="text-[var(--md-on-surface-variant)] truncate">
                    {n.contentText.slice(0, 60) || '本文なし'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </MdDialog>
    </div>
  );
};
