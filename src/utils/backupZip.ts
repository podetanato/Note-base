import JSZip from 'jszip';
import type {
  AppSettings,
  Asset,
  Folder,
  Note,
  NoteHistory,
  ReusableBlock,
  SavedView,
  Tag,
} from '../types/models';
import { noteToHtml, noteToMarkdown } from './exporters';

export interface NotebaseJsonPayload {
  format: 'NOTEBASE_BACKUP_V1';
  exportedAt: number;
  notes: Note[];
  folders: Folder[];
  tags: Tag[];
  savedViews: SavedView[];
  reusableBlocks: ReusableBlock[];
  histories?: NoteHistory[];
  settings?: AppSettings;
  assetsMeta?: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    size: number;
    createdAt: number;
    dataBase64?: string;
  }>;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('ファイルの読み込みに失敗しました。'));
    reader.readAsDataURL(blob);
  });
}

export function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

export async function createJsonExportBlob(params: {
  notes: Note[];
  folders: Folder[];
  tags: Tag[];
  assets: Asset[];
  savedViews: SavedView[];
  reusableBlocks: ReusableBlock[];
  histories?: NoteHistory[];
  settings?: AppSettings;
  includeAssetData?: boolean;
}): Promise<Blob> {
  const assetsMeta = await Promise.all(
    params.assets.map(async (a) => ({
      id: a.id,
      fileName: a.fileName,
      mimeType: a.mimeType,
      size: a.size,
      createdAt: a.createdAt,
      dataBase64: params.includeAssetData ? await blobToBase64(a.blob) : undefined,
    }))
  );

  const payload: NotebaseJsonPayload = {
    format: 'NOTEBASE_BACKUP_V1',
    exportedAt: Date.now(),
    notes: params.notes,
    folders: params.folders,
    tags: params.tags,
    savedViews: params.savedViews,
    reusableBlocks: params.reusableBlocks,
    histories: params.histories,
    settings: params.settings,
    assetsMeta,
  };

  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

export async function createNotebaseZipBlob(params: {
  notes: Note[];
  folders: Folder[];
  tags: Tag[];
  assets: Asset[];
  savedViews: SavedView[];
  reusableBlocks: ReusableBlock[];
  histories?: NoteHistory[];
  settings?: AppSettings;
  includeMarkdownAndHtml?: boolean;
}): Promise<Blob> {
  const zip = new JSZip();

  const manifest = {
    format: 'NOTEBASE_ZIP_V1',
    exportedAt: Date.now(),
    noteCount: params.notes.length,
    folderCount: params.folders.length,
    tagCount: params.tags.length,
    assetCount: params.assets.length,
  };
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));

  const jsonData: NotebaseJsonPayload = {
    format: 'NOTEBASE_BACKUP_V1',
    exportedAt: Date.now(),
    notes: params.notes,
    folders: params.folders,
    tags: params.tags,
    savedViews: params.savedViews,
    reusableBlocks: params.reusableBlocks,
    histories: params.histories,
    settings: params.settings,
    assetsMeta: params.assets.map((a) => ({
      id: a.id,
      fileName: a.fileName,
      mimeType: a.mimeType,
      size: a.size,
      createdAt: a.createdAt,
    })),
  };
  zip.file('data.json', JSON.stringify(jsonData, null, 2));

  const assetsFolder = zip.folder('assets');
  const assetUrlMap = new Map<string, string>();
  const assetsById = new Map<string, Asset>();
  for (const a of params.assets) {
    assetsById.set(a.id, a);
    const safeName = `${a.id}_${a.fileName.replace(/[/\\?%*:|"<>]/g, '_')}`;
    assetsFolder?.file(safeName, a.blob);
    assetUrlMap.set(a.id, `../assets/${safeName}`);
  }

  if (params.includeMarkdownAndHtml !== false) {
    const notesById = new Map(params.notes.map((n) => [n.id, n]));
    const mdFolder = zip.folder('markdown');
    const htmlFolder = zip.folder('html');
    for (const note of params.notes) {
      const safeTitle = (note.title || '無題のノート').replace(/[/\\?%*:|"<>]/g, '_');
      const shortId = note.id.slice(0, 6);
      mdFolder?.file(
        `${safeTitle}_${shortId}.md`,
        noteToMarkdown(note, { notesById, assetsById, assetUrlMap })
      );
      htmlFolder?.file(
        `${safeTitle}_${shortId}.html`,
        noteToHtml(note, { notesById, assetsById, assetUrlMap })
      );
    }
  }

  return zip.generateAsync({ type: 'blob' });
}

export async function parseNotebaseZip(file: File): Promise<{
  payload: NotebaseJsonPayload;
  assets: Asset[];
}> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(file);
  } catch {
    throw new Error('ZIPファイルを読み込めませんでした。ファイルが破損しているか形式が正しくありません。');
  }

  const dataEntry = zip.file('data.json');
  if (!dataEntry) {
    throw new Error('NOTEBASE形式のZIPではありません（data.json が見つかりません）。');
  }

  let payload: NotebaseJsonPayload;
  try {
    const text = await dataEntry.async('string');
    payload = JSON.parse(text) as NotebaseJsonPayload;
  } catch {
    throw new Error('ZIP内の data.json の解析に失敗しました。');
  }

  if (payload.format !== 'NOTEBASE_BACKUP_V1' || !Array.isArray(payload.notes)) {
    throw new Error('対応していないNOTEBASEデータ形式です。');
  }

  const assets: Asset[] = [];
  for (const meta of payload.assetsMeta ?? []) {
    const safeName = `${meta.id}_${meta.fileName.replace(/[/\\?%*:|"<>]/g, '_')}`;
    const entry = zip.file(`assets/${safeName}`);
    if (entry) {
      const blob = await entry.async('blob');
      assets.push({
        id: meta.id,
        fileName: meta.fileName,
        mimeType: meta.mimeType,
        size: meta.size,
        createdAt: meta.createdAt,
        blob: new Blob([blob], { type: meta.mimeType }),
      });
    }
  }

  return { payload, assets };
}

export function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
