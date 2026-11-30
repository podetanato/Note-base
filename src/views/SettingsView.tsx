import React, { useState } from 'react';
import { BookOpen, RotateCcw } from 'lucide-react';
import { MdButton, MdSegmentedButton } from '../components/md3';
import { useApp } from '../store/AppContext';
import {
  DEFAULT_APP_SETTINGS,
  type AccentPreset,
  type RadiusScale,
  type SortDirection,
  type SortField,
  type ThemeMode,
  type UiDensity,
} from '../types/models';
import { ACCENT_PALETTES } from '../utils/formatters';

type SettingsCat =
  | 'appearance'
  | 'editor'
  | 'list'
  | 'navigation'
  | 'features'
  | 'backup'
  | 'accessibility';

const ToggleRow: React.FC<{
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ label, desc, checked, onChange }) => (
  <label className="flex items-center justify-between gap-4 py-2.5 cursor-pointer">
    <div>
      <div className="text-sm font-medium text-[var(--md-on-surface)]">{label}</div>
      {desc && <div className="text-xs text-[var(--md-on-surface-variant)] mt-0.5">{desc}</div>}
    </div>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="w-4 h-4 accent-[var(--md-primary)] shrink-0 cursor-pointer"
    />
  </label>
);

export const SettingsView: React.FC = () => {
  const { settings, updateSettings, setShowOnboarding, navigateTo, notify } = useApp();
  const [cat, setCat] = useState<SettingsCat>('appearance');

  const categories: Array<{ id: SettingsCat; label: string }> = [
    { id: 'appearance', label: '外観' },
    { id: 'editor', label: 'エディタ' },
    { id: 'list', label: 'ノート一覧' },
    { id: 'navigation', label: 'ナビゲーション' },
    { id: 'features', label: '高度な機能' },
    { id: 'backup', label: '履歴・バックアップ' },
    { id: 'accessibility', label: 'アクセシビリティ' },
  ];

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">設定</h1>
            <p className="text-xs text-[var(--md-on-surface-variant)] mt-1">
              変更内容は即座に反映され、ブラウザ内に保存されます
            </p>
          </div>
          <div className="flex items-center gap-2">
            <MdButton
              variant="tonal"
              size="sm"
              icon={<BookOpen className="w-4 h-4" />}
              onClick={() => setShowOnboarding(true)}
            >
              初回ガイドを再表示
            </MdButton>
            <MdButton
              variant="outlined"
              size="sm"
              icon={<RotateCcw className="w-4 h-4" />}
              onClick={async () => {
                await updateSettings({
                  ...DEFAULT_APP_SETTINGS,
                  onboardingCompleted: true,
                  lastBackupAt: settings.lastBackupAt,
                });
                notify('設定を初期値に戻しました', 'info');
              }}
            >
              初期値に戻す
            </MdButton>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6">
          {/* Category Menu */}
          <nav
            aria-label="設定カテゴリ"
            className="flex md:flex-col gap-1 overflow-x-auto pb-1 md:pb-0"
          >
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                className={`px-3.5 py-2.5 rounded-[var(--nb-radius-md)] text-sm text-left whitespace-nowrap cursor-pointer transition-colors ${
                  cat === c.id
                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-semibold'
                    : 'text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container)]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </nav>

          {/* Category Body */}
          <div className="p-5 sm:p-6 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] space-y-5">
            {cat === 'appearance' && (
              <div className="space-y-5">
                <h2 className="text-base font-bold">外観設定</h2>

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                    カラーテーマ
                  </div>
                  <MdSegmentedButton<ThemeMode>
                    ariaLabel="カラーテーマ"
                    value={settings.theme}
                    onChange={(theme) => updateSettings({ theme })}
                    options={[
                      { value: 'light', label: 'ライト' },
                      { value: 'dark', label: 'ダーク' },
                      { value: 'system', label: 'システム設定' },
                    ]}
                  />
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                    アクセントカラー
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(ACCENT_PALETTES) as AccentPreset[]).map((key) => {
                      const p = ACCENT_PALETTES[key];
                      const active = settings.accentColor === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => updateSettings({ accentColor: key })}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--nb-radius-md)] border text-xs font-medium cursor-pointer ${
                            active
                              ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                              : 'border-[var(--md-outline-variant)] hover:bg-[var(--md-surface-container)]'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: p.light.primary }}
                          />
                          <span>{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                    画面の文字サイズ
                  </div>
                  <MdSegmentedButton<'small' | 'medium' | 'large'>
                    ariaLabel="画面の文字サイズ"
                    value={settings.uiFontSize}
                    onChange={(uiFontSize) => updateSettings({ uiFontSize })}
                    options={[
                      { value: 'small', label: '小さめ' },
                      { value: 'medium', label: '標準' },
                      { value: 'large', label: '大きめ' },
                    ]}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                    UIの表示密度
                  </div>
                  <MdSegmentedButton<UiDensity>
                    ariaLabel="表示密度"
                    value={settings.uiDensity}
                    onChange={(uiDensity) => updateSettings({ uiDensity })}
                    options={[
                      { value: 'compact', label: 'コンパクト' },
                      { value: 'comfortable', label: '標準' },
                      { value: 'spacious', label: 'ゆったり' },
                    ]}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                    角丸の大きさ
                  </div>
                  <MdSegmentedButton<RadiusScale>
                    ariaLabel="角丸の大きさ"
                    value={settings.cornerRadius}
                    onChange={(cornerRadius) => updateSettings({ cornerRadius })}
                    options={[
                      { value: 'sharp', label: '控えめ' },
                      { value: 'standard', label: '標準' },
                      { value: 'rounded', label: '丸み強め' },
                    ]}
                  />
                </div>

                <ToggleRow
                  label="アニメーションを有効にする"
                  checked={settings.animationsEnabled}
                  onChange={(animationsEnabled) => updateSettings({ animationsEnabled })}
                />
              </div>
            )}

            {cat === 'editor' && (
              <div className="space-y-4">
                <h2 className="text-base font-bold">エディタ設定</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                      本文の文字サイズ ({settings.editorFontSize}px)
                    </label>
                    <input
                      type="range"
                      min={13}
                      max={22}
                      value={settings.editorFontSize}
                      onChange={(e) => updateSettings({ editorFontSize: Number(e.target.value) })}
                      className="w-full accent-[var(--md-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                      行間 ({settings.editorLineHeight})
                    </label>
                    <input
                      type="range"
                      min={1.4}
                      max={2.1}
                      step={0.05}
                      value={settings.editorLineHeight}
                      onChange={(e) =>
                        updateSettings({ editorLineHeight: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--md-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                      文章の最大幅 ({settings.editorMaxWidth}px)
                    </label>
                    <input
                      type="range"
                      min={600}
                      max={1100}
                      step={20}
                      value={settings.editorMaxWidth}
                      onChange={(e) => updateSettings({ editorMaxWidth: Number(e.target.value) })}
                      className="w-full accent-[var(--md-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                      編集領域の余白 ({settings.editorPadding}px)
                    </label>
                    <input
                      type="range"
                      min={16}
                      max={56}
                      step={4}
                      value={settings.editorPadding}
                      onChange={(e) => updateSettings({ editorPadding: Number(e.target.value) })}
                      className="w-full accent-[var(--md-primary)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1">
                    自動保存の待機時間
                  </label>
                  <select
                    value={settings.autosaveIntervalMs}
                    onChange={(e) =>
                      updateSettings({ autosaveIntervalMs: Number(e.target.value) })
                    }
                    className="rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-1.5 text-sm"
                  >
                    <option value={400}>0.4秒（即座に保存）</option>
                    <option value={800}>0.8秒（標準）</option>
                    <option value={1500}>1.5秒</option>
                    <option value={3000}>3秒</option>
                  </select>
                </div>

                <div className="divide-y divide-[var(--md-outline-variant)] pt-2">
                  <ToggleRow
                    label="選択時フローティングメニューを表示"
                    checked={settings.showFloatingMenu}
                    onChange={(showFloatingMenu) => updateSettings({ showFloatingMenu })}
                  />
                  <ToggleRow
                    label="見出しから目次を自動生成"
                    checked={settings.autoToc}
                    onChange={(autoToc) => updateSettings({ autoToc })}
                  />
                  <ToggleRow
                    label="コードのシンタックスハイライト"
                    checked={settings.codeSyntaxHighlight}
                    onChange={(codeSyntaxHighlight) => updateSettings({ codeSyntaxHighlight })}
                  />
                  <ToggleRow
                    label="数式プレビュー（KaTeX表示）"
                    checked={settings.mathPreviewEnabled}
                    onChange={(mathPreviewEnabled) => updateSettings({ mathPreviewEnabled })}
                  />
                  <ToggleRow
                    label="折りたたみセクションの開閉機能"
                    checked={settings.collapsibleEnabled}
                    onChange={(collapsibleEnabled) => updateSettings({ collapsibleEnabled })}
                  />
                  <ToggleRow
                    label="ブラウザのスペルチェックを有効にする"
                    checked={settings.spellcheckEnabled}
                    onChange={(spellcheckEnabled) => updateSettings({ spellcheckEnabled })}
                  />
                </div>
              </div>
            )}

            {cat === 'list' && (
              <div className="space-y-4">
                <h2 className="text-base font-bold">ノート一覧設定</h2>
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                    初期表示形式
                  </div>
                  <MdSegmentedButton<'card' | 'list'>
                    ariaLabel="一覧表示形式"
                    value={settings.listLayout}
                    onChange={(listLayout) => updateSettings({ listLayout })}
                    options={[
                      { value: 'card', label: 'カード表示' },
                      { value: 'list', label: 'リスト表示' },
                    ]}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                      初期の並び順
                    </label>
                    <select
                      value={settings.defaultSortField}
                      onChange={(e) =>
                        updateSettings({ defaultSortField: e.target.value as SortField })
                      }
                      className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-2"
                    >
                      <option value="updatedAt">更新日時順</option>
                      <option value="createdAt">作成日時順</option>
                      <option value="title">タイトル順</option>
                      <option value="sortOrder">手動順</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                      昇順・降順
                    </label>
                    <select
                      value={settings.defaultSortDirection}
                      onChange={(e) =>
                        updateSettings({ defaultSortDirection: e.target.value as SortDirection })
                      }
                      className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-2"
                    >
                      <option value="desc">降順</option>
                      <option value="asc">昇順</option>
                    </select>
                  </div>
                </div>

                <div className="divide-y divide-[var(--md-outline-variant)]">
                  <ToggleRow
                    label="本文プレビューを表示"
                    checked={settings.showListPreview}
                    onChange={(showListPreview) => updateSettings({ showListPreview })}
                  />
                  <ToggleRow
                    label="フォルダ名を表示"
                    checked={settings.showListFolder}
                    onChange={(showListFolder) => updateSettings({ showListFolder })}
                  />
                  <ToggleRow
                    label="タグを表示"
                    checked={settings.showListTags}
                    onChange={(showListTags) => updateSettings({ showListTags })}
                  />
                  <ToggleRow
                    label="更新日時を表示"
                    checked={settings.showListUpdatedAt}
                    onChange={(showListUpdatedAt) => updateSettings({ showListUpdatedAt })}
                  />
                </div>
              </div>
            )}

            {cat === 'navigation' && (
              <div className="space-y-4">
                <h2 className="text-base font-bold">ナビゲーション設定</h2>
                <div>
                  <label className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1">
                    サイドバーの幅 ({settings.sidebarWidth}px)
                  </label>
                  <input
                    type="range"
                    min={220}
                    max={320}
                    step={8}
                    value={settings.sidebarWidth}
                    onChange={(e) => updateSettings({ sidebarWidth: Number(e.target.value) })}
                    className="w-full accent-[var(--md-primary)]"
                  />
                </div>
                <div className="divide-y divide-[var(--md-outline-variant)]">
                  <ToggleRow
                    label="サイドバーを折りたたむ"
                    checked={settings.sidebarCollapsed}
                    onChange={(sidebarCollapsed) => updateSettings({ sidebarCollapsed })}
                  />
                  <ToggleRow
                    label="ノートを開いたときに右パネルを初期表示する"
                    checked={settings.rightPanelDefaultOpen}
                    onChange={(rightPanelDefaultOpen) =>
                      updateSettings({ rightPanelDefaultOpen })
                    }
                  />
                  <ToggleRow
                    label="モバイル画面で下部ナビゲーションバーを表示する"
                    checked={settings.showMobileBottomNav}
                    onChange={(showMobileBottomNav) => updateSettings({ showMobileBottomNav })}
                  />
                </div>
              </div>
            )}

            {cat === 'features' && (
              <div className="space-y-3">
                <h2 className="text-base font-bold">高度な機能の有効・無効</h2>
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  機能を無効にしても、その機能で作成したデータは削除されません。再度有効にするとそのまま利用できます。
                </p>
                <div className="divide-y divide-[var(--md-outline-variant)]">
                  <ToggleRow
                    label="ノート間リンク"
                    checked={settings.features.noteLinks}
                    onChange={(noteLinks) =>
                      updateSettings({ features: { ...settings.features, noteLinks } })
                    }
                  />
                  <ToggleRow
                    label="バックリンク"
                    checked={settings.features.backlinks}
                    onChange={(backlinks) =>
                      updateSettings({ features: { ...settings.features, backlinks } })
                    }
                  />
                  <ToggleRow
                    label="リンクグラフ"
                    checked={settings.features.linkGraph}
                    onChange={(linkGraph) =>
                      updateSettings({ features: { ...settings.features, linkGraph } })
                    }
                  />
                  <ToggleRow
                    label="再利用ブロック"
                    checked={settings.features.reusableBlocks}
                    onChange={(reusableBlocks) =>
                      updateSettings({ features: { ...settings.features, reusableBlocks } })
                    }
                  />
                  <ToggleRow
                    label="同期参照ブロック"
                    checked={settings.features.syncBlocks}
                    onChange={(syncBlocks) =>
                      updateSettings({ features: { ...settings.features, syncBlocks } })
                    }
                  />
                  <ToggleRow
                    label="スマートビュー"
                    checked={settings.features.smartViews}
                    onChange={(smartViews) =>
                      updateSettings({ features: { ...settings.features, smartViews } })
                    }
                  />
                  <ToggleRow
                    label="複数ノート同時表示（2画面分割）"
                    checked={settings.features.splitView}
                    onChange={(splitView) =>
                      updateSettings({ features: { ...settings.features, splitView } })
                    }
                  />
                  <ToggleRow
                    label="バージョン履歴"
                    checked={settings.features.versionHistory}
                    onChange={(versionHistory) =>
                      updateSettings({ features: { ...settings.features, versionHistory } })
                    }
                  />
                  <ToggleRow
                    label="全文検索"
                    checked={settings.features.fullTextSearch}
                    onChange={(fullTextSearch) =>
                      updateSettings({ features: { ...settings.features, fullTextSearch } })
                    }
                  />
                  <ToggleRow
                    label="折りたたみ機能"
                    checked={settings.features.collapsible}
                    onChange={(collapsible) =>
                      updateSettings({ features: { ...settings.features, collapsible } })
                    }
                  />
                </div>
              </div>
            )}

            {cat === 'backup' && (
              <div className="space-y-4">
                <h2 className="text-base font-bold">履歴とバックアップ設定</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                      ノートごとの履歴保持数 ({settings.historyRetentionCount}件)
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      step={5}
                      value={settings.historyRetentionCount}
                      onChange={(e) =>
                        updateSettings({ historyRetentionCount: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--md-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                      自動スナップショット間隔 ({settings.historySnapshotIntervalMin}分)
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={30}
                      value={settings.historySnapshotIntervalMin}
                      onChange={(e) =>
                        updateSettings({ historySnapshotIntervalMin: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--md-primary)]"
                    />
                  </div>
                </div>
                <ToggleRow
                  label="検索履歴をブラウザ内に保存する"
                  checked={settings.saveSearchHistory}
                  onChange={(saveSearchHistory) => updateSettings({ saveSearchHistory })}
                />
                <div className="pt-2">
                  <MdButton variant="tonal" onClick={() => navigateTo('backup')}>
                    バックアップと復元画面を開く
                  </MdButton>
                </div>
              </div>
            )}

            {cat === 'accessibility' && (
              <div className="space-y-3">
                <h2 className="text-base font-bold">アクセシビリティ設定</h2>
                <div className="divide-y divide-[var(--md-outline-variant)]">
                  <ToggleRow
                    label="高コントラスト表示"
                    desc="境界線と文字の視認性を強調します"
                    checked={settings.highContrast}
                    onChange={(highContrast) => updateSettings({ highContrast })}
                  />
                  <ToggleRow
                    label="アニメーションを減らす"
                    desc="画面の切り替えや動きを最小限にします"
                    checked={settings.reducedMotion}
                    onChange={(reducedMotion) => updateSettings({ reducedMotion })}
                  />
                  <ToggleRow
                    label="キーボードフォーカス枠を強調"
                    checked={settings.strongFocusRing}
                    onChange={(strongFocusRing) => updateSettings({ strongFocusRing })}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
