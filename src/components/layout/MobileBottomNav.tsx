import React from 'react';
import { FilePlus2, Files, Home, Menu, Search } from 'lucide-react';
import { useApp } from '../../store/AppContext';

export const MobileBottomNav: React.FC = () => {
  const {
    settings,
    activeSection,
    navigateTo,
    handleCreateNote,
    setMobileDrawerOpen,
  } = useApp();

  if (!settings.showMobileBottomNav) return null;

  const itemClass = (active: boolean) =>
    `flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[10px] font-medium cursor-pointer transition-colors ${
      active ? 'text-[var(--md-primary)]' : 'text-[var(--md-on-surface-variant)]'
    }`;

  return (
    <nav
      aria-label="モバイル下部ナビゲーション"
      className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--md-surface)]/95 backdrop-blur-md border-t border-[var(--md-outline-variant)] grid grid-cols-5 h-14"
    >
      <button
        type="button"
        onClick={() => setMobileDrawerOpen(true)}
        className={itemClass(false)}
      >
        <Menu className="w-5 h-5" />
        <span>メニュー</span>
      </button>
      <button
        type="button"
        onClick={() => navigateTo('home')}
        className={itemClass(activeSection === 'home')}
      >
        <Home className="w-5 h-5" />
        <span>ホーム</span>
      </button>
      <button
        type="button"
        onClick={() => handleCreateNote()}
        className="flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[10px] font-semibold text-[var(--md-primary)] cursor-pointer"
      >
        <FilePlus2 className="w-5 h-5" />
        <span>新規作成</span>
      </button>
      <button
        type="button"
        onClick={() => navigateTo('all')}
        className={itemClass(activeSection === 'all')}
      >
        <Files className="w-5 h-5" />
        <span>ノート</span>
      </button>
      <button
        type="button"
        onClick={() => navigateTo('search')}
        className={itemClass(activeSection === 'search')}
      >
        <Search className="w-5 h-5" />
        <span>検索</span>
      </button>
    </nav>
  );
};
