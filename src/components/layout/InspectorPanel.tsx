import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  FileText,
  History,
  Info,
  Layers,
  Link2,
  ListTree,
  Paperclip,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '../../db/database';
import { useApp } from '../../store/AppContext';
import type { InspectorTab, Note, NoteHistory } from '../../types/models';
import {
  computeBacklinks,
  countContentStats,
  extractAssetIds,
  extractHeadings,
  extractLinkedNoteIds,
  extractPlainText,
} from '../../utils/noteAnalysis';
import { formatBytes, formatDateTime } from '../../utils/formatters';
import { MdBottomSheet, MdButton, MdDialog, MdIconButton } from '../md3';

export const InspectorPanel: React.FC<{ note: Note | null }> = ({ note }) => {
  const {
    settings,
    activeNotes,
    folders,
    tags,
    assets,
    reusableBlocks,
    inspectorOpen,
    inspectorTab,
    setInspectorOpen,
    setInspectorTab,
    setScrollToHeadingId,
    openNote,
    handleRestoreHistory,
    handleDeleteReusableBlock,
    notify,
  } = useApp();

  const [histories, setHistories] = useState<NoteHistory[]>([]);
  const [previewHistory, setPreviewHistory] = useState<NoteHistory | null>(null);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!note || !inspectorOpen || inspectorTab !== 'history') return;
    db.noteHistories
      .where('noteId')
      .equals(note.id)
      .reverse()
      .sortBy('createdAt')
      .then((list) => setHistories(list.reverse()));
  }, [note?.id, note?.updatedAt, inspectorOpen, inspectorTab]);

  const headings = useMemo(() => (note ? extractHeadings(note.contentJson) : []), [note]);
  const stats = useMemo(
    () => (note ? countContentStats(note.contentText) : { chars: 0, charsNoSpaces: 0, words: 0 }),
    [note]
  );
  const outgoingIds = useMemo(
    () => (note ? extractLinkedNoteIds(note.contentJson) : []),
    [note]
  );
  const outgoingNotes = useMemo(
    () =>
      outgoingIds
        .map((id) => activeNotes.find((n) => n.id === id))
        .filter((n): n is Note => Boolean(n)),
    [outgoingIds, activeNotes]
  );
  const backlinks = useMemo(
    () => (note && settings.features.backlinks ? computeBacklinks(note.id, activeNotes) : []),
    [note, activeNotes, settings.features.backlinks]
  );
  const noteAssets = useMemo(() => {
    if (!note) return [];
    const ids = new Set(extractAssetIds(note.contentJson));
    return assets.filter((a) => ids.has(a.id));
  }, [note, assets]);

  if (!inspectorOpen || !note) return null;

  const tabs: Array<{ id: InspectorTab; label: string; icon: React.ReactNode }> = [
    { id: 'toc', label: '目次', icon: <ListTree className="w-3.5 h-3.5" /> },
    { id: 'info', label: '情報', icon: <Info className="w-3.5 h-3.5" /> },
    { id: 'links', label: 'リンク', icon: <Link2 className="w-3.5 h-3.5" /> },
    ...(settings.features.versionHistory
      ? [{ id: 'history' as const, label: '履歴', icon: <History className="w-3.5 h-3.5" /> }]
      : []),
    { id: 'attachments', label: '添付', icon: <Paperclip className="w-3.5 h-3.5" /> },
    ...(settings.features.reusableBlocks
      ? [{ id: 'reusable' as const, label: '再利用', icon: <Layers className="w-3.5 h-3.5" /> }]
      : []),
  ];

  const folderName = note.folderId
    ? folders.find((f) => f.id === note.folderId)?.name ?? '不明'
    : 'なし';
  const tagNames = note.tags
    .map((tid) => tags.find((t) => t.id === tid)?.name)
    .filter(Boolean);

  const panelInner = (
    <div className="flex flex-col h-full">
      {/* Tab Strip */}
      <div className="flex items-center gap-1 overflow-x-auto px-2 py-2 border-b border-[var(--md-outline-variant)]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setInspectorTab(t.id)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--nb-radius-sm)] text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              inspectorTab === t.id
                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                : 'text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-sm">
        {inspectorTab === 'toc' && (
          <div className="space-y-1">
            {!settings.autoToc ? (
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                設定で自動目次がオフになっています。
              </p>
            ) : headings.length === 0 ? (
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                見出し1〜3を追加すると、ここに目次が自動生成されます。
              </p>
            ) : (
              headings.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setScrollToHeadingId(h.id)}
                  style={{ paddingLeft: `${(h.level - 1) * 14 + 8}px` }}
                  className="w-full text-left py-1.5 pr-2 rounded-[var(--nb-radius-sm)] text-xs text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container)] cursor-pointer truncate block"
                >
                  {h.text}
                </button>
              ))
            )}
          </div>
        )}

        {inspectorTab === 'info' && (
          <dl className="space-y-2.5 text-xs">
            {settings.infoFields.createdAt && (
              <div className="flex justify-between gap-2 py-1 border-b border-[var(--md-outline-variant)]">
                <dt className="text-[var(--md-on-surface-variant)]">作成日時</dt>
                <dd className="tabular-nums font-medium">{formatDateTime(note.createdAt)}</dd>
              </div>
            )}
            {settings.infoFields.updatedAt && (
              <div className="flex justify-between gap-2 py-1 border-b border-[var(--md-outline-variant)]">
                <dt className="text-[var(--md-on-surface-variant)]">最終更新</dt>
                <dd className="tabular-nums font-medium">{formatDateTime(note.updatedAt)}</dd>
              </div>
            )}
            {settings.infoFields.folder && (
              <div className="flex justify-between gap-2 py-1 border-b border-[var(--md-outline-variant)]">
                <dt className="text-[var(--md-on-surface-variant)]">フォルダ</dt>
                <dd className="font-medium">{folderName}</dd>
              </div>
            )}
            {settings.infoFields.tags && (
              <div className="flex justify-between gap-2 py-1 border-b border-[var(--md-outline-variant)]">
                <dt className="text-[var(--md-on-surface-variant)]">タグ</dt>
                <dd className="font-medium text-right">
                  {tagNames.length ? tagNames.join(' / ') : 'なし'}
                </dd>
              </div>
            )}
            {settings.infoFields.charCount && (
              <div className="flex justify-between gap-2 py-1 border-b border-[var(--md-outline-variant)]">
                <dt className="text-[var(--md-on-surface-variant)]">文字数</dt>
                <dd className="tabular-nums font-medium">
                  {stats.charsNoSpaces} 文字（空白込み {stats.chars}）
                </dd>
              </div>
            )}
            {settings.infoFields.wordCount && (
              <div className="flex justify-between gap-2 py-1 border-b border-[var(--md-outline-variant)]">
                <dt className="text-[var(--md-on-surface-variant)]">単語数</dt>
                <dd className="tabular-nums font-medium">{stats.words} 語</dd>
              </div>
            )}
            {settings.infoFields.attachmentCount && (
              <div className="flex justify-between gap-2 py-1 border-b border-[var(--md-outline-variant)]">
                <dt className="text-[var(--md-on-surface-variant)]">添付・画像数</dt>
                <dd className="tabular-nums font-medium">{noteAssets.length} 件</dd>
              </div>
            )}
            {settings.infoFields.linkCount && (
              <div className="flex justify-between gap-2 py-1 border-b border-[var(--md-outline-variant)]">
                <dt className="text-[var(--md-on-surface-variant)]">ノート間リンク</dt>
                <dd className="tabular-nums font-medium">
                  発信 {outgoingNotes.length} · 被参照 {backlinks.length}
                </dd>
              </div>
            )}
            {settings.infoFields.favorite && (
              <div className="flex justify-between gap-2 py-1">
                <dt className="text-[var(--md-on-surface-variant)]">お気に入り</dt>
                <dd className="font-medium">{note.favorite ? '登録済み' : '未登録'}</dd>
              </div>
            )}
          </dl>
        )}

        {inspectorTab === 'links' && (
          <div className="space-y-5">
            <div>
              <h4 className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-2">
                バックリンク（このノートを参照しているノート）
              </h4>
              {backlinks.length === 0 ? (
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  まだ他のノートから参照されていません。
                </p>
              ) : (
                <div className="space-y-2">
                  {backlinks.map((bl) => {
                    const srcFolder = bl.sourceNote.folderId
                      ? folders.find((f) => f.id === bl.sourceNote.folderId)?.name
                      : null;
                    return (
                      <button
                        key={bl.sourceNote.id}
                        type="button"
                        onClick={() => openNote(bl.sourceNote.id)}
                        className="w-full text-left p-2.5 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] hover:bg-[var(--md-surface-container)] cursor-pointer transition-colors"
                      >
                        <div className="text-xs font-semibold text-[var(--md-primary)] truncate">
                          {bl.sourceNote.title || '無題のノート'}
                        </div>
                        <div className="text-[11px] text-[var(--md-on-surface-variant)] mt-0.5 line-clamp-2">
                          {bl.snippet}
                        </div>
                        <div className="text-[11px] text-[var(--md-on-surface-variant)] mt-1 tabular-nums">
                          {srcFolder ? `${srcFolder} · ` : ''}
                          {formatDateTime(bl.sourceNote.updatedAt)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-2">
                リンク先ノート
              </h4>
              {outgoingNotes.length === 0 ? (
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  本文中のノートリンクはありません。
                </p>
              ) : (
                <div className="space-y-1.5">
                  {outgoingNotes.map((target) => (
                    <button
                      key={target.id}
                      type="button"
                      onClick={() => openNote(target.id)}
                      className="w-full text-left px-3 py-2 rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] hover:bg-[var(--md-surface-container)] text-xs font-medium cursor-pointer truncate"
                    >
                      {target.title || '無題のノート'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {inspectorTab === 'history' && (
          <div className="space-y-2">
            {histories.length === 0 ? (
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                まだ編集履歴はありません。編集や手動保存を行うと自動的にスナップショットが記録されます。
              </p>
            ) : (
              histories.map((h) => (
                <div
                  key={h.id}
                  className="p-2.5 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3 text-[var(--md-primary)]" />
                      {formatDateTime(h.createdAt)}
                    </span>
                    <button
                      type="button"
                      aria-label="履歴を削除"
                      onClick={async () => {
                        await db.noteHistories.delete(h.id);
                        setHistories((prev) => prev.filter((x) => x.id !== h.id));
                        notify('履歴を1件削除しました', 'info');
                      }}
                      className="p-1 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-[11px] text-[var(--md-on-surface-variant)]">
                    {h.description} · 「{h.titleSnapshot || '無題'}」
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <MdButton
                      variant="outlined"
                      size="sm"
                      onClick={() => setPreviewHistory(h)}
                    >
                      プレビュー・復元
                    </MdButton>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {inspectorTab === 'attachments' && (
          <div className="space-y-2">
            {noteAssets.length === 0 ? (
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                このノートに添付された画像・ファイルはありません。
              </p>
            ) : (
              noteAssets.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-[var(--md-primary)] shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{a.fileName}</div>
                      <div className="text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                        {formatBytes(a.size)}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {inspectorTab === 'reusable' && (
          <div className="space-y-2">
            {reusableBlocks.length === 0 ? (
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                登録された再利用ブロックはありません。エディタ下部の「再利用ブロックに登録」から保存できます。
              </p>
            ) : (
              reusableBlocks.map((rb) => (
                <div
                  key={rb.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{rb.name}</div>
                    <div className="text-[11px] text-[var(--md-on-surface-variant)] truncate">
                      {extractPlainText(rb.contentJson).slice(0, 60) || rb.type}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`${rb.name}を削除`}
                    onClick={() => handleDeleteReusableBlock(rb.id)}
                    className="p-1 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* History Preview & Restore Dialog */}
      <MdDialog
        open={Boolean(previewHistory)}
        onClose={() => setPreviewHistory(null)}
        title="履歴のプレビューと復元"
        subtitle={
          previewHistory
            ? `${formatDateTime(previewHistory.createdAt)} (${previewHistory.description})`
            : ''
        }
        maxWidthClass="max-w-xl"
        footer={
          <>
            <MdButton variant="text" onClick={() => setPreviewHistory(null)}>
              閉じる
            </MdButton>
            <MdButton
              variant="filled"
              icon={<RotateCcw className="w-4 h-4" />}
              onClick={async () => {
                if (!previewHistory) return;
                await handleRestoreHistory(note.id, previewHistory.id);
                setPreviewHistory(null);
              }}
            >
              このバージョンを復元
            </MdButton>
          </>
        }
      >
        {previewHistory && (
          <div className="space-y-3">
            <div className="text-base font-bold">
              {previewHistory.titleSnapshot || '無題のノート'}
            </div>
            <div className="p-3.5 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] text-sm whitespace-pre-wrap max-h-72 overflow-y-auto">
              {extractPlainText(previewHistory.contentSnapshot) || '（本文なし）'}
            </div>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              復元を実行しても、現在の内容は「復元前の自動バックアップ」として履歴に保存されるため失われません。
            </p>
          </div>
        )}
      </MdDialog>
    </div>
  );

  if (isDesktop) {
    return (
      <aside className="no-print flex flex-col w-[300px] shrink-0 h-full border-l border-[var(--md-outline-variant)] bg-[var(--md-surface-low)]">
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[var(--md-outline-variant)]">
          <span className="text-xs font-semibold text-[var(--md-on-surface-variant)]">
            インスペクタ
          </span>
          <MdIconButton
            label="詳細パネルを閉じる"
            size="sm"
            onClick={() => setInspectorOpen(false)}
          >
            <X className="w-4 h-4" />
          </MdIconButton>
        </div>
        <div className="flex-1 min-h-0">{panelInner}</div>
      </aside>
    );
  }

  return (
    <div className="no-print">
      <MdBottomSheet
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        title="目次・ノート詳細"
      >
        {panelInner}
      </MdBottomSheet>
    </div>
  );
};
