import React, { useEffect, useRef, useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Download,
  Eye,
  FileText,
  GripVertical,
  ImageOff,
  Maximize2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { db } from '../../db/database';
import { useApp } from '../../store/AppContext';
import { formatBytes } from '../../utils/formatters';
import type { Asset } from '../../types/models';

export const ImageBlockView: React.FC<NodeViewProps> = ({
  node,
  updateAttributes,
  deleteNode,
  selected,
}) => {
  const { handleUploadAsset, notify } = useApp();
  const assetId = String(node.attrs.assetId || '');
  const width = Number(node.attrs.width || 100);
  const align = (node.attrs.align as 'left' | 'center' | 'right') || 'center';
  const caption = String(node.attrs.caption || '');

  const [url, setUrl] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let activeUrl: string | null = null;
    let cancelled = false;
    setLoadFailed(false);

    if (!assetId) {
      setLoadFailed(true);
      setUrl(null);
      return;
    }

    db.assets
      .get(assetId)
      .then((asset) => {
        if (cancelled) return;
        if (!asset || !asset.blob) {
          setLoadFailed(true);
          setUrl(null);
          return;
        }
        activeUrl = URL.createObjectURL(asset.blob);
        setUrl(activeUrl);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });

    return () => {
      cancelled = true;
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, [assetId]);

  const handleReplace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const asset = await handleUploadAsset(file, file.name);
      updateAttributes({ assetId: asset.id });
      notify('画像を差し替えました', 'success');
    } catch {
      // handled in handleUploadAsset
    }
    e.target.value = '';
  };

  const alignClass =
    align === 'left' ? 'items-start' : align === 'right' ? 'items-end' : 'items-center';

  return (
    <NodeViewWrapper className={`my-4 flex flex-col ${alignClass}`}>
      <div
        style={{ width: `${width}%`, maxWidth: '100%' }}
        className={`group relative rounded-[var(--nb-radius-md)] border bg-[var(--md-surface-low)] p-2 transition-colors ${
          selected
            ? 'border-[var(--md-primary)] ring-1 ring-[var(--md-primary)]'
            : 'border-[var(--md-outline-variant)]'
        }`}
      >
        {/* Control Bar */}
        <div
          contentEditable={false}
          className="flex flex-wrap items-center justify-between gap-1.5 mb-2 px-1 text-xs text-[var(--md-on-surface-variant)]"
        >
          <div className="flex items-center gap-1">
            <span data-drag-handle className="cursor-grab p-1" title="ドラッグして移動">
              <GripVertical className="w-3.5 h-3.5" />
            </span>
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'left' })}
              aria-label="画像を左寄せ"
              className={`p-1 rounded cursor-pointer ${
                align === 'left'
                  ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                  : 'hover:bg-[var(--md-surface-container)]'
              }`}
            >
              <AlignLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'center' })}
              aria-label="画像を中央寄せ"
              className={`p-1 rounded cursor-pointer ${
                align === 'center'
                  ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                  : 'hover:bg-[var(--md-surface-container)]'
              }`}
            >
              <AlignCenter className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'right' })}
              aria-label="画像を右寄せ"
              className={`p-1 rounded cursor-pointer ${
                align === 'right'
                  ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                  : 'hover:bg-[var(--md-surface-container)]'
              }`}
            >
              <AlignRight className="w-3.5 h-3.5" />
            </button>
            <select
              value={width}
              onChange={(e) => updateAttributes({ width: Number(e.target.value) })}
              aria-label="画像の幅"
              className="ml-1 bg-[var(--md-surface)] border border-[var(--md-outline-variant)] rounded px-1.5 py-0.5 text-xs cursor-pointer"
            >
              <option value={35}>幅 35%</option>
              <option value={50}>幅 50%</option>
              <option value={75}>幅 75%</option>
              <option value={100}>幅 100%</option>
            </select>
          </div>
          <div className="flex items-center gap-1">
            {url && (
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                aria-label="画像を拡大表示"
                className="p-1 rounded hover:bg-[var(--md-surface-container)] cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="画像を差し替え"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-[var(--md-surface-container)] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>差し替え</span>
            </button>
            <button
              type="button"
              onClick={deleteNode}
              aria-label="画像を削除"
              className="p-1 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleReplace}
            className="hidden"
          />
        </div>

        {loadFailed || !url ? (
          <div className="flex flex-col items-center justify-center py-8 px-4 rounded-[var(--nb-radius-sm)] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] text-xs gap-2">
            <ImageOff className="w-6 h-6 opacity-60" />
            <span>画像を読み込めませんでした。差し替えるか削除してください。</span>
          </div>
        ) : (
          <img
            src={url}
            alt={caption || 'ノート内画像'}
            onError={() => setLoadFailed(true)}
            onClick={() => setPreviewOpen(true)}
            className="w-full h-auto max-h-[540px] object-contain rounded-[var(--nb-radius-sm)] cursor-zoom-in"
          />
        )}

        <input
          type="text"
          value={caption}
          onChange={(e) => updateAttributes({ caption: e.target.value })}
          placeholder="キャプションを入力（任意）"
          aria-label="画像キャプション"
          className="mt-2 w-full bg-transparent text-center text-xs text-[var(--md-on-surface-variant)] focus:outline-none focus:text-[var(--md-on-surface)]"
        />
      </div>

      {previewOpen && url && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setPreviewOpen(false)}
          role="dialog"
          aria-label="画像プレビュー"
        >
          <img
            src={url}
            alt={caption || '画像プレビュー'}
            className="max-w-[94vw] max-h-[90vh] object-contain rounded-lg shadow-2xl"
          />
        </div>
      )}
    </NodeViewWrapper>
  );
};

export const AttachmentBlockView: React.FC<NodeViewProps> = ({
  node,
  updateAttributes,
  deleteNode,
  selected,
}) => {
  const { handleUploadAsset, notify } = useApp();
  const assetId = String(node.attrs.assetId || '');
  const fileName = String(node.attrs.fileName || '添付ファイル');
  const mimeType = String(node.attrs.mimeType || 'application/octet-stream');
  const size = Number(node.attrs.size || 0);

  const [asset, setAsset] = useState<Asset | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!assetId) return;
    db.assets.get(assetId).then((a) => setAsset(a ?? null));
  }, [assetId]);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  const handleDownload = async () => {
    const target = asset ?? (await db.assets.get(assetId));
    if (!target) {
      notify('添付ファイルのデータが見つかりません', 'error');
      return;
    }
    const url = URL.createObjectURL(target.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = target.fileName || fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handlePreviewPdf = async () => {
    const target = asset ?? (await db.assets.get(assetId));
    if (!target) {
      notify('PDFデータが見つかりません', 'error');
      return;
    }
    const url = URL.createObjectURL(target.blob);
    setPdfPreviewUrl(url);
  };

  const handleReattach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const saved = await handleUploadAsset(file, file.name);
    updateAttributes({
      assetId: saved.id,
      fileName: saved.fileName,
      mimeType: saved.mimeType,
      size: saved.size,
    });
    notify('ファイルを再添付しました', 'success');
    e.target.value = '';
  };

  const isPdf = mimeType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf');
  const ext = fileName.includes('.') ? fileName.split('.').pop()?.toUpperCase() : 'FILE';

  return (
    <NodeViewWrapper className="my-3">
      <div
        contentEditable={false}
        className={`flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[var(--nb-radius-md)] border bg-[var(--md-surface-low)] ${
          selected
            ? 'border-[var(--md-primary)] ring-1 ring-[var(--md-primary)]'
            : 'border-[var(--md-outline-variant)]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span data-drag-handle className="cursor-grab text-[var(--md-on-surface-variant)]">
            <GripVertical className="w-4 h-4" />
          </span>
          <div className="w-10 h-10 rounded-[var(--nb-radius-sm)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-[var(--md-on-surface)] truncate">
              {fileName}
            </div>
            <div className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
              {ext} · {formatBytes(size)}
              {!asset && assetId ? ' · 読み込み中または未検出' : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {isPdf && (
            <button
              type="button"
              onClick={handlePreviewPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nb-radius-sm)] bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-high)] text-xs font-medium cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>プレビュー</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nb-radius-sm)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs font-medium cursor-pointer hover:brightness-95"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ダウンロード</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="ファイルを再添付"
            className="p-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={deleteNode}
            aria-label="添付ファイルを削除"
            className="p-2 rounded-[var(--nb-radius-sm)] hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] text-[var(--md-on-surface-variant)] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <input ref={fileInputRef} type="file" onChange={handleReattach} className="hidden" />
        </div>
      </div>

      {pdfPreviewUrl && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/75 p-4"
          role="dialog"
          aria-label={`PDFプレビュー: ${fileName}`}
        >
          <div className="flex items-center justify-between bg-[var(--md-surface)] px-4 py-3 rounded-t-[var(--nb-radius-md)]">
            <span className="font-semibold text-sm truncate">{fileName}</span>
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(pdfPreviewUrl);
                setPdfPreviewUrl(null);
              }}
              className="px-3 py-1.5 rounded-[var(--nb-radius-sm)] bg-[var(--md-surface-container)] text-xs font-medium cursor-pointer"
            >
              閉じる
            </button>
          </div>
          <iframe
            src={pdfPreviewUrl}
            title={fileName}
            className="w-full flex-1 bg-white rounded-b-[var(--nb-radius-md)] border-0"
          />
        </div>
      )}
    </NodeViewWrapper>
  );
};
