import React, { useMemo, useState } from 'react';
import {
  Clock,
  FilePlus2,
  Folder as FolderIcon,
  HardDrive,
  Search,
  Sparkles,
  Star,
  Upload,
} from 'lucide-react';
import { MdButton, MdExtendedFab } from '../components/md3';
import { useApp } from '../store/AppContext';
import { formatRelativeDate } from '../utils/formatters';
import { evaluateSmartView } from '../utils/smartViews';

export const HomeView: React.FC = () => {
  const {
    activeNotes,
    folders,
    tags,
    savedViews,
    settings,
    handleCreateNote,
    openNote,
    navigateTo,
    setShowOnboarding,
  } = useApp();

  const [quickSearch, setQuickSearch] = useState('');

  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);
  const tagMap = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  const recentlyEdited = useMemo(
    () => [...activeNotes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6),
    [activeNotes]
  );
  const recentlyOpened = useMemo(
    () => [...activeNotes].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt).slice(0, 4),
    [activeNotes]
  );
  const favorites = useMemo(
    () => activeNotes.filter((n) => n.favorite).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4),
    [activeNotes]
  );
  const frequentFolders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of activeNotes) {
      if (n.folderId) counts.set(n.folderId, (counts.get(n.folderId) ?? 0) + 1);
    }
    return [...folders]
      .map((f) => ({ folder: f, count: counts.get(f.id) ?? 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);
  }, [activeNotes, folders]);

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateTo('search');
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Hero / Quick Action Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[var(--md-outline-variant)]">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--md-on-surface)]">
              NOTEBASE ホーム
            </h1>
            <p className="text-sm text-[var(--md-on-surface-variant)] mt-1">
              書く、整理する、つなげる。すべてブラウザ内で完結するノート環境。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <MdExtendedFab
              icon={<FilePlus2 className="w-5 h-5" />}
              label="新しいノートを作成"
              onClick={() => handleCreateNote()}
            />
          </div>
        </section>

        {/* Search Jump Bar */}
        {settings.features.fullTextSearch && (
          <form onSubmit={handleQuickSearchSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--md-on-surface-variant)]" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                onFocus={() => navigateTo('search')}
                placeholder="タイトル・本文・タグ・添付ファイルからノートを検索…"
                aria-label="ノート検索画面へ移動"
                className="w-full pl-10 pr-4 py-3 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-sm focus:outline-none focus:border-[var(--md-primary)]"
              />
            </div>
          </form>
        )}

        {/* Empty State for First Launch */}
        {activeNotes.length === 0 ? (
          <section className="p-8 sm:p-10 rounded-[var(--nb-radius-xl)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-[var(--nb-radius-lg)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center">
              <FilePlus2 className="w-7 h-7" />
            </div>
            <div className="max-w-md mx-auto space-y-2">
              <h2 className="text-xl font-bold text-[var(--md-on-surface)]">
                最初のノートを書いてみましょう
              </h2>
              <p className="text-sm text-[var(--md-on-surface-variant)] leading-relaxed">
                まだノートがありません。新しいノートを作成して文章を書いたり、既存のMarkdown・JSON・ZIPファイルを読み込んだりできます。
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <MdButton
                variant="filled"
                size="lg"
                icon={<FilePlus2 className="w-4 h-4" />}
                onClick={() => handleCreateNote()}
              >
                新しいノートを作成
              </MdButton>
              <MdButton
                variant="tonal"
                size="lg"
                icon={<Upload className="w-4 h-4" />}
                onClick={() => navigateTo('export-import')}
              >
                ファイルを読み込む
              </MdButton>
              <MdButton variant="text" onClick={() => setShowOnboarding(true)}>
                使い方ガイドを見る
              </MdButton>
            </div>
          </section>
        ) : (
          <>
            {/* Recently Edited */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[var(--md-primary)]" />
                  <span>最近編集したノート</span>
                </h2>
                <button
                  type="button"
                  onClick={() => navigateTo('all')}
                  className="text-xs font-medium text-[var(--md-primary)] hover:underline cursor-pointer"
                >
                  すべて見る
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {recentlyEdited.map((note) => {
                  const folderName = note.folderId ? folderMap.get(note.folderId) : null;
                  const noteTagNames = note.tags
                    .map((id) => tagMap.get(id)?.name)
                    .filter(Boolean)
                    .slice(0, 3);
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => openNote(note.id)}
                      className="text-left p-4 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] hover:border-[var(--md-primary)] transition-colors cursor-pointer flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-[var(--md-on-surface)] line-clamp-1">
                            {note.title || '無題のノート'}
                          </h3>
                          {note.favorite && (
                            <Star className="w-3.5 h-3.5 text-[var(--md-warning)] fill-current shrink-0 mt-0.5" />
                          )}
                        </div>
                        <p className="text-xs text-[var(--md-on-surface-variant)] line-clamp-2 leading-relaxed">
                          {note.contentText || '本文はまだ入力されていません'}
                        </p>
                      </div>
                      <div className="text-[11px] text-[var(--md-on-surface-variant)] tabular-nums truncate">
                        {[
                          formatRelativeDate(note.updatedAt),
                          folderName,
                          noteTagNames.length ? noteTagNames.join(' / ') : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Two-Column Secondary Sections: Favorites & Recently Opened */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="space-y-2.5">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Star className="w-4 h-4 text-[var(--md-warning)]" />
                  <span>お気に入り</span>
                </h2>
                {favorites.length === 0 ? (
                  <p className="p-4 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-xs text-[var(--md-on-surface-variant)]">
                    ノート右上の星アイコンから、よく使うノートをお気に入りに登録できます。
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--md-outline-variant)] rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] overflow-hidden">
                    {favorites.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => openNote(n.id)}
                        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--md-surface-container)] cursor-pointer"
                      >
                        <span className="text-sm font-medium truncate">
                          {n.title || '無題のノート'}
                        </span>
                        <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums shrink-0">
                          {formatRelativeDate(n.updatedAt)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-2.5">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[var(--md-secondary)]" />
                  <span>最近開いたノート</span>
                </h2>
                <div className="divide-y divide-[var(--md-outline-variant)] rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] overflow-hidden">
                  {recentlyOpened.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => openNote(n.id)}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--md-surface-container)] cursor-pointer"
                    >
                      <span className="text-sm font-medium truncate">
                        {n.title || '無題のノート'}
                      </span>
                      <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums shrink-0">
                        {formatRelativeDate(n.lastOpenedAt)}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            {/* Folders & Smart Views */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="space-y-2.5">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <FolderIcon className="w-4 h-4 text-[var(--md-primary)]" />
                  <span>よく使うフォルダ</span>
                </h2>
                {frequentFolders.length === 0 ? (
                  <p className="p-4 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-xs text-[var(--md-on-surface-variant)]">
                    フォルダはまだありません。左メニューからフォルダを作成してノートを整理できます。
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    {frequentFolders.map(({ folder, count }) => (
                      <button
                        key={folder.id}
                        type="button"
                        onClick={() => navigateTo('folder', { folderId: folder.id })}
                        className="flex items-center justify-between gap-2 p-3 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] hover:border-[var(--md-primary)] cursor-pointer text-left"
                      >
                        <span className="text-sm font-medium truncate">{folder.name}</span>
                        <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
                          {count}件
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {settings.features.smartViews && (
                <section className="space-y-2.5">
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[var(--md-tertiary)]" />
                    <span>スマートビュー</span>
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {savedViews.slice(0, 4).map((sv) => {
                      const matched = evaluateSmartView(activeNotes, folders, sv).length;
                      return (
                        <button
                          key={sv.id}
                          type="button"
                          onClick={() => navigateTo('smart-views', { smartViewId: sv.id })}
                          className="flex items-center justify-between gap-2 p-3 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] hover:border-[var(--md-primary)] cursor-pointer text-left"
                        >
                          <span className="text-sm font-medium truncate">{sv.name}</span>
                          <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums shrink-0">
                            {matched}件
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          </>
        )}

        {/* Quiet Local Backup Reminder */}
        <section className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] text-xs text-[var(--md-on-surface-variant)]">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-4 h-4 text-[var(--md-primary)] shrink-0" />
            <span>
              すべてのデータはブラウザ内に保存されています。
              {settings.lastBackupAt
                ? `最終バックアップ: ${formatRelativeDate(settings.lastBackupAt)}`
                : 'まだ外部ファイルへのバックアップは作成されていません。'}
            </span>
          </div>
          <MdButton variant="outlined" size="sm" onClick={() => navigateTo('backup')}>
            バックアップ画面へ
          </MdButton>
        </section>
      </div>
    </div>
  );
};
