export const MEDIA_LIBRARY_STORAGE_KEY = 'lumora_media_library_v1';
export const MAX_MEDIA_FILE_BYTES = 30 * 1024 * 1024;

export type MediaKind = 'image' | 'video' | 'audio' | 'document' | 'archive' | 'font' | 'other';

export interface MediaAsset {
  id: string;
  name: string;
  path: string;
  size: number;
  mimeType: string;
  kind: MediaKind;
  dataUrl: string;
  checksum: string;
  folder: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface MediaImportResult {
  assets: MediaAsset[];
  duplicates: number;
  rejected: Array<{ name: string; reason: string }>;
}

export function classifyMedia(mimeType: string, name: string): MediaKind {
  const mime = mimeType.toLowerCase();
  const extension = name.split('.').pop()?.toLowerCase() || '';
  if (mime.startsWith('image/') || ['svg', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'].includes(extension)) return 'image';
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'm4v', 'ogv'].includes(extension)) return 'video';
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'webm'].includes(extension)) return 'audio';
  if (mime === 'application/zip' || mime === 'application/x-zip-compressed' || ['zip', 'rar', '7z', 'tar', 'gz'].includes(extension)) return 'archive';
  if (mime.includes('font') || ['ttf', 'otf', 'woff', 'woff2'].includes(extension)) return 'font';
  if (mime.startsWith('text/') || mime.includes('pdf') || mime.includes('document') || mime.includes('sheet') || mime.includes('presentation') || ['txt', 'md', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'json'].includes(extension)) return 'document';
  return 'other';
}

export function normalizeMediaPath(value: string): string {
  const normalized = value.replace(/\\/g, '/').split('/').filter(Boolean).join('/');
  if (!normalized || normalized.split('/').some((part) => part === '.' || part === '..')) return '';
  return normalized.slice(0, 1024);
}

export function mediaFolder(path: string): string {
  const normalized = normalizeMediaPath(path);
  const separator = normalized.lastIndexOf('/');
  return separator < 0 ? '' : normalized.slice(0, separator);
}

export function formatMediaBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(units.length - 1, Math.floor(Math.log(value) / Math.log(1024)));
  const amount = value / 1024 ** index;
  return `${amount >= 10 || index === 0 ? amount.toFixed(0) : amount.toFixed(1)} ${units[index]}`;
}

export function isDuplicateMedia(existing: MediaAsset[], candidate: Pick<MediaAsset, 'checksum' | 'name'>): boolean {
  return existing.some((asset) => asset.checksum === candidate.checksum && asset.name === candidate.name);
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('The file could not be read.'));
    reader.readAsDataURL(file);
  });
}

async function checksumBytes(bytes: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  const view = new Uint8Array(bytes);
  let hash = 2166136261;
  for (const byte of view) {
    hash ^= byte;
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a-${(hash >>> 0).toString(16)}`;
}

export async function createMediaAsset(file: File, suppliedPath?: string): Promise<MediaAsset> {
  if (file.size > MAX_MEDIA_FILE_BYTES) throw new Error(`${file.name} exceeds the 30 MB local import limit.`);
  const path = normalizeMediaPath(suppliedPath || file.webkitRelativePath || file.name);
  if (!path) throw new Error(`${file.name} has an unsafe or empty path.`);
  const [dataUrl, bytes, checksum] = await Promise.all([
    readAsDataUrl(file),
    file.arrayBuffer(),
    file.arrayBuffer().then(checksumBytes),
  ]);
  const now = Date.now();
  return {
    id: `media_${now.toString(36)}_${Math.random().toString(36).slice(2, 10)}`,
    name: file.name,
    path,
    size: file.size,
    mimeType: file.type || 'application/octet-stream',
    kind: classifyMedia(file.type, file.name),
    dataUrl,
    checksum,
    folder: mediaFolder(path),
    tags: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function mergeImportedMedia(existing: MediaAsset[], incoming: MediaAsset[]): MediaImportResult {
  const assets = [...existing];
  let duplicates = 0;
  for (const asset of incoming) {
    if (isDuplicateMedia(assets, asset)) {
      duplicates += 1;
      continue;
    }
    assets.unshift(asset);
  }
  return { assets, duplicates, rejected: [] };
}

function canUseIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('lumora-media-library', 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('library')) request.result.createObjectStore('library');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open media storage.'));
  });
}

export async function loadMediaLibrary(): Promise<MediaAsset[]> {
  if (!canUseIndexedDb()) {
    try {
      const raw = window.localStorage.getItem(MEDIA_LIBRARY_STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed as MediaAsset[] : [];
    } catch {
      return [];
    }
  }
  const database = await openDatabase();
  try {
    return await new Promise<MediaAsset[]>((resolve, reject) => {
      const transaction = database.transaction('library', 'readonly');
      const request = transaction.objectStore('library').get('assets');
      request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result as MediaAsset[] : []);
      request.onerror = () => reject(request.error || new Error('Could not read media storage.'));
    });
  } finally {
    database.close();
  }
}

export async function saveMediaLibrary(assets: MediaAsset[]): Promise<void> {
  if (!canUseIndexedDb()) {
    window.localStorage.setItem(MEDIA_LIBRARY_STORAGE_KEY, JSON.stringify(assets));
    return;
  }
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('library', 'readwrite');
      transaction.objectStore('library').put(assets, 'assets');
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error('Could not save media storage.'));
      transaction.onabort = () => reject(transaction.error || new Error('Media storage was interrupted.'));
    });
  } finally {
    database.close();
  }
}

interface DropFileEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file(callback: (file: File) => void, errorCallback: (error: unknown) => void): void;
  createReader(): {
    readEntries(callback: (entries: DropFileEntry[]) => void, errorCallback: (error: unknown) => void): void;
  };
  fullPath: string;
}

async function readDirectoryEntries(reader: ReturnType<DropFileEntry['createReader']>): Promise<DropFileEntry[]> {
  const entries: DropFileEntry[] = [];
  while (true) {
    const batch = await new Promise<DropFileEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (batch.length === 0) return entries;
    entries.push(...batch);
  }
}

async function collectEntry(entry: DropFileEntry, parentPath = ''): Promise<Array<{ file: File; path: string }>> {
  const path = normalizeMediaPath(`${parentPath}${entry.name}`);
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) => entry.file(resolve, reject));
    return [{ file, path }];
  }
  if (!entry.isDirectory) return [];
  const reader = entry.createReader();
  const children = await readDirectoryEntries(reader);
  const nested = await Promise.all(children.map((child) => collectEntry(child, `${path}/`)));
  return nested.flat();
}

export async function collectDroppedMedia(dataTransfer: DataTransfer): Promise<Array<{ file: File; path: string }>> {
  const items = Array.from(dataTransfer.items);
  const entries: DropFileEntry[] = [];
  for (const item of items) {
    const converter = item as unknown as { webkitGetAsEntry?: () => DropFileEntry | null };
    const entry = converter.webkitGetAsEntry?.() || null;
    if (entry) entries.push(entry);
  }
  if (entries.length > 0) {
    const collected = await Promise.all(entries.map((entry) => collectEntry(entry)));
    return collected.flat();
  }
  return Array.from(dataTransfer.files).map((file) => ({ file, path: normalizeMediaPath(file.webkitRelativePath || file.name) }));
}
