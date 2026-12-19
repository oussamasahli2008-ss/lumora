import React, { useMemo, useRef, useState } from 'react';
import {
  FolderUp,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  KnowledgeChunk,
  KnowledgeFile,
  MemoryItem,
  buildKnowledgeGraph,
  chunkTextContent,
  classifyFileKind,
  searchKnowledgeChunks,
} from '../lib/knowledge';
import { createId, formatFileSize } from '../lib/conversations';
import { CopyDictionary, Locale } from '../lib/i18n';
import { ViewHeader } from './ViewHeader';

interface KnowledgeViewProps {
  files: KnowledgeFile[];
  chunks: KnowledgeChunk[];
  memories: MemoryItem[];
  onImportFiles: (newFiles: KnowledgeFile[], newChunks: KnowledgeChunk[]) => void;
  onDeleteFile: (id: string) => void;
  onAddMemory: (item: MemoryItem) => void;
  onToggleMemory: (id: string) => void;
  onDeleteMemory: (id: string) => void;
  onAskAboutContext: (question: string, contextText: string) => void;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

const TEXT_EXT_RE = /\.(txt|md|markdown|json|csv|tsv|xml|html|css|js|jsx|ts|tsx|py|go|rs|java|c|cpp|h|sql|sh|yaml|yml|env|toml|ini|log)$/i;

export function KnowledgeView({
  files,
  chunks,
  memories,
  onImportFiles,
  onDeleteFile,
  onAddMemory,
  onToggleMemory,
  onDeleteMemory,
  onAskAboutContext,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: KnowledgeViewProps) {
  const [tab, setTab] = useState<'files' | 'memory' | 'graph'>('files');
  const [searchQuery, setSearchQuery] = useState('');
  const [projectName, setProjectName] = useState('Workspace');
  const [ingesting, setIngesting] = useState(false);
  const [ingestStatus, setIngestStatus] = useState<string | null>(null);
  const [folderFilter, setFolderFilter] = useState('');

  // Memory form
  const [memTitle, setMemTitle] = useState('');
  const [memContent, setMemContent] = useState('');
  const [memScope, setMemScope] = useState<'personal' | 'project'>('project');
  const [memCategory, setMemCategory] = useState<MemoryItem['category']>('decision');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const folders = useMemo(
    () => Array.from(new Set(files.map((f) => f.folder))).sort(),
    [files]
  );

  const searchHits = useMemo(
    () => (searchQuery.trim() ? searchKnowledgeChunks(chunks, searchQuery, { folderPrefix: folderFilter, limit: 12 }) : []),
    [chunks, searchQuery, folderFilter]
  );

  const graph = useMemo(() => buildKnowledgeGraph(files, memories), [files, memories]);

  const processSelectedFiles = async (fileList: FileList | File[]) => {
    const arr = Array.from(fileList);
    if (arr.length === 0) return;
    setIngesting(true);
    setIngestStatus(null);

    const newFiles: KnowledgeFile[] = [];
    const newChunks: KnowledgeChunk[] = [];
    let indexedCount = 0;

    for (const file of arr.slice(0, 150)) {
      const relPath =
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      const slashIdx = relPath.lastIndexOf('/');
      const folder = slashIdx > -1 ? relPath.slice(0, slashIdx) : '/';
      const kind = classifyFileKind(file.name, file.type || '');
      const id = createId('kfile');

      const readableText =
        file.type.startsWith('text/') ||
        file.type === 'application/json' ||
        TEXT_EXT_RE.test(file.name);

      if (readableText && file.size <= 1_500_000) {
        try {
          const text = await file.text();
          const fileChunks = chunkTextContent(id, relPath, text);
          newChunks.push(...fileChunks);
          newFiles.push({
            id,
            name: file.name,
            path: relPath,
            folder,
            mimeType: file.type || 'text/plain',
            size: file.size,
            project: projectName.trim() || 'Workspace',
            kind,
            contentPreview: text.slice(0, 240),
            chunkCount: fileChunks.length,
            status: 'indexed',
            importedAt: Date.now(),
          });
          indexedCount += 1;
        } catch {
          newFiles.push({
            id,
            name: file.name,
            path: relPath,
            folder,
            mimeType: file.type || 'application/octet-stream',
            size: file.size,
            project: projectName.trim() || 'Workspace',
            kind,
            contentPreview: '',
            chunkCount: 0,
            status: 'error',
            error: 'Could not read file text.',
            importedAt: Date.now(),
          });
        }
      } else {
        newFiles.push({
          id,
          name: file.name,
          path: relPath,
          folder,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          project: projectName.trim() || 'Workspace',
          kind,
          contentPreview: 'Metadata indexed. Binary extraction (OCR/PDF/Media) requires a server parser or direct multimodal attachment.',
          chunkCount: 0,
          status: 'metadata-only',
          importedAt: Date.now(),
        });
      }
    }

    onImportFiles(newFiles, newChunks);
    setIngesting(false);
    setIngestStatus(`Imported ${newFiles.length} file(s) (${indexedCount} full-text indexed, ${newChunks.length} searchable chunks).`);
  };

  const handleAddMem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memTitle.trim() || !memContent.trim()) return;
    onAddMemory({
      id: createId('mem'),
      scope: memScope,
      project: projectName.trim() || 'Workspace',
      category: memCategory,
      title: memTitle.trim(),
      content: memContent.trim(),
      source: 'Manual entry',
      enabled: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    setMemTitle('');
    setMemContent('');
  };

  const askAboutSearchHits = () => {
    if (!searchQuery.trim() || searchHits.length === 0) return;
    const context = searchHits
      .slice(0, 6)
      .map((h) => `[Source: ${h.chunk.path} #${h.chunk.index + 1}]\n${h.chunk.text}`)
      .join('\n\n---\n\n');
    onAskAboutContext(searchQuery.trim(), context);
  };

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-canvas">
      <ViewHeader
        title="Knowledge, Folders & Memory"
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
        actions={
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) void processSelectedFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              className="hidden"
              {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
              onChange={(e) => {
                if (e.target.files) void processSelectedFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[12.5px] font-medium text-ink hover:bg-hover whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Files</span>
            </button>
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover whitespace-nowrap"
            >
              <FolderUp className="h-3.5 w-3.5" />
              <span>Import folder</span>
            </button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto px-4 py-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-[1120px] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-subtle p-1">
              <button
                type="button"
                onClick={() => setTab('files')}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap ${
                  tab === 'files' ? 'bg-surface text-ink surface-shadow' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Files & Folder Search ({files.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('memory')}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap ${
                  tab === 'memory' ? 'bg-surface text-ink surface-shadow' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Long-Term Memory ({memories.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('graph')}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap ${
                  tab === 'graph' ? 'bg-surface text-ink surface-shadow' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Knowledge Graph ({graph.nodes.length})
              </button>
            </div>

            <div className="flex items-center gap-2 text-[12.5px]">
              <label htmlFor="kb-project" className="text-ink-muted">
                Project scope
              </label>
              <input
                id="kb-project"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="h-8 w-[160px] rounded-md border border-line bg-surface px-2.5 text-[12.5px] text-ink"
              />
            </div>
          </div>

          {ingestStatus && (
            <div className="rounded-lg border border-line bg-subtle px-4 py-2.5 text-[13px] text-ink-secondary">
              {ingestStatus}
            </div>
          )}

          {tab === 'files' && (
            <div className="space-y-5">
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.files) void processSelectedFiles(e.dataTransfer.files);
                }}
                className="rounded-xl border border-dashed border-line-strong bg-subtle/40 px-6 py-7 text-center text-[13.5px] text-ink-secondary"
              >
                {ingesting
                  ? 'Indexing folder hierarchy and generating searchable chunks…'
                  : 'Drag and drop files here, or use Import folder to recursively index a project directory (source code, Markdown, TXT, JSON, CSV).'}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative min-w-[240px] flex-1">
                  <Search className="pointer-events-none absolute top-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search across all indexed files and folders…"
                    className="h-9 w-full rounded-lg border border-line bg-surface ps-9 pe-3 text-[13px] text-ink"
                  />
                </div>
                {folders.length > 0 && (
                  <select
                    value={folderFilter}
                    onChange={(e) => setFolderFilter(e.target.value)}
                    className="h-9 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink"
                  >
                    <option value="">All folders</option>
                    {folders.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  disabled={!searchQuery.trim() || searchHits.length === 0}
                  onClick={askAboutSearchHits}
                  className="h-9 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 whitespace-nowrap"
                >
                  Ask AI about matches
                </button>
              </div>

              {searchQuery.trim() && (
                <div className="space-y-2 rounded-xl border border-line bg-surface p-4">
                  <div className="text-[12.5px] font-semibold text-ink">
                    Search hits ({searchHits.length})
                  </div>
                  {searchHits.length === 0 ? (
                    <p className="text-[13px] text-ink-muted">No matching chunks found.</p>
                  ) : (
                    searchHits.map((hit) => (
                      <div key={hit.chunk.id} className="border-t border-line pt-2.5 text-[12.5px]">
                        <div className="flex items-center justify-between font-mono text-[11.5px] text-accent">
                          <span>{hit.chunk.path} (chunk #{hit.chunk.index + 1})</span>
                          <span className="tabular-nums text-ink-muted">score {hit.score}</span>
                        </div>
                        <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-ink-secondary">
                          {hit.chunk.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}

              <div className="overflow-x-auto rounded-lg border border-line bg-surface">
                {files.length === 0 ? (
                  <div className="px-6 py-10 text-center text-[13.5px] text-ink-muted">
                    No files indexed yet. Import a file or entire folder to enable cross-document search and citations.
                  </div>
                ) : (
                  <table className="w-full border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-line bg-subtle text-ink-muted">
                        <th className="px-4 py-2.5 text-start text-[12px] font-medium">Path</th>
                        <th className="px-4 py-2.5 text-start text-[12px] font-medium">Type</th>
                        <th className="px-4 py-2.5 text-end text-[12px] font-medium">Size</th>
                        <th className="px-4 py-2.5 text-end text-[12px] font-medium">Chunks</th>
                        <th className="px-4 py-2.5 text-start text-[12px] font-medium">Status</th>
                        <th className="px-4 py-2.5 text-end text-[12px] font-medium">Remove</th>
                      </tr>
                    </thead>
                    <tbody>
                      {files.map((f) => (
                        <tr key={f.id} className="border-b border-line last:border-b-0">
                          <td className="px-4 py-2.5 font-mono text-[12px] text-ink">{f.path}</td>
                          <td className="px-4 py-2.5 text-ink-secondary">{f.kind}</td>
                          <td className="px-4 py-2.5 text-end font-mono text-[12px] text-ink-secondary tabular-nums whitespace-nowrap">
                            {formatFileSize(f.size)}
                          </td>
                          <td className="px-4 py-2.5 text-end font-mono text-[12px] text-ink-secondary tabular-nums">
                            {f.chunkCount}
                          </td>
                          <td className="px-4 py-2.5 text-[12px] text-ink-secondary whitespace-nowrap">
                            {f.status}
                          </td>
                          <td className="px-4 py-2.5 text-end">
                            <button
                              type="button"
                              onClick={() => onDeleteFile(f.id)}
                              aria-label={`Delete ${f.name}`}
                              className="rounded p-1 text-ink-muted hover:text-status-err"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {tab === 'memory' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddMem}
                className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2"
              >
                <input
                  required
                  value={memTitle}
                  onChange={(e) => setMemTitle(e.target.value)}
                  placeholder="Memory title (e.g. API pagination standard)"
                  className="h-9 rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink"
                />
                <div className="flex gap-2">
                  <select
                    value={memScope}
                    onChange={(e) => setMemScope(e.target.value as 'personal' | 'project')}
                    className="h-9 flex-1 rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink"
                  >
                    <option value="project">Project memory</option>
                    <option value="personal">Personal memory</option>
                  </select>
                  <select
                    value={memCategory}
                    onChange={(e) => setMemCategory(e.target.value as MemoryItem['category'])}
                    className="h-9 flex-1 rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink"
                  >
                    <option value="decision">Decision</option>
                    <option value="architecture">Architecture</option>
                    <option value="preference">Preference</option>
                    <option value="fact">Fact</option>
                    <option value="workflow">Workflow</option>
                  </select>
                </div>
                <textarea
                  required
                  rows={2}
                  value={memContent}
                  onChange={(e) => setMemContent(e.target.value)}
                  placeholder="Content remembered when Memory is enabled in Chat…"
                  className="sm:col-span-2 rounded-lg border border-line bg-canvas p-3 text-[13px] text-ink"
                />
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Save memory</span>
                  </button>
                </div>
              </form>

              <div className="divide-y divide-line rounded-xl border border-line bg-surface">
                {memories.map((m) => (
                  <div key={m.id} className="flex flex-wrap items-start justify-between gap-4 p-4">
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-semibold text-ink">{m.title}</div>
                      <div className="mt-0.5 text-[12px] text-ink-muted">
                        {m.scope} · {m.category} · {m.project}
                      </div>
                      <p className="mt-1.5 text-[13px] leading-[1.6] text-ink-secondary">{m.content}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleMemory(m.id)}
                        className={`h-7 rounded-md border px-2.5 text-[12px] font-medium ${
                          m.enabled
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-line bg-subtle text-ink-muted'
                        }`}
                      >
                        {m.enabled ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMemory(m.id)}
                        aria-label={`Delete memory ${m.title}`}
                        className="rounded p-1.5 text-ink-muted hover:text-status-err"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'graph' && (
            <div className="rounded-xl border border-line bg-surface p-5">
              <div className="mb-3 flex items-center justify-between text-[13px]">
                <span className="font-semibold text-ink">
                  Entity Relationship Graph ({graph.nodes.length} nodes · {graph.edges.length} links)
                </span>
                <span className="text-[12px] text-ink-muted">
                  Projects · Folders · Files · Memories
                </span>
              </div>
              {graph.nodes.length === 0 ? (
                <p className="py-12 text-center text-[13.5px] text-ink-muted">
                  Import folders or add memories to visualize relationships.
                </p>
              ) : (
                <svg
                  viewBox="0 0 840 380"
                  className="h-[380px] w-full rounded-lg border border-line bg-canvas"
                  role="img"
                  aria-label="Knowledge Graph"
                >
                  {(() => {
                    const positions = new Map<string, { x: number; y: number }>();
                    const total = graph.nodes.length;
                    graph.nodes.forEach((n, idx) => {
                      const angle = (idx / Math.max(total, 1)) * Math.PI * 2;
                      const rx = n.type === 'project' ? 120 : n.type === 'folder' ? 230 : 320;
                      const ry = n.type === 'project' ? 60 : n.type === 'folder' ? 115 : 150;
                      positions.set(n.id, {
                        x: 420 + Math.cos(angle) * rx,
                        y: 190 + Math.sin(angle) * ry,
                      });
                    });
                    return (
                      <>
                        {graph.edges.map((e, idx) => {
                          const s = positions.get(e.source);
                          const t = positions.get(e.target);
                          if (!s || !t) return null;
                          return (
                            <line
                              key={`${e.source}-${e.target}-${idx}`}
                              x1={s.x}
                              y1={s.y}
                              x2={t.x}
                              y2={t.y}
                              stroke="var(--border-strong)"
                              strokeWidth="1"
                            />
                          );
                        })}
                        {graph.nodes.map((n) => {
                          const pos = positions.get(n.id)!;
                          const fill =
                            n.type === 'project'
                              ? 'var(--accent-primary)'
                              : n.type === 'memory'
                                ? 'var(--status-ok)'
                                : n.type === 'folder'
                                  ? 'var(--status-warn)'
                                  : 'var(--bg-surface)';
                          return (
                            <g key={n.id} transform={`translate(${pos.x}, ${pos.y})`}>
                              <circle
                                r={n.type === 'project' ? 11 : 7}
                                fill={fill}
                                stroke="var(--border-strong)"
                                strokeWidth="1.2"
                              />
                              <text
                                y={20}
                                textAnchor="middle"
                                fontSize="10.5"
                                fill="var(--text-secondary)"
                              >
                                {n.label.slice(0, 18)}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    );
                  })()}
                </svg>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
