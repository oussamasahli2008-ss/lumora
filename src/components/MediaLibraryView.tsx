import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  File as FileIcon,
  FolderOpen,
  Loader2,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  MediaAsset,
  MediaKind,
  collectDroppedMedia,
  createMediaAsset,
  formatMediaBytes,
  loadMediaLibrary,
  mergeImportedMedia,
  saveMediaLibrary,
} from '../lib/media';
import { CreativeLayout, CreativeViewProps, fieldClass, secondaryButtonClass } from './creativeShared';

const KIND_LABELS: Record<MediaKind | 'all', string> = {
  all: 'All files',
  image: 'Images',
  video: 'Video',
  audio: 'Audio',
  document: 'Documents',
  archive: 'Archives',
  font: 'Fonts',
  other: 'Other',
};

function MediaPreview({ asset }: { asset: MediaAsset }) {
  if (asset.kind === 'image') return <img src={asset.dataUrl} alt={asset.name} className="h-36 w-full bg-canvas object-cover" />;
  if (asset.kind === 'video') return <video src={asset.dataUrl} controls className="h-36 w-full bg-black object-contain" />;
  if (asset.kind === 'audio') return <div className="flex h-36 items-center justify-center bg-accent-soft p-4"><audio src={asset.dataUrl} controls className="w-full" /></div>;
  const Icon = asset.kind === 'document' ? FileIcon : asset.kind === 'font' ? FileIcon : FileIcon;
  return <div className="flex h-36 items-center justify-center bg-subtle text-ink-muted"><Icon className="h-10 w-10" /></div>;
}

export function MediaLibraryView(props: CreativeViewProps) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<MediaKind | 'all'>('all');
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void loadMediaLibrary().then((stored) => {
      if (active) setAssets(stored);
    }).catch((caught) => {
      if (active) setError(caught instanceof Error ? caught.message : 'Could not open the media library.');
    }).finally(() => {
      if (active) setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!folderInputRef.current) return;
    folderInputRef.current.setAttribute('webkitdirectory', '');
    folderInputRef.current.setAttribute('directory', '');
  }, []);

  useEffect(() => {
    if (!loaded) return;
    void saveMediaLibrary(assets).catch((caught) => {
      setError(caught instanceof Error ? caught.message : 'Could not save the media library.');
    });
  }, [assets, loaded]);

  const importEntries = async (entries: Array<{ file: File; path: string }>) => {
    if (importing || entries.length === 0) return;
    setImporting(true);
    setError('');
    setNotice('');
    setProgress({ done: 0, total: entries.length });
    const imported: MediaAsset[] = [];
    const rejected: Array<{ name: string; reason: string }> = [];
    for (let index = 0; index < entries.length; index += 1) {
      const entry = entries[index];
      try {
        imported.push(await createMediaAsset(entry.file, entry.path));
      } catch (caught) {
        rejected.push({ name: entry.file.name, reason: caught instanceof Error ? caught.message : 'Import failed.' });
      }
      setProgress({ done: index + 1, total: entries.length });
    }
    const result = mergeImportedMedia(assets, imported);
    setAssets(result.assets);
    setNotice(`${imported.length - result.duplicates} imported · ${result.duplicates} duplicates skipped${rejected.length ? ` · ${rejected.length} rejected` : ''}`);
    if (rejected.length > 0) setError(rejected.map((item) => `${item.name}: ${item.reason}`).join(' '));
    setImporting(false);
  };

  const importFiles = (files: FileList | File[]) => {
    const entries = Array.from(files).map((file) => ({ file, path: file.webkitRelativePath || file.name }));
    void importEntries(entries);
  };

  const drop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (importing) return;
    void collectDroppedMedia(event.dataTransfer).then((entries) => importEntries(entries)).catch((caught) => {
      setError(caught instanceof Error ? caught.message : 'Could not read the dropped folder.');
    });
  };

  const filtered = useMemo(() => assets.filter((asset) => {
    if (kind !== 'all' && asset.kind !== kind) return false;
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return `${asset.name} ${asset.path} ${asset.tags.join(' ')}`.toLowerCase().includes(needle);
  }), [assets, kind, query]);

  const updateTags = (id: string, value: string) => {
    setAssets((current) => current.map((asset) => asset.id === id ? {
      ...asset,
      tags: value.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 12),
      updatedAt: Date.now(),
    } : asset));
  };

  const remove = (id: string) => setAssets((current) => current.filter((asset) => asset.id !== id));

  return (
    <CreativeLayout
      {...props}
      title="Media library"
      actions={
        <div className="flex flex-wrap items-center gap-1.5">
          <input ref={fileInputRef} type="file" multiple className="hidden" onChange={(event) => { importFiles(event.target.files || []); event.target.value = ''; }} />
          <input ref={folderInputRef} type="file" multiple className="hidden" onChange={(event) => { importFiles(event.target.files || []); event.target.value = ''; }} />
          <button type="button" onClick={() => fileInputRef.current?.click()} disabled={importing} className={secondaryButtonClass}><Upload className="h-3.5 w-3.5" />Import files</button>
          <button type="button" onClick={() => folderInputRef.current?.click()} disabled={importing} className={secondaryButtonClass}><FolderOpen className="h-3.5 w-3.5" />Import folder</button>
        </div>
      }
    >
      <main className="min-w-0 flex-1 overflow-y-auto bg-subtle p-4 lg:p-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-5">
          <div
            onDragOver={(event) => event.preventDefault()}
            onDrop={drop}
            className="rounded-xl border border-dashed border-line bg-surface p-5 text-center"
          >
            <FolderOpen className="mx-auto h-6 w-6 text-accent" />
            <p className="mt-2 text-[13px] font-medium text-ink">Drop files or folders here</p>
            <p className="mt-1 text-[11.5px] text-ink-muted">Folder structure is preserved. Files up to 30 MB are stored locally in this browser.</p>
            {importing && <p className="mt-3 inline-flex items-center gap-2 text-[12px] text-accent"><Loader2 className="h-3.5 w-3.5 animate-spin" />Importing {progress.done} / {progress.total}</p>}
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, folder, or tag" className={`${fieldClass} ps-9`} />
            </div>
            <select value={kind} onChange={(event) => setKind(event.target.value as MediaKind | 'all')} className={`${fieldClass} w-auto min-w-36`}>
              {(Object.keys(KIND_LABELS) as Array<MediaKind | 'all'>).map((value) => <option key={value} value={value}>{KIND_LABELS[value]}</option>)}
            </select>
            <span className="inline-flex h-9 items-center rounded-md border border-line bg-surface px-3 text-[12px] text-ink-muted">{filtered.length} of {assets.length} assets</span>
          </div>

          {error && <div className="rounded-lg border border-status-err/30 bg-status-err-soft p-3 text-[12px] leading-relaxed text-status-err">{error}</div>}
          {notice && <div className="rounded-lg border border-line bg-surface p-3 text-[12px] text-ink-secondary">{notice}</div>}

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-surface px-6 py-16 text-center">
              <FileIcon className="mx-auto h-8 w-8 text-ink-muted" />
              <h2 className="mt-3 text-[14px] font-medium text-ink">{assets.length === 0 ? 'Your media library is empty' : 'No matching assets'}</h2>
              <p className="mt-1 text-[12px] text-ink-muted">{assets.length === 0 ? 'Import images, video, audio, documents, fonts, or archives to begin.' : 'Try another search or category.'}</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((asset) => (
                <article key={asset.id} className="overflow-hidden rounded-xl border border-line bg-surface">
                  <MediaPreview asset={asset} />
                  <div className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-[13px] font-medium text-ink" title={asset.path}>{asset.name}</h3>
                        <p className="mt-1 truncate font-mono text-[10.5px] text-ink-muted" title={asset.path}>{asset.path || 'root'}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-subtle px-2 py-1 text-[10px] text-ink-muted">{asset.kind}</span>
                    </div>
                    <p className="text-[11px] text-ink-muted">{formatMediaBytes(asset.size)} · {new Date(asset.createdAt).toLocaleDateString()}</p>
                    <input value={asset.tags.join(', ')} onChange={(event) => updateTags(asset.id, event.target.value)} placeholder="tags, separated by commas" className="h-8 w-full rounded-md border border-line bg-canvas px-2 text-[11px] text-ink" aria-label={`Tags for ${asset.name}`} />
                    <div className="flex items-center justify-end gap-1 border-t border-line pt-3">
                      <a href={asset.dataUrl} download={asset.name} className={`${secondaryButtonClass} no-underline`}><Download className="h-3.5 w-3.5" />Download</a>
                      <button type="button" onClick={() => remove(asset.id)} className={`${secondaryButtonClass} hover:text-status-err`}><Trash2 className="h-3.5 w-3.5" />Delete</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
          <p className="text-[11px] leading-relaxed text-ink-muted">This library is browser-local and does not yet synchronize files to an account or cloud bucket. Large imports are limited to 30 MB per file.</p>
        </div>
      </main>
    </CreativeLayout>
  );
}
