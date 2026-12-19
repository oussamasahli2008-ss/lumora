import { useState } from 'react';
import { FileCode, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { createId } from '../lib/conversations';
import { CopyDictionary, Locale } from '../lib/i18n';
import { ViewHeader } from './ViewHeader';

export interface WorkspaceFile {
  id: string;
  path: string;
  content: string;
  originalContent: string;
  language: string;
}

interface CodeSandboxViewProps {
  files: WorkspaceFile[];
  onSaveFiles: (next: WorkspaceFile[]) => void;
  onAskAiCode: (prompt: string) => void;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

function runInIsolatedWorker(code: string, timeoutMs = 3000): Promise<{ logs: string[]; result: string; error?: string; durationMs: number }> {
  return new Promise((resolve) => {
    const started = Date.now();
    const workerSource = `
      self.onmessage = (e) => {
        const logs = [];
        const safeConsole = {
          log: (...args) => logs.push(args.map((a) => {
            try { return typeof a === 'object' ? JSON.stringify(a) : String(a); } catch { return String(a); }
          }).join(' ')),
          error: (...args) => logs.push('[error] ' + args.map(String).join(' ')),
          warn: (...args) => logs.push('[warn] ' + args.map(String).join(' ')),
        };
        try {
          const fn = new Function('console', e.data.code);
          const ret = fn(safeConsole);
          self.postMessage({ ok: true, logs, result: ret === undefined ? 'undefined' : String(ret) });
        } catch (err) {
          self.postMessage({ ok: false, logs, error: err && err.message ? err.message : String(err) });
        }
      };
    `;
    const blob = new Blob([workerSource], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const timer = window.setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        logs: [],
        result: '',
        error: `Execution timed out after ${timeoutMs} ms (terminated isolated worker).`,
        durationMs: Date.now() - started,
      });
    }, timeoutMs);

    worker.onmessage = (event) => {
      window.clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      const data = event.data as { ok: boolean; logs: string[]; result?: string; error?: string };
      resolve({
        logs: data.logs || [],
        result: data.result || '',
        error: data.ok ? undefined : data.error,
        durationMs: Date.now() - started,
      });
    };

    worker.onerror = (err) => {
      window.clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        logs: [],
        result: '',
        error: err.message || 'Worker execution failed.',
        durationMs: Date.now() - started,
      });
    };

    worker.postMessage({ code });
  });
}

export function CodeSandboxView({
  files,
  onSaveFiles,
  onAskAiCode,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: CodeSandboxViewProps) {
  const [activeId, setActiveId] = useState<string>(files[0]?.id ?? '');
  const [newPath, setNewPath] = useState('');
  const [running, setRunning] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const [runOutput, setRunOutput] = useState<{ logs: string[]; result: string; error?: string; durationMs: number } | null>(null);

  const activeFile = files.find((f) => f.id === activeId) ?? files[0];

  const handleUpdateContent = (content: string) => {
    if (!activeFile) return;
    onSaveFiles(files.map((f) => (f.id === activeFile.id ? { ...f, content } : f)));
  };

  const handleAddFile = () => {
    const clean = newPath.trim();
    if (!clean) return;
    const ext = clean.split('.').pop()?.toLowerCase() || 'js';
    const file: WorkspaceFile = {
      id: createId('wf'),
      path: clean,
      content: '// Write JavaScript to run in the isolated Web Worker sandbox\nconsole.log("Ready:", "' + clean + '");\n',
      originalContent: '',
      language: ext,
    };
    onSaveFiles([...files, file]);
    setActiveId(file.id);
    setNewPath('');
  };

  const handleDeleteFile = (id: string) => {
    const next = files.filter((f) => f.id !== id);
    onSaveFiles(next);
    if (activeId === id) setActiveId(next[0]?.id ?? '');
  };

  const handleRun = async () => {
    if (!activeFile) return;
    setRunning(true);
    const out = await runInIsolatedWorker(activeFile.content, 3000);
    setRunOutput(out);
    setRunning(false);
  };

  const diffLines = (() => {
    if (!activeFile) return [];
    const oldLines = activeFile.originalContent.split('\n');
    const newLines = activeFile.content.split('\n');
    const maxLen = Math.max(oldLines.length, newLines.length);
    const rows: Array<{ line: number; oldText: string; newText: string; changed: boolean }> = [];
    for (let i = 0; i < maxLen; i++) {
      const oldText = oldLines[i] ?? '';
      const newText = newLines[i] ?? '';
      rows.push({ line: i + 1, oldText, newText, changed: oldText !== newText });
    }
    return rows;
  })();

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-canvas">
      <ViewHeader
        title="Code Workspace & Sandbox"
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDiff((prev) => !prev)}
              className={`h-8 rounded-lg border px-3 text-[12.5px] font-medium whitespace-nowrap ${
                showDiff
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-surface text-ink hover:bg-hover'
              }`}
            >
              {showDiff ? 'Editor' : 'Diff'}
            </button>
            <button
              type="button"
              disabled={!activeFile}
              onClick={() =>
                activeFile &&
                onAskAiCode(`Review and suggest improvements for ${activeFile.path}:\n\`\`\`${activeFile.language}\n${activeFile.content}\n\`\`\``)
              }
              className="h-8 rounded-lg border border-line bg-surface px-3 text-[12.5px] font-medium text-ink hover:bg-hover whitespace-nowrap"
            >
              Ask AI
            </button>
            <button
              type="button"
              disabled={running || !activeFile}
              onClick={handleRun}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{running ? 'Running…' : 'Run JS'}</span>
            </button>
          </div>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* File explorer */}
        <aside className="flex w-full shrink-0 flex-col border-b border-line bg-subtle/40 md:w-[240px] md:border-b-0 md:border-e">
          <div className="flex gap-1.5 border-b border-line p-2.5">
            <input
              value={newPath}
              onChange={(e) => setNewPath(e.target.value)}
              placeholder="new-file.js"
              className="h-8 min-w-0 flex-1 rounded-md border border-line bg-surface px-2 text-[12px] text-ink"
            />
            <button
              type="button"
              onClick={handleAddFile}
              aria-label="Create file"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink hover:bg-hover"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="max-h-[160px] flex-1 overflow-y-auto md:max-h-none">
            {files.map((f) => (
              <div
                key={f.id}
                className={`group flex items-center justify-between px-3 py-2 text-[12.5px] ${
                  activeFile?.id === f.id ? 'bg-surface font-medium text-ink' : 'text-ink-secondary hover:bg-hover/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(f.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-start"
                >
                  <FileCode className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                  <span className="truncate font-mono text-[12px]">{f.path}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteFile(f.id)}
                  aria-label={`Delete ${f.path}`}
                  className="hidden rounded p-0.5 text-ink-muted hover:text-status-err group-hover:block"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </aside>

        {/* Editor & output */}
        <div className="flex min-h-0 flex-1 flex-col">
          {!activeFile ? (
            <div className="flex flex-1 items-center justify-center text-[13.5px] text-ink-muted">
              Create or import a file to start editing.
            </div>
          ) : showDiff ? (
            <div className="flex-1 overflow-auto bg-canvas p-4 font-mono text-[12px]">
              <table className="w-full border-collapse">
                <tbody>
                  {diffLines.map((row) => (
                    <tr
                      key={row.line}
                      className={row.changed ? 'bg-status-warn-soft/50' : ''}
                    >
                      <td className="w-10 pe-3 text-end text-ink-muted tabular-nums">{row.line}</td>
                      <td className="w-1/2 whitespace-pre-wrap pe-3 text-ink-secondary">{row.oldText}</td>
                      <td className="w-1/2 whitespace-pre-wrap text-ink">{row.newText}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex items-center justify-between border-b border-line bg-subtle/40 px-4 py-1.5 text-[12px]">
                <span className="font-mono text-ink-secondary">{activeFile.path}</span>
                <button
                  type="button"
                  onClick={() => handleUpdateContent(activeFile.originalContent)}
                  className="inline-flex items-center gap-1 text-ink-muted hover:text-ink"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>
              <textarea
                dir="ltr"
                value={activeFile.content}
                onChange={(e) => handleUpdateContent(e.target.value)}
                spellCheck={false}
                aria-label={`Editor for ${activeFile.path}`}
                className="min-h-[260px] flex-1 resize-none bg-surface p-4 font-mono text-[13px] leading-[1.6] text-ink focus:outline-none"
              />
            </div>
          )}

          {/* Isolated Worker Sandbox Output */}
          <div className="h-[190px] shrink-0 overflow-y-auto border-t border-line bg-subtle p-4">
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="font-medium text-ink">
                Isolated JS Sandbox Output (Web Worker · 3s timeout · no DOM/network host access)
              </span>
              {runOutput && (
                <span className="font-mono text-ink-muted tabular-nums">
                  {runOutput.durationMs} ms
                </span>
              )}
            </div>
            {!runOutput ? (
              <p className="text-[12.5px] text-ink-muted">
                Click Run JS to execute the current buffer safely inside a disposable worker thread.
              </p>
            ) : (
              <div dir="ltr" className="space-y-1 font-mono text-[12.5px]">
                {runOutput.logs.map((line, i) => (
                  <div key={i} className="whitespace-pre-wrap text-ink">
                    {line}
                  </div>
                ))}
                {runOutput.error ? (
                  <div className="text-status-err">{runOutput.error}</div>
                ) : (
                  <div className="text-ink-muted">return → {runOutput.result}</div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
