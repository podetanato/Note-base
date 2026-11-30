import React, { useMemo, useState } from 'react';
import { AlertCircle, Menu } from 'lucide-react';
import { AppProvider, useApp } from './store/AppContext';
import { Sidebar } from './components/layout/Sidebar';
import { InspectorPanel } from './components/layout/InspectorPanel';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { MdIconButton, MdSegmentedButton, MdSnackbar } from './components/md3';
import { OnboardingModal } from './views/OnboardingModal';
import { HomeView } from './views/HomeView';
import { NotesListView } from './views/NotesListView';
import { NoteEditor } from './editor/NoteEditor';
import { SearchView } from './views/SearchView';
import { SmartViewsView } from './views/SmartViewsView';
import { GraphView } from './views/GraphView';
import { FoldersTagsView } from './views/FoldersTagsView';
import { AssetsView } from './views/AssetsView';
import { ExportImportView } from './views/ExportImportView';
import { BackupView } from './views/BackupView';
import { SettingsView } from './views/SettingsView';
import { TrashView } from './views/TrashView';

const WorkspaceShell: React.FC = () => {
  const {
    ready,
    dbError,
    activeSection,
    activeNotes,
    activeNoteId,
    secondaryNoteId,
    splitMode,
    closeSplitView,
    setMobileDrawerOpen,
    snackbar,
    dismissSnackbar,
    settings,
  } = useApp();

  const [splitRatio, setSplitRatio] = useState(50);
  const [mobileSplitTab, setMobileSplitTab] = useState<'primary' | 'secondary'>('primary');

  const primaryNote = useMemo(
    () => activeNotes.find((n) => n.id === activeNoteId) ?? null,
    [activeNotes, activeNoteId]
  );

  const secondaryNote = useMemo(
    () => activeNotes.find((n) => n.id === secondaryNoteId) ?? null,
    [activeNotes, secondaryNoteId]
  );

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--md-background)] text-[var(--md-on-background)]">
        <div className="text-center space-y-2">
          <div className="text-lg font-bold tracking-tight">NOTEBASE</div>
          <div className="text-xs text-[var(--md-on-surface-variant)]">
            ローカルノートを読み込んでいます…
          </div>
        </div>
      </div>
    );
  }

  const renderMainContent = () => {
    if (activeSection === 'editor' && primaryNote) {
      if (splitMode && secondaryNote && settings.features.splitView) {
        return (
          <div className="flex flex-col h-full overflow-hidden">
            {/* Mobile Tab Switcher for Split View */}
            <div className="no-print md:hidden flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface-low)]">
              <MdSegmentedButton<'primary' | 'secondary'>
                ariaLabel="表示するノートを切り替え"
                value={mobileSplitTab}
                onChange={setMobileSplitTab}
                options={[
                  { value: 'primary', label: primaryNote.title || 'ノート1' },
                  { value: 'secondary', label: secondaryNote.title || 'ノート2' },
                ]}
              />
              <button
                type="button"
                onClick={closeSplitView}
                className="text-xs text-[var(--md-primary)] font-medium cursor-pointer"
              >
                分割終了
              </button>
            </div>

            {/* Desktop Split Panes + Width Resizer */}
            <div className="flex-1 min-h-0 flex overflow-hidden">
              <div
                className={`h-full min-w-0 ${
                  mobileSplitTab === 'primary' ? 'flex-1 md:flex-none' : 'hidden md:block'
                }`}
                style={{
                  width:
                    typeof window !== 'undefined' && window.innerWidth >= 768
                      ? `${splitRatio}%`
                      : '100%',
                }}
              >
                <NoteEditor
                  key={primaryNote.id}
                  note={primaryNote}
                  pane="primary"
                  onClosePane={closeSplitView}
                />
              </div>

              {/* Resizable Divider */}
              <div className="no-print hidden md:flex flex-col items-center justify-center w-2 bg-[var(--md-surface-container)] border-x border-[var(--md-outline-variant)] shrink-0">
                <input
                  type="range"
                  aria-label="左右分割幅の調整"
                  min={25}
                  max={75}
                  value={splitRatio}
                  onChange={(e) => setSplitRatio(Number(e.target.value))}
                  className="w-16 -rotate-90 accent-[var(--md-primary)] cursor-ew-resize opacity-60 hover:opacity-100"
                />
              </div>

              <div
                className={`h-full min-w-0 flex-1 ${
                  mobileSplitTab === 'secondary' ? 'block' : 'hidden md:block'
                }`}
              >
                <NoteEditor
                  key={secondaryNote.id}
                  note={secondaryNote}
                  pane="secondary"
                  onClosePane={closeSplitView}
                />
              </div>
            </div>
          </div>
        );
      }
      return <NoteEditor key={primaryNote.id} note={primaryNote} pane="primary" />;
    }

    switch (activeSection) {
      case 'home':
        return <HomeView />;
      case 'all':
        return <NotesListView mode="all" />;
      case 'recent':
        return <NotesListView mode="recent" />;
      case 'favorites':
        return <NotesListView mode="favorites" />;
      case 'folder':
        return <NotesListView mode="folder" />;
      case 'tag':
        return <NotesListView mode="tag" />;
      case 'smart-views':
        return <SmartViewsView />;
      case 'search':
        return <SearchView />;
      case 'graph':
        return <GraphView />;
      case 'folders-tags':
        return <FoldersTagsView />;
      case 'assets':
        return <AssetsView />;
      case 'export-import':
        return <ExportImportView />;
      case 'backup':
        return <BackupView />;
      case 'settings':
        return <SettingsView />;
      case 'trash':
        return <TrashView />;
      default:
        return <HomeView />;
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--md-background)] text-[var(--md-on-background)]">
      {/* Compact Mobile Top Header (when not inside editor or always compact) */}
      <div className="no-print lg:hidden flex items-center justify-between px-3 h-12 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)] shrink-0">
        <div className="flex items-center gap-2">
          <MdIconButton
            label="メニューを開く"
            size="sm"
            onClick={() => setMobileDrawerOpen(true)}
          >
            <Menu className="w-5 h-5" />
          </MdIconButton>
          <span className="font-bold text-base tracking-tight">NOTEBASE</span>
        </div>
      </div>

      {dbError && (
        <div
          role="alert"
          className="no-print flex items-center gap-2 px-4 py-2.5 bg-[var(--md-error-container)] text-[var(--md-on-error-container)] text-xs font-medium shrink-0"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{dbError}</span>
        </div>
      )}

      {/* 3-Column Desktop Workspace */}
      <div
        className={`flex-1 min-h-0 flex overflow-hidden ${
          settings.showMobileBottomNav ? 'pb-14 lg:pb-0' : ''
        }`}
      >
        <Sidebar />
        <main className="flex-1 min-w-0 h-full overflow-hidden">{renderMainContent()}</main>
        {activeSection === 'editor' && primaryNote && <InspectorPanel note={primaryNote} />}
      </div>

      <MobileBottomNav />
      <OnboardingModal />
      <MdSnackbar message={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <WorkspaceShell />
    </AppProvider>
  );
}
