import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileText, Image as ImageIcon, Trash2 } from 'lucide-react';
import { MdButton, MdDialog } from '../components/md3';
import { db } from '../db/database';
import { useApp } from '../store/AppContext';
import { formatBytes, formatDateTime } from '../utils/formatters';
import { extractAssetIds } from '../utils/noteAnalysis';
import { triggerDownload } from '../utils/backupZip';

const AssetThumb: React.FC<{ assetId: string; mimeType: string; blob: Blob; fileName: string }> = ({
  mimeType,
  blob,
  fileName,
}) => {
  const [url, setUrl] = useState<string | null>(null);
  const isImage = mimeType.startsWith('image/');

  useEffect(() => {
    if (!isImage) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob, isImage]);

  if (isImage && url) {
    return (
      <img
        src={url}
        alt={fileName}
        className="w-12 h-12 rounded-[var(--nb-radius-sm)] object-cover border border-[var(--md-outline-variant)] shrink-0"
      />
    );
  }
  return (
    <div className="w-12 h-12 rounded-[var(--nb-radius-sm)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0">
      {isImage ? <ImageIcon className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
    </div>
  );
};

export const AssetsView: React.FC = () => {
  const { assets, notes, openNote, refreshAll, notify } = useApp();
  const [deleteConfirm, setDeleteConfirm] = useState<{
    id: string;
    fileName: string;
    refCount: number;
  } | null>(null);

  const assetRefs = useMemo(() => {
    const map = new Map<string, Array<{ id: string; title: string; trashed: boolean }>>();
    for (const n of notes) {
      for (const aid of extractAssetIds(n.contentJson)) {
        const list = map.get(aid) ?? [];
        list.push({ id: n.id, title: n.title || '無題のノート', trashed: n.deletedAt !== null });
        map.set(aid, list);
      }
    }
    return map;
  }, [notes]);

  const totalBytes = useMemo(() => assets.reduce((sum, a) => sum + a.size, 0), [assets]);

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">添付ファイル管理</h1>
            <p className="text-xs text-[var(--md-on-surface-variant)] mt-1 tabular-nums">
              合計 {assets.length}件 · {formatBytes(totalBytes)}（ブラウザ内 IndexedDB に保存）
            </p>
          </div>
        </div>

        {assets.length === 0 ? (
          <div className="p-8 text-center rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-sm text-[var(--md-on-surface-variant)]">
            画像や添付ファイルはまだ保存されていません。ノート編集画面から画像やPDFを追加するとここに一覧表示されます。
          </div>
        ) : (
          <div className="divide-y divide-[var(--md-outline-variant)] rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] overflow-hidden">
            {assets.map((asset) => {
              const refs = assetRefs.get(asset.id) ?? [];
              return (
                <div
                  key={asset.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <AssetThumb
                      assetId={asset.id}
                      mimeType={asset.mimeType}
                      blob={asset.blob}
                      fileName={asset.fileName}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{asset.fileName}</div>
                      <div className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
                        {formatBytes(asset.size)} · {formatDateTime(asset.createdAt)}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                        {refs.length === 0 ? (
                          <span className="text-[var(--md-warning)]">
                            どのノートからも参照されていません（未参照）
                          </span>
                        ) : (
                          refs.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                if (!r.trashed) openNote(r.id);
                              }}
                              className="text-[var(--md-primary)] hover:underline cursor-pointer"
                            >
                              {r.title}
                              {r.trashed ? '（ゴミ箱）' : ''}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <MdButton
                      variant="outlined"
                      size="sm"
                      icon={<Download className="w-3.5 h-3.5" />}
                      onClick={() => triggerDownload(asset.blob, asset.fileName)}
                    >
                      保存
                    </MdButton>
                    <button
                      type="button"
                      aria-label={`${asset.fileName}を削除`}
                      onClick={() =>
                        setDeleteConfirm({
                          id: asset.id,
                          fileName: asset.fileName,
                          refCount: refs.length,
                        })
                      }
                      className="p-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] text-[var(--md-on-surface-variant)] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <MdDialog
        open={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        title="ファイルを完全に削除しますか？"
        maxWidthClass="max-w-md"
        footer={
          <>
            <MdButton variant="text" onClick={() => setDeleteConfirm(null)}>
              キャンセル
            </MdButton>
            <MdButton
              variant="danger"
              onClick={async () => {
                if (!deleteConfirm) return;
                await db.assets.delete(deleteConfirm.id);
                await refreshAll();
                notify('ファイルを削除しました', 'info');
                setDeleteConfirm(null);
              }}
            >
              完全に削除
            </MdButton>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-[var(--md-on-surface-variant)]">
          「{deleteConfirm?.fileName}」を削除します。
          {deleteConfirm && deleteConfirm.refCount > 0
            ? `現在 ${deleteConfirm.refCount} 件のノートから参照されているため、削除するとそのノート内で表示できなくなります。`
            : 'この操作は元に戻せません。'}
        </p>
      </MdDialog>
    </div>
  );
};
