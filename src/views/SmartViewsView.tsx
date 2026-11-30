import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Sparkles, Trash2 } from 'lucide-react';
import { MdButton, MdDialog } from '../components/md3';
import { useApp } from '../store/AppContext';
import type { SavedView, SmartViewFilters, SortDirection, SortField } from '../types/models';
import { formatRelativeDate } from '../utils/formatters';
import { evaluateSmartView } from '../utils/smartViews';

export const SmartViewsView: React.FC = () => {
  const {
    savedViews,
    activeNotes,
    folders,
    tags,
    activeSmartViewId,
    navigateTo,
    openNote,
    handleSaveSmartView,
    handleDeleteSmartView,
  } = useApp();

  const [editingView, setEditingView] = useState<SavedView | null>(null);

  const selectedView = useMemo(
    () => savedViews.find((v) => v.id === activeSmartViewId) ?? savedViews[0] ?? null,
    [savedViews, activeSmartViewId]
  );

  const matchedNotes = useMemo(
    () => (selectedView ? evaluateSmartView(activeNotes, folders, selectedView) : []),
    [selectedView, activeNotes, folders]
  );

  const startNewView = () => {
    const now = Date.now();
    setEditingView({
      id: crypto.randomUUID(),
      name: '新しいスマートビュー',
      filters: {
        updatedWithinDays: null,
        notUpdatedWithinDays: null,
        tagIds: [],
        folderId: null,
        favoriteOnly: false,
        hasAttachments: null,
        hasLinks: null,
        hasMath: null,
        hasCode: null,
        textContains: '',
      },
      sortSettings: { field: 'updatedAt', direction: 'desc' },
      createdAt: now,
      updatedAt: now,
    });
  };

  const updateFilter = (patch: Partial<SmartViewFilters>) => {
    if (!editingView) return;
    setEditingView({
      ...editingView,
      filters: { ...editingView.filters, ...patch },
    });
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">スマートビュー</h1>
            <p className="text-xs text-[var(--md-on-surface-variant)] mt-0.5">
              ノートを移動せずに、条件に一致するノートを自動で集めて表示します
            </p>
          </div>
          <MdButton variant="filled" icon={<Plus className="w-4 h-4" />} onClick={startNewView}>
            条件を新規作成
          </MdButton>
        </div>

        {/* View Selector Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {savedViews.map((sv) => {
            const count = evaluateSmartView(activeNotes, folders, sv).length;
            const active = selectedView?.id === sv.id;
            return (
              <div
                key={sv.id}
                className={`rounded-[var(--nb-radius-md)] border p-3 flex flex-col justify-between gap-2 transition-colors ${
                  active
                    ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/35'
                    : 'border-[var(--md-outline-variant)] bg-[var(--md-surface)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => navigateTo('smart-views', { smartViewId: sv.id })}
                  className="text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-sm font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--md-primary)] shrink-0" />
                    <span className="truncate">{sv.name}</span>
                  </div>
                  <div className="text-xs text-[var(--md-on-surface-variant)] mt-1 tabular-nums">
                    {count}件一致
                  </div>
                </button>
                <div className="flex items-center justify-end gap-1 pt-1 border-t border-[var(--md-outline-variant)]">
                  <button
                    type="button"
                    aria-label={`${sv.name}を編集`}
                    onClick={() => setEditingView(structuredClone(sv))}
                    className="p-1 rounded hover:bg-[var(--md-surface-container)] text-xs cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`${sv.name}を削除`}
                    onClick={() => handleDeleteSmartView(sv.id)}
                    className="p-1 rounded hover:bg-[var(--md-error-container)] hover:text-[var(--md-error)] text-xs cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Matched Notes */}
        {selectedView && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">{selectedView.name}</h2>
              <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
                {matchedNotes.length}件
              </span>
            </div>
            {matchedNotes.length === 0 ? (
              <div className="p-8 text-center rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-sm text-[var(--md-on-surface-variant)]">
                現在この条件に一致するノートはありません。
              </div>
            ) : (
              <div className="divide-y divide-[var(--md-outline-variant)] rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] overflow-hidden">
                {matchedNotes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => openNote(n.id)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--md-surface-container)] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {n.title || '無題のノート'}
                      </div>
                      <div className="text-xs text-[var(--md-on-surface-variant)] truncate">
                        {n.contentText.slice(0, 80) || '本文なし'}
                      </div>
                    </div>
                    <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums shrink-0">
                      {formatRelativeDate(n.updatedAt)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Condition Builder Dialog */}
      <MdDialog
        open={Boolean(editingView)}
        onClose={() => setEditingView(null)}
        title="スマートビュー条件の設定"
        maxWidthClass="max-w-xl"
        footer={
          <>
            <MdButton variant="text" onClick={() => setEditingView(null)}>
              キャンセル
            </MdButton>
            <MdButton
              variant="filled"
              disabled={!editingView?.name.trim()}
              onClick={async () => {
                if (!editingView) return;
                await handleSaveSmartView({ ...editingView, updatedAt: Date.now() });
                navigateTo('smart-views', { smartViewId: editingView.id });
                setEditingView(null);
              }}
            >
              保存する
            </MdButton>
          </>
        }
      >
        {editingView && (
          <div className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1">
                ビュー名
              </label>
              <input
                type="text"
                value={editingView.name}
                onChange={(e) => setEditingView({ ...editingView, name: e.target.value })}
                className="w-full rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                  フォルダ指定
                </label>
                <select
                  value={editingView.filters.folderId ?? ''}
                  onChange={(e) => updateFilter({ folderId: e.target.value || null })}
                  className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-2"
                >
                  <option value="">指定なし</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                  タグ指定
                </label>
                <select
                  value={editingView.filters.tagIds?.[0] ?? ''}
                  onChange={(e) =>
                    updateFilter({ tagIds: e.target.value ? [e.target.value] : [] })
                  }
                  className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-2"
                >
                  <option value="">指定なし</option>
                  {tags.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                  最近◯日以内に更新
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="例: 7"
                  value={editingView.filters.updatedWithinDays ?? ''}
                  onChange={(e) =>
                    updateFilter({
                      updatedWithinDays: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-2"
                />
              </div>

              <div>
                <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                  ◯日以上未更新
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="例: 30"
                  value={editingView.filters.notUpdatedWithinDays ?? ''}
                  onChange={(e) =>
                    updateFilter({
                      notUpdatedWithinDays: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-2"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1">
                含むキーワード（任意）
              </label>
              <input
                type="text"
                value={editingView.filters.textContains ?? ''}
                onChange={(e) => updateFilter({ textContains: e.target.value })}
                placeholder="タイトルや本文に含まれる語句"
                className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingView.filters.favoriteOnly)}
                  onChange={(e) => updateFilter({ favoriteOnly: e.target.checked })}
                  className="accent-[var(--md-primary)]"
                />
                <span>お気に入りのみ</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingView.filters.hasAttachments === true}
                  onChange={(e) =>
                    updateFilter({ hasAttachments: e.target.checked ? true : null })
                  }
                  className="accent-[var(--md-primary)]"
                />
                <span>添付・画像あり</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingView.filters.hasLinks === true}
                  onChange={(e) => updateFilter({ hasLinks: e.target.checked ? true : null })}
                  className="accent-[var(--md-primary)]"
                />
                <span>リンクあり</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingView.filters.hasMath === true}
                  onChange={(e) => updateFilter({ hasMath: e.target.checked ? true : null })}
                  className="accent-[var(--md-primary)]"
                />
                <span>数式あり</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingView.filters.hasCode === true}
                  onChange={(e) => updateFilter({ hasCode: e.target.checked ? true : null })}
                  className="accent-[var(--md-primary)]"
                />
                <span>コードあり</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-[var(--md-outline-variant)]">
              <div>
                <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                  並び順
                </label>
                <select
                  value={editingView.sortSettings.field}
                  onChange={(e) =>
                    setEditingView({
                      ...editingView,
                      sortSettings: {
                        ...editingView.sortSettings,
                        field: e.target.value as SortField,
                      },
                    })
                  }
                  className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-2"
                >
                  <option value="updatedAt">更新日時</option>
                  <option value="createdAt">作成日時</option>
                  <option value="title">タイトル</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                  昇順・降順
                </label>
                <select
                  value={editingView.sortSettings.direction}
                  onChange={(e) =>
                    setEditingView({
                      ...editingView,
                      sortSettings: {
                        ...editingView.sortSettings,
                        direction: e.target.value as SortDirection,
                      },
                    })
                  }
                  className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-2"
                >
                  <option value="desc">降順（新しい順）</option>
                  <option value="asc">昇順（古い・A→Z）</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </MdDialog>
    </div>
  );
};
