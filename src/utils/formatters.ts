import type { AccentPreset, AppSettings } from '../types/models';

export const ACCENT_PALETTES: Record<
  AccentPreset,
  {
    label: string;
    light: { primary: string; container: string; onContainer: string };
    dark: { primary: string; container: string; onContainer: string };
  }
> = {
  indigo: {
    label: 'インディゴ',
    light: { primary: '#5267B8', container: '#DFE3FF', onContainer: '#14225C' },
    dark: { primary: '#8FA4F5', container: '#2E3D7A', onContainer: '#DFE3FF' },
  },
  teal: {
    label: 'ティール',
    light: { primary: '#1F7A70', container: '#CBEFEA', onContainer: '#08332E' },
    dark: { primary: '#6FD1C5', container: '#184F49', onContainer: '#CBEFEA' },
  },
  plum: {
    label: 'プラム',
    light: { primary: '#76568A', container: '#F2DBFF', onContainer: '#2D153E' },
    dark: { primary: '#D6B5EB', container: '#4D3361', onContainer: '#F2DBFF' },
  },
  amber: {
    label: 'アンバー',
    light: { primary: '#A36114', container: '#FFDFBA', onContainer: '#361D00' },
    dark: { primary: '#F3B66F', container: '#5D3708', onContainer: '#FFDFBA' },
  },
  crimson: {
    label: 'クリムゾン',
    light: { primary: '#B33F52', container: '#FFD9DF', onContainer: '#3F0714' },
    dark: { primary: '#F597A6', container: '#691D2C', onContainer: '#FFD9DF' },
  },
  slate: {
    label: 'スレート',
    light: { primary: '#455A7A', container: '#DBE4F3', onContainer: '#102038' },
    dark: { primary: '#9DB5DB', container: '#2C3B54', onContainer: '#DBE4F3' },
  },
};

export const TAG_COLORS = [
  '#5267B8',
  '#1F7A70',
  '#76568A',
  '#B85D19',
  '#B33F52',
  '#2E7D32',
  '#0277BD',
  '#59647D',
];

export function formatDateTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat('ja-JP', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function formatRelativeDate(ts: number, now: number = Date.now()): string {
  const diffSec = Math.floor((now - ts) / 1000);
  if (diffSec < 60) return 'たった今';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}分前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}時間前`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}日前`;
  return new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(ts));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function applySettingsToDocument(settings: AppSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark =
    settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);

  root.classList.toggle('dark', isDark);
  root.classList.toggle('reduce-motion', !settings.animationsEnabled || settings.reducedMotion);
  root.classList.toggle('high-contrast', settings.highContrast);

  const palette = ACCENT_PALETTES[settings.accentColor] || ACCENT_PALETTES.indigo;
  const tone = isDark ? palette.dark : palette.light;
  root.style.setProperty('--md-primary', tone.primary);
  root.style.setProperty('--md-primary-container', tone.container);
  root.style.setProperty('--md-on-primary-container', tone.onContainer);

  const uiScale = settings.uiFontSize === 'small' ? 0.92 : settings.uiFontSize === 'large' ? 1.08 : 1;
  root.style.setProperty('--nb-ui-scale', String(uiScale));

  const radii =
    settings.cornerRadius === 'sharp'
      ? { sm: '4px', md: '6px', lg: '10px', xl: '14px' }
      : settings.cornerRadius === 'rounded'
      ? { sm: '12px', md: '18px', lg: '24px', xl: '30px' }
      : { sm: '8px', md: '14px', lg: '20px', xl: '26px' };
  root.style.setProperty('--nb-radius-sm', radii.sm);
  root.style.setProperty('--nb-radius-md', radii.md);
  root.style.setProperty('--nb-radius-lg', radii.lg);
  root.style.setProperty('--nb-radius-xl', radii.xl);

  root.style.setProperty('--nb-editor-font-size', `${settings.editorFontSize}px`);
  root.style.setProperty('--nb-editor-line-height', String(settings.editorLineHeight));
  root.style.setProperty('--nb-editor-max-width', `${settings.editorMaxWidth}px`);
  root.style.setProperty('--nb-editor-padding', `${settings.editorPadding}px`);
}
