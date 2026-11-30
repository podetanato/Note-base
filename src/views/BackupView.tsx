import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileArchive,
  HardDrive,
  History,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { MdButton, MdDialog, MdProgressBar } from '../components/md3';
import { db, getStorageStatus, requestPersistentStorage } from '../db/database';
import { useApp } from '../store/AppContext';
import type { Asset, NoteHistory } from '../types/models';
import {
  base64ToBlob,
  createJsonExportBlob,
  createNotebaseZipBlob,
  parseNotebaseZip,
  triggerDownload,
  type NotebaseJsonPayload,
} from '../utils/backupZip';
import { formatBytes, formatDateTime } from '../utils/formatters';

export const BackupView: React.FC = () => {
  const {
    notes,
    folders,
    tags,
    assets,
    savedViews,
    reusableBlocks,
    settings,
    updateSettings,
    refreshAll,
    notify,
  } = useApp();

  const [storageInfo, setStorageInfo] = useState<{
    supported: boolean;
    persisted: boolean;
    usageBytes: number | null;
    quotaBytes: number | null;
  }>({ supported: true, persisted: false, usageBytes: null, quotaBytes: null });

  const [recentHistories, setRecentHistories] = useState<NoteHistory[]>([]);
  const [restoreConfirm, setRestoreConfirm] = useState<{
    fileName: string;
    payload: NotebaseJsonPayload;
    assets: Asset[];
  } | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getStorageStatus().then(setStorageInfo);
    db.noteHistories.orderBy('createdAt').reverse().limit(10).toArray().then(setRecentHistories);
  }, [notes.length]);

  const handleJsonBackup = async () => {
    const histories = await db.noteHistories.toArray();
    const blob = await createJsonExportBlob({
      notes,
      folders,
      tags,
      assets,
      savedViews,
      reusableBlocks,
      histories,
      settings,
      includeAssetData: true,
    });
    triggerDownload(blob, `notebase_full_backup_${new Date().toISOString().slice(0, 10)}.json`);
    await updateSettings({ lastBackupAt: Date.now() });
    notify('JSONバックアップファイルを書き出しました', 'success');
  };

  const handleZipBackup = async () => {
    const histories = await db.noteHistories.toArray();
    const blob = await createNotebaseZipBlob({
      notes,
      folders,
      tags,
      assets,
      savedViews,
      reusableBlocks,
      histories,
      settings,
      includeMarkdownAndHtml: true,
    });
    triggerDownload(blob, `notebase_full_backup_${new Date().toISOString().slice(0, 10)}.zip`);
    await updateSettings({ lastBackupAt: Date.now() });
    notify('ZIPバックアップファイルを書き出しました', 'success');
  };

  const handleSelectBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoreError(null);

    try {
      if (file.name.toLowerCase().endsWith('.zip')) {
        const { payload, assets: zipAssets } = await parseNotebaseZip(file);
        setRestoreConfirm({ fileName: file.name, payload, assets: zipAssets });
      } else if (file.name.toLowerCase().endsWith('.json')) {
        const text = await file.text();
        const payload = JSON.parse(text) as NotebaseJsonPayload;
        if (payload.format !== 'NOTEBASE_BACKUP_V1' || !Array.isArray(payload.notes)) {
          throw new Error('有効なNOTEBASEバックアップファイルではありません。');
        }
        const restoredAssets: Asset[] = (payload.assetsMeta ?? [])
          .filter((a) => Boolean(a.dataBase64))
          .map((a) => ({
            id: a.id,
            fileName: a.fileName,
            mimeType: a.mimeType,
            size: a.size,
            createdAt: a.createdAt,
            blob: base64ToBlob(a.dataBase64!, a.mimeType),
          }));
        setRestoreConfirm({ fileName: file.name, payload, assets: restoredAssets });
      } else {
        throw new Error('JSON または NOTEBASE ZIP 形式のバックアップファイルを選択してください。');
      }
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'バックアップファイルの解析に失敗しました。');
    }
  };

  const executeRestore = async () => {
    if (!restoreConfirm) return;
    try {
      // Save pre-restore safety backup to download so accidental overwrite can be undone
      if (notes.length > 0) {
        const safetyBlob = await createJsonExportBlob({
          notes,
          folders,
          tags,
          assets,
          savedViews,
          reusableBlocks,
          settings,
          includeAssetData: true,
        });
        triggerDownload(
          safetyBlob,
          `notebase_pre_restore_safety_${new Date().toISOString().slice(0, 10)}.json`
        );
      }

      const { payload, assets: restoredAssets } = restoreConfirm;
      await db.transaction(
        'rw',
        [db.notes, db.folders, db.tags, db.assets, db.savedViews, db.reusableBlocks, db.noteHistories],
        async () => {
          await Promise.all([
            db.notes.clear(),
            db.folders.clear(),
            db.tags.clear(),
            db.assets.clear(),
            db.savedViews.clear(),
            db.reusableBlocks.clear(),
            db.noteHistories.clear(),
          ]);
          if (payload.notes?.length) await db.notes.bulkPut(payload.notes);
          if (payload.folders?.length) await db.folders.bulkPut(payload.folders);
          if (payload.tags?.length) await db.tags.bulkPut(payload.tags);
          if (restoredAssets.length) await db.assets.bulkPut(restoredAssets);
          if (payload.savedViews?.length) await db.savedViews.bulkPut(payload.savedViews);
          if (payload.reusableBlocks?.length) await db.reusableBlocks.bulkPut(payload.reusableBlocks);
          if (payload.histories?.length) await db.noteHistories.bulkPut(payload.histories);
        }
      );

      await refreshAll();
      setRestoreConfirm(null);
      notify('バックアップからデータを復元しました', 'success');
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : '復元に失敗しました。既存データは可能な限り維持されています。'
      );
      setRestoreConfirm(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-8 py-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold">バックアップと復元</h1>
          <p className="text-xs text-[var(--md-on-surface-variant)] mt-1">
            ブラウザ内保存の限界に備え、ご自身の端末へ明示的にバックアップファイルを保存できます
          </p>
        </div>

        {/* Storage Status & Persistent Storage */}
        <section className="p-5 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[var(--md-primary)]" />
              <span>現在の保存状態</span>
            </h2>
            <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
              最終外部バックアップ:{' '}
              {settings.lastBackupAt ? formatDateTime(settings.lastBackupAt) : '未実施'}
            </span>
          </div>

          {storageInfo.usageBytes !== null && storageInfo.quotaBytes !== null && (
            <MdProgressBar
              value={storageInfo.usageBytes}
              max={storageInfo.quotaBytes}
              label={`使用中: ${formatBytes(storageInfo.usageBytes)} / 利用可能目安: ${formatBytes(
                storageInfo.quotaBytes
              )}`}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[var(--nb-radius-md)] bg-[var(--md-surface-low)] border border-[var(--md-outline-variant)] text-xs">
            <div className="space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[var(--md-primary)]" />
                <span>
                  ブラウザ永続ストレージ保護:{' '}
                  {storageInfo.persisted ? '有効（ブラウザに自動消去されにくい設定）' : '標準'}
                </span>
              </div>
              <p className="text-[var(--md-on-surface-variant)]">
                ※ 永続ストレージを有効にしても、ブラウザデータの完全消去や端末故障からの保護は保証されません。定期的な外部ファイル保存をおすすめします。
              </p>
            </div>
            {!storageInfo.persisted && storageInfo.supported && (
              <MdButton
                variant="tonal"
                size="sm"
                onClick={async () => {
                  const granted = await requestPersistentStorage();
                  const next = await getStorageStatus();
                  setStorageInfo(next);
                  notify(
                    granted
                      ? '永続ストレージ保護を有効化しました'
                      : 'ブラウザの設定により標準モードのままとなりました',
                    granted ? 'success' : 'info'
                  );
                }}
              >
                保護をリクエスト
              </MdButton>
            )}
          </div>
        </section>

        {/* Manual Backup Actions */}
        <section className="p-5 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Download className="w-4 h-4 text-[var(--md-primary)]" />
            <span>手動バックアップを作成（端末へダウンロード）</span>
          </h2>
          <p className="text-xs text-[var(--md-on-surface-variant)]">
            セキュリティとブラウザ制限のため、あなたの操作なしにPCやスマホへファイルが自動保存されることはありません。下のボタンを押して保存してください。
          </p>
          <div className="flex flex-wrap gap-3">
            <MdButton
              variant="filled"
              icon={<Download className="w-4 h-4" />}
              onClick={handleJsonBackup}
            >
              JSONバックアップを保存
            </MdButton>
            <MdButton
              variant="tonal"
              icon={<FileArchive className="w-4 h-4" />}
              onClick={handleZipBackup}
            >
              ZIPバックアップを保存（画像・MD含む）
            </MdButton>
          </div>
        </section>

        {/* Restore from File */}
        <section className="p-5 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Upload className="w-4 h-4 text-[var(--md-primary)]" />
            <span>バックアップファイルから復元</span>
          </h2>
          {restoreError && (
            <div className="p-3 rounded-[var(--nb-radius-md)] bg-[var(--md-error-container)] text-[var(--md-on-error-container)] text-xs">
              {restoreError}
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".json,.zip"
            onChange={handleSelectBackupFile}
            className="hidden"
          />
          <MdButton
            variant="outlined"
            icon={<Upload className="w-4 h-4" />}
            onClick={() => fileRef.current?.click()}
          >
            バックアップファイル (.json / .zip) を選択
          </MdButton>
        </section>

        {/* Local History Snapshots */}
        <section className="p-5 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2">
            <History className="w-4 h-4 text-[var(--md-secondary)]" />
            <span>ブラウザ内の自動履歴スナップショット（直近10件）</span>
          </h2>
          {recentHistories.length === 0 ? (
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              履歴スナップショットはまだありません。ノートを編集すると自動的に記録されます。
            </p>
          ) : (
            <div className="divide-y divide-[var(--md-outline-variant)] border border-[var(--md-outline-variant)] rounded-[var(--nb-radius-md)]">
              {recentHistories.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold">{h.titleSnapshot || '無題のノート'}</span>
                    <span className="text-[var(--md-on-surface-variant)] ml-2">
                      {h.description}
                    </span>
                  </div>
                  <span className="text-[var(--md-on-surface-variant)] tabular-nums shrink-0">
                    {formatDateTime(h.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Restore Confirmation Dialog */}
      <MdDialog
        open={Boolean(restoreConfirm)}
        onClose={() => setRestoreConfirm(null)}
        title="バックアップから復元しますか？"
        maxWidthClass="max-w-md"
        footer={
          <>
            <MdButton variant="text" onClick={() => setRestoreConfirm(null)}>
              キャンセル
            </MdButton>
            <MdButton variant="danger" onClick={executeRestore}>
              現在のデータを置き換えて復元
            </MdButton>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <div className="flex items-start gap-2.5 p-3 rounded-[var(--nb-radius-md)] bg-[var(--md-error-container)]/50 text-xs">
            <AlertTriangle className="w-4 h-4 text-[var(--md-error)] shrink-0 mt-0.5" />
            <p>
              <strong>注意：</strong>
              復元を実行すると、現在のすべてのノート・フォルダ・タグがバックアップ時点の内容に上書きされます。念のため、復元実行の直前に現在の状態をJSONファイルとして自動書き出しします。
            </p>
          </div>
          {restoreConfirm && (
            <div className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
              対象ファイル: {restoreConfirm.fileName}（ノート {restoreConfirm.payload.notes.length}件）
            </div>
          )}
        </div>
      </MdDialog>
    </div>
  );
};
