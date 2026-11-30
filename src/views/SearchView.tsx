import React, { useMemo, useState } from 'react';
import { Clock, Filter, Search, Trash2, X } from 'lucide-react';
import { MdButton } from '../components/md3';
import { useApp } from '../store/AppContext';
import { formatRelativeDate } from '../utils/formatters';
import { searchNotes, type SearchFilters } from '../utils/searchEngine';

const HighlightText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const terms = query
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (terms.length === 0) return <>{text}</>;
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        terms.some((t) => t.toLowerCase() === part.toLowerCase()) ? (
          <mark
            key={idx}
            className="bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] px-0.5 rounded"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
};

export const SearchView: React.FC = () => {
  const {
    activeNotes,
    folders,
    tags,
    assets,
    searchHistory,
    settings,
    openNote,
    handleAddSearchHistory,
    handleClearSearchHistory,
  } = useApp();

  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(true);
  const [filters, setFilters] = useState<SearchFilters>({
    folderId: null,
    includeSubfolders: true,
    tagIds: [],
    favoriteOnly: false,
    hasAttachments: null,
    contentKind: 'all',
  });
  const [updatedDays, setUpdatedDays] = useState<string>('');
  const [createdDays, setCreatedDays] = useState<string>('');

  const effectiveFilters = useMemo<SearchFilters>(() => {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    return {
      ...filters,
      updatedAfter: updatedDays ? now - Number(updatedDays) * day : null,
      createdAfter: createdDays ? now - Number(createdDays) * day : null,
    };
  }, [filters, updatedDays, createdDays]);

  const results = useMemo(
    () => searchNotes(activeNotes, folders, tags, assets, query, effectiveFilters),
    [activeNotes, folders, tags, assets, query, effectiveFilters]
  );

  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);

  const fieldLabel = (f: string) =>
    f === 'title'
      ? 'タイトル'
      : f === 'heading'
      ? '見出し'
      : f === 'body'
      ? '本文'
      : f === 'tag'
      ? 'タグ'
      : f === 'folder'
      ? 'フォルダ'
      : '添付ファイル';

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-8 py-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold">全文検索</h1>
          <MdButton
            variant="outlined"
            size="sm"
            icon={<Filter className="w-4 h-4" />}
            onClick={() => setShowFilters((v) => !v)}
          >
            {showFilters ? '絞り込みを隠す' : '絞り込みを表示'}
          </MdButton>
        </div>

        {/* Search Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAddSearchHistory(query);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--md-on-surface-variant)]" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="キーワードを入力（タイトル・本文・見出し・タグ・フォルダ・添付ファイル名）"
              aria-label="全文検索キーワード"
              className="w-full pl-10 pr-9 py-2.5 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-sm focus:outline-none focus:border-[var(--md-primary)]"
            />
            {query && (
              <button
                type="button"
                aria-label="検索文字をクリア"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--md-on-surface-variant)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <MdButton type="submit" variant="filled">
            検索
          </MdButton>
        </form>

        {/* Search History */}
        {settings.saveSearchHistory && searchHistory.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[var(--md-on-surface-variant)] flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              履歴:
            </span>
            {searchHistory.slice(0, 8).map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setQuery(h.query)}
                className="px-2.5 py-1 rounded-[var(--nb-radius-sm)] bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-high)] cursor-pointer"
              >
                {h.query}
              </button>
            ))}
            <button
              type="button"
              onClick={handleClearSearchHistory}
              className="inline-flex items-center gap-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-error)] cursor-pointer ml-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>履歴クリア</span>
            </button>
          </div>
        )}

        {/* Filter Panel */}
        {showFilters && (
          <div className="p-4 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                フォルダ
              </label>
              <select
                value={filters.folderId ?? ''}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, folderId: e.target.value || null }))
                }
                className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-1.5"
              >
                <option value="">すべてのフォルダ</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                タグ
              </label>
              <select
                value={filters.tagIds?.[0] ?? ''}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    tagIds: e.target.value ? [e.target.value] : [],
                  }))
                }
                className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-1.5"
              >
                <option value="">すべてのタグ</option>
                {tags.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                ノートの種類・要素
              </label>
              <select
                value={filters.contentKind ?? 'all'}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    contentKind: e.target.value as SearchFilters['contentKind'],
                  }))
                }
                className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-1.5"
              >
                <option value="all">指定なし</option>
                <option value="hasMath">数式を含む</option>
                <option value="hasCode">コードを含む</option>
                <option value="hasTable">表を含む</option>
                <option value="hasLinks">ノート間リンクを含む</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                更新日時
              </label>
              <select
                value={updatedDays}
                onChange={(e) => setUpdatedDays(e.target.value)}
                className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-1.5"
              >
                <option value="">指定なし</option>
                <option value="1">24時間以内</option>
                <option value="7">7日以内</option>
                <option value="30">30日以内</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-[var(--md-on-surface-variant)] mb-1">
                作成日時
              </label>
              <select
                value={createdDays}
                onChange={(e) => setCreatedDays(e.target.value)}
                className="w-full rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-2.5 py-1.5"
              >
                <option value="">指定なし</option>
                <option value="7">7日以内</option>
                <option value="30">30日以内</option>
                <option value="90">90日以内</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(filters.favoriteOnly)}
                  onChange={(e) =>
                    setFilters((p) => ({ ...p, favoriteOnly: e.target.checked }))
                  }
                  className="accent-[var(--md-primary)]"
                />
                <span>お気に入りのみ</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.hasAttachments === true}
                  onChange={(e) =>
                    setFilters((p) => ({
                      ...p,
                      hasAttachments: e.target.checked ? true : null,
                    }))
                  }
                  className="accent-[var(--md-primary)]"
                />
                <span>添付・画像あり</span>
              </label>
            </div>
          </div>
        )}

        {/* Results */}
        <div className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
          検索結果: {results.length}件
        </div>

        {results.length === 0 ? (
          <div className="p-8 text-center rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-sm text-[var(--md-on-surface-variant)]">
            条件に一致するノートはありませんでした。キーワードや絞り込み条件を変えてみてください。
          </div>
        ) : (
          <div className="space-y-2.5">
            {results.map((res) => (
              <button
                key={res.note.id}
                type="button"
                onClick={() => {
                  if (query.trim()) handleAddSearchHistory(query);
                  openNote(res.note.id, { headingId: res.matchedHeadingId });
                }}
                className="w-full text-left p-4 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] hover:border-[var(--md-primary)] transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-base font-bold text-[var(--md-on-surface)] truncate">
                    <HighlightText text={res.note.title || '無題のノート'} query={query} />
                  </h3>
                  <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums shrink-0">
                    {formatRelativeDate(res.note.updatedAt)}
                  </span>
                </div>
                {res.snippet && (
                  <p className="text-xs text-[var(--md-on-surface-variant)] leading-relaxed">
                    <HighlightText text={res.snippet} query={query} />
                  </p>
                )}
                <div className="text-[11px] text-[var(--md-on-surface-variant)]">
                  {[
                    res.note.folderId ? folderMap.get(res.note.folderId) : null,
                    res.matchedFields.length > 0
                      ? `一致: ${res.matchedFields.map(fieldLabel).join(' / ')}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
