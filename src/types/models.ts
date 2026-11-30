export type TiptapChildNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: any[];
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  text?: string;
};

export type TiptapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapChildNode[];
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  text?: string;
};

export interface Note {
  id: string;
  title: string;
  contentJson: TiptapNode;
  contentText: string;
  folderId: string | null;
  tags: string[]; // Tag IDs
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number;
  deletedAt: number | null;
  sortOrder: number;
  linkedNoteIds?: string[];
  collapsedIds?: string[];
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: number;
  sortOrder: number;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface Asset {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  blob: Blob;
  createdAt: number;
}

export interface NoteHistory {
  id: string;
  noteId: string;
  contentSnapshot: TiptapNode;
  titleSnapshot: string;
  createdAt: number;
  description: string;
}

export type SortField = 'updatedAt' | 'createdAt' | 'title' | 'sortOrder';
export type SortDirection = 'asc' | 'desc';

export interface SmartViewFilters {
  updatedWithinDays?: number | null;
  notUpdatedWithinDays?: number | null;
  tagIds?: string[];
  folderId?: string | null;
  includeSubfolders?: boolean;
  favoriteOnly?: boolean;
  hasAttachments?: boolean | null;
  hasLinks?: boolean | null;
  hasMath?: boolean | null;
  hasCode?: boolean | null;
  textContains?: string;
}

export interface SavedView {
  id: string;
  name: string;
  filters: SmartViewFilters;
  sortSettings: {
    field: SortField;
    direction: SortDirection;
  };
  createdAt: number;
  updatedAt: number;
}

export interface ReusableBlock {
  id: string;
  name: string;
  type: string;
  contentJson: TiptapNode;
  createdAt: number;
  updatedAt: number;
}

export interface SearchHistoryEntry {
  id: string;
  query: string;
  createdAt: number;
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentPreset = 'indigo' | 'teal' | 'plum' | 'amber' | 'crimson' | 'slate';
export type UiDensity = 'compact' | 'comfortable' | 'spacious';
export type RadiusScale = 'sharp' | 'standard' | 'rounded';
export type NoteListLayout = 'card' | 'list';

export type ActiveSection =
  | 'home'
  | 'all'
  | 'recent'
  | 'favorites'
  | 'folder'
  | 'tag'
  | 'smart-views'
  | 'search'
  | 'graph'
  | 'folders-tags'
  | 'assets'
  | 'export-import'
  | 'backup'
  | 'settings'
  | 'trash'
  | 'editor';

export type InspectorTab =
  | 'toc'
  | 'info'
  | 'links'
  | 'history'
  | 'attachments'
  | 'reusable';

export interface AppSettings {
  id: 'app';
  schemaVersion: number;
  onboardingCompleted: boolean;
  lastBackupAt: number | null;

  // 外観
  theme: ThemeMode;
  accentColor: AccentPreset;
  uiFontSize: 'small' | 'medium' | 'large';
  uiDensity: UiDensity;
  cornerRadius: RadiusScale;
  animationsEnabled: boolean;

  // エディタ
  editorFontSize: number; // px, e.g. 14..20
  editorLineHeight: number; // e.g. 1.5..2.0
  editorMaxWidth: number; // px, e.g. 640..1080
  editorPadding: number; // px, e.g. 16..48
  toolbarItems: {
    fontSize: boolean;
    colorAndHighlight: boolean;
    alignAndIndent: boolean;
    taskList: boolean;
    codeAndMath: boolean;
    tableAndCallout: boolean;
  };
  showFloatingMenu: boolean;
  autosaveIntervalMs: number;
  autoToc: boolean;
  codeSyntaxHighlight: boolean;
  mathPreviewEnabled: boolean;
  collapsibleEnabled: boolean;
  spellcheckEnabled: boolean;

  // ノート一覧
  listLayout: NoteListLayout;
  defaultSortField: SortField;
  defaultSortDirection: SortDirection;
  showListPreview: boolean;
  showListTags: boolean;
  showListFolder: boolean;
  showListUpdatedAt: boolean;

  // ナビゲーション
  sidebarWidth: number;
  sidebarCollapsed: boolean;
  expandedFolderIds: string[];
  rightPanelDefaultOpen: boolean;
  showMobileBottomNav: boolean;

  // ノート情報表示項目
  infoFields: {
    createdAt: boolean;
    updatedAt: boolean;
    folder: boolean;
    tags: boolean;
    charCount: boolean;
    wordCount: boolean;
    attachmentCount: boolean;
    linkCount: boolean;
    favorite: boolean;
  };

  // 高度な機能トグル (データを削除せずに無効化可能)
  features: {
    noteLinks: boolean;
    backlinks: boolean;
    linkGraph: boolean;
    reusableBlocks: boolean;
    syncBlocks: boolean;
    smartViews: boolean;
    splitView: boolean;
    versionHistory: boolean;
    fullTextSearch: boolean;
    collapsible: boolean;
  };

  // 検索 & バックアップ
  saveSearchHistory: boolean;
  historyRetentionCount: number;
  historySnapshotIntervalMin: number;

  // アクセシビリティ
  highContrast: boolean;
  reducedMotion: boolean;
  strongFocusRing: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  id: 'app',
  schemaVersion: 1,
  onboardingCompleted: false,
  lastBackupAt: null,

  theme: 'light',
  accentColor: 'indigo',
  uiFontSize: 'medium',
  uiDensity: 'comfortable',
  cornerRadius: 'standard',
  animationsEnabled: true,

  editorFontSize: 16,
  editorLineHeight: 1.75,
  editorMaxWidth: 780,
  editorPadding: 32,
  toolbarItems: {
    fontSize: true,
    colorAndHighlight: true,
    alignAndIndent: true,
    taskList: true,
    codeAndMath: true,
    tableAndCallout: true,
  },
  showFloatingMenu: true,
  autosaveIntervalMs: 800,
  autoToc: true,
  codeSyntaxHighlight: true,
  mathPreviewEnabled: true,
  collapsibleEnabled: true,
  spellcheckEnabled: false,

  listLayout: 'card',
  defaultSortField: 'updatedAt',
  defaultSortDirection: 'desc',
  showListPreview: true,
  showListTags: true,
  showListFolder: true,
  showListUpdatedAt: true,

  sidebarWidth: 264,
  sidebarCollapsed: false,
  expandedFolderIds: [],
  rightPanelDefaultOpen: false,
  showMobileBottomNav: true,

  infoFields: {
    createdAt: true,
    updatedAt: true,
    folder: true,
    tags: true,
    charCount: true,
    wordCount: true,
    attachmentCount: true,
    linkCount: true,
    favorite: true,
  },

  features: {
    noteLinks: true,
    backlinks: true,
    linkGraph: true,
    reusableBlocks: true,
    syncBlocks: true,
    smartViews: true,
    splitView: true,
    versionHistory: true,
    fullTextSearch: true,
    collapsible: true,
  },

  saveSearchHistory: true,
  historyRetentionCount: 30,
  historySnapshotIntervalMin: 5,

  highContrast: false,
  reducedMotion: false,
  strongFocusRing: true,
};
