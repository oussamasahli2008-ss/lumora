import { useRef, useState } from 'react';
import {
  Copy,
  Download,
  Loader2,
  Play,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ApiAuthType,
  ApiConnection,
  ApiMethod,
  ApiTestLog,
  exportApiConnectionsSafely,
  importOpenApiSpec,
} from '../lib/apiHub';
import { createId } from '../lib/conversations';
import { CopyDictionary, Locale } from '../lib/i18n';
import { ViewHeader } from './ViewHeader';

interface ApiHubViewProps {
  connections: ApiConnection[];
  onSaveConnections: (next: ApiConnection[]) => void;
  onRecordUsage: (entry: {
    category: 'api-hub';
    modelId: string;
    inputText: string;
    outputText: string;
    durationMs: number;
    ok: boolean;
    error?: string;
  }) => void;
  onPushNotification: (level: 'info' | 'warning' | 'error' | 'approval', title: string, body: string) => void;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

interface ProxyResponse {
  ok: boolean;
  status: number;
  statusText?: string;
  durationMs: number;
  headers?: Record<string, string>;
  body?: string;
  truncated?: boolean;
  error?: string;
}

export function ApiHubView({
  connections,
  onSaveConnections,
  onRecordUsage,
  onPushNotification,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: ApiHubViewProps) {
  const [selectedId, setSelectedId] = useState<string>(connections[0]?.id ?? '');
  const [headersText, setHeadersText] = useState<string>(() =>
    JSON.stringify(connections[0]?.headers ?? {}, null, 2)
  );
  const [testing, setTesting] = useState(false);
  const [response, setResponse] = useState<ProxyResponse | null>(null);
  const [logs, setLogs] = useState<ApiTestLog[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [notice, setNotice] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const selected = connections.find((c) => c.id === selectedId) ?? connections[0] ?? null;

  const selectConnection = (conn: ApiConnection) => {
    setSelectedId(conn.id);
    setHeadersText(JSON.stringify(conn.headers ?? {}, null, 2));
    setResponse(null);
    setNotice('');
  };

  const updateSelected = (patch: Partial<ApiConnection>) => {
    if (!selected) return;
    const next = connections.map((c) =>
      c.id === selected.id ? { ...c, ...patch, updatedAt: Date.now() } : c
    );
    onSaveConnections(next);
  };

  const handleAdd = () => {
    const conn: ApiConnection = {
      id: createId('api'),
      name: 'New API Endpoint',
      providerName: 'Custom Service',
      protocol: 'rest',
      baseUrl: 'https://httpbin.org',
      endpoint: '/get',
      method: 'GET',
      authType: 'none',
      envVarName: '',
      authHeaderName: 'Authorization',
      headers: { Accept: 'application/json' },
      defaultBody: '',
      timeoutMs: 12000,
      retries: 0,
      streaming: false,
      notes: '',
      assignedAgents: [],
      updatedAt: Date.now(),
    };
    onSaveConnections([conn, ...connections]);
    selectConnection(conn);
  };

  const handleDuplicate = () => {
    if (!selected) return;
    const copyConn: ApiConnection = {
      ...selected,
      id: createId('api'),
      name: `${selected.name} (Copy)`,
      updatedAt: Date.now(),
    };
    onSaveConnections([copyConn, ...connections]);
    selectConnection(copyConn);
  };

  const handleDelete = () => {
    if (!selected) return;
    const next = connections.filter((c) => c.id !== selected.id);
    onSaveConnections(next);
    if (next[0]) {
      selectConnection(next[0]);
    } else {
      setSelectedId('');
    }
  };

  const handleRunTest = async () => {
    if (!selected || testing) return;
    let parsedHeaders: Record<string, string> = {};
    try {
      const obj = JSON.parse(headersText || '{}') as unknown;
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        parsedHeaders = obj as Record<string, string>;
      }
    } catch {
      setNotice('Headers JSON is invalid. Fix JSON syntax before sending.');
      return;
    }

    updateSelected({ headers: parsedHeaders });
    const fullUrl = `${selected.baseUrl.replace(/\/+$/, '')}/${selected.endpoint.replace(/^\/+/, '')}`;
    setTesting(true);
    setNotice('');
    setResponse(null);
    const started = Date.now();

    try {
      const res = await fetch('/api/hub/proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: fullUrl,
          method: selected.method,
          headers: parsedHeaders,
          body: selected.defaultBody,
          authType: selected.authType,
          envVarName: selected.envVarName,
          authHeaderName: selected.authHeaderName,
          timeoutMs: selected.timeoutMs,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as ProxyResponse;
      const durationMs = data.durationMs ?? Date.now() - started;
      const normalized: ProxyResponse = {
        ok: Boolean(data.ok) && res.ok,
        status: data.status ?? res.status,
        statusText: data.statusText,
        durationMs,
        headers: data.headers,
        body: data.body,
        truncated: data.truncated,
        error: data.error,
      };
      setResponse(normalized);
      updateSelected({
        lastTestedAt: Date.now(),
        lastStatus: normalized.status,
        lastLatencyMs: normalized.durationMs,
      });
      setLogs((prev) => [
        {
          id: createId('log'),
          connectionId: selected.id,
          connectionName: selected.name,
          method: selected.method,
          url: fullUrl,
          status: normalized.status,
          durationMs: normalized.durationMs,
          ok: normalized.ok,
          timestamp: Date.now(),
          summary: normalized.error || normalized.statusText || (normalized.ok ? 'OK' : 'Error'),
        },
        ...prev.slice(0, 29),
      ]);
      onRecordUsage({
        category: 'api-hub',
        modelId: selected.providerName,
        inputText: fullUrl,
        outputText: normalized.body?.slice(0, 200) || '',
        durationMs: normalized.durationMs,
        ok: normalized.ok,
        error: normalized.error,
      });
      if (!normalized.ok) {
        onPushNotification('warning', `API test returned ${normalized.status}`, selected.name);
      }
    } catch {
      setResponse({
        ok: false,
        status: 0,
        durationMs: Date.now() - started,
        error: 'Could not reach the server API proxy route.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleExport = () => {
    const json = exportApiConnectionsSafely(connections);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `ai-studio-api-hub-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice('Exported secret-free API registry.');
  };

  const handleApplyImport = () => {
    const result = importOpenApiSpec(importText);
    if (result.connections.length === 0) {
      setNotice(result.warnings.join(' ') || 'No endpoints found in specification.');
      return;
    }
    const next = [...result.connections, ...connections];
    onSaveConnections(next);
    selectConnection(result.connections[0]);
    setImportOpen(false);
    setImportText('');
    setNotice(
      `Imported ${result.connections.length} endpoint${result.connections.length === 1 ? '' : 's'}.` +
        (result.warnings.length ? ` ${result.warnings.join(' ')}` : '')
    );
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <ViewHeader
        title={copy.nav.apihub}
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
        actions={
          <>
            <button
              type="button"
              onClick={() => setImportOpen((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-[12.5px] text-ink-secondary hover:bg-hover hover:text-ink whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import OpenAPI</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-[12.5px] text-ink-secondary hover:bg-hover hover:text-ink whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New endpoint</span>
            </button>
          </>
        }
      />

      {importOpen && (
        <div className="border-b border-line bg-surface px-4 py-4 lg:px-8">
          <div className="mx-auto max-w-5xl space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-medium text-ink">
                Paste an OpenAPI 3.x JSON document or a Studio API Hub export
              </p>
              <div className="flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setImportText(await f.text());
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="text-[12px] text-accent hover:underline"
                >
                  Load .json file
                </button>
              </div>
            </div>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={5}
              placeholder='{"openapi":"3.0.0","info":{"title":"Service"},"servers":[{"url":"https://api.example.com"}],"paths":{...}}'
              className="w-full rounded-md border border-line bg-canvas p-2.5 font-mono text-[12px] text-ink"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="h-8 rounded-md px-3 text-[12.5px] text-ink-secondary hover:bg-hover"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyImport}
                className="h-8 rounded-md bg-accent px-3 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover"
              >
                Import endpoints
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Connection list */}
        <aside className="hidden w-[280px] shrink-0 flex-col border-e border-line bg-canvas overflow-y-auto md:flex">
          <div className="p-3 space-y-1">
            {connections.map((conn) => {
              const active = selected?.id === conn.id;
              return (
                <button
                  key={conn.id}
                  type="button"
                  onClick={() => selectConnection(conn)}
                  className={`flex w-full flex-col gap-1 rounded-lg px-3 py-2.5 text-start transition-colors ${
                    active ? 'bg-surface border border-line surface-shadow' : 'hover:bg-hover border border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[13px] font-medium text-ink">{conn.name}</span>
                    <span className="font-mono text-[11px] font-medium text-accent shrink-0">{conn.method}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11.5px] text-ink-muted">
                    <span className="truncate">{conn.providerName}</span>
                    {conn.lastLatencyMs !== undefined && (
                      <span className="font-mono tabular-nums shrink-0">{conn.lastLatencyMs}ms</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Inspector & testing studio */}
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto px-4 py-6 lg:px-8">
          <div className="mx-auto w-full max-w-4xl space-y-6">
            {notice && (
              <div className="rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[12.5px] text-ink-secondary">
                {notice}
              </div>
            )}

            {!selected ? (
              <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center text-[13px] text-ink-muted">
                Add an endpoint or import an OpenAPI specification to begin testing.
              </div>
            ) : (
              <>
                <div className="space-y-4 rounded-lg border border-line bg-surface p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        value={selected.name}
                        onChange={(e) => updateSelected({ name: e.target.value })}
                        className="w-full bg-transparent font-display text-[16px] font-semibold text-ink focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleDuplicate}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-line px-2.5 text-[12px] text-ink-secondary hover:bg-hover hover:text-ink"
                      >
                        <Copy className="h-3.5 w-3.5" /> Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={handleDelete}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-line px-2.5 text-[12px] text-ink-secondary hover:bg-status-err-soft hover:text-status-err"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-[11.5px] text-ink-muted">Method</label>
                      <select
                        value={selected.method}
                        onChange={(e) => updateSelected({ method: e.target.value as ApiMethod })}
                        className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 font-mono text-[12.5px] text-ink"
                      >
                        {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const).map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11.5px] text-ink-muted">Provider</label>
                      <input
                        type="text"
                        value={selected.providerName}
                        onChange={(e) => updateSelected({ providerName: e.target.value })}
                        className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11.5px] text-ink-muted">Auth mode</label>
                      <select
                        value={selected.authType}
                        onChange={(e) => updateSelected({ authType: e.target.value as ApiAuthType })}
                        className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[12.5px] text-ink"
                      >
                        <option value="none">None</option>
                        <option value="bearer-env">Bearer (server env)</option>
                        <option value="header-env">Header (server env)</option>
                        <option value="query-env">Query api_key (env)</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11.5px] text-ink-muted">Server env variable</label>
                      <input
                        type="text"
                        value={selected.envVarName}
                        onChange={(e) => updateSelected({ envVarName: e.target.value.toUpperCase() })}
                        placeholder="OPENROUTER_API_KEY"
                        disabled={selected.authType === 'none'}
                        className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 font-mono text-[12px] text-ink disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
                    <div>
                      <label className="mb-1 block text-[11.5px] text-ink-muted">Base URL</label>
                      <input
                        type="text"
                        value={selected.baseUrl}
                        onChange={(e) => updateSelected({ baseUrl: e.target.value })}
                        className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 font-mono text-[12.5px] text-ink"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11.5px] text-ink-muted">Path</label>
                      <input
                        type="text"
                        value={selected.endpoint}
                        onChange={(e) => updateSelected({ endpoint: e.target.value })}
                        className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 font-mono text-[12.5px] text-ink"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11.5px] text-ink-muted">Headers (JSON)</label>
                      <textarea
                        value={headersText}
                        onChange={(e) => setHeadersText(e.target.value)}
                        rows={4}
                        className="w-full rounded-md border border-line bg-canvas p-2.5 font-mono text-[12px] text-ink"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11.5px] text-ink-muted">Request body</label>
                      <textarea
                        value={selected.defaultBody}
                        onChange={(e) => updateSelected({ defaultBody: e.target.value })}
                        rows={4}
                        placeholder='{"example": true}'
                        className="w-full rounded-md border border-line bg-canvas p-2.5 font-mono text-[12px] text-ink"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <p className="text-[11.5px] text-ink-muted">
                      Private network addresses are blocked automatically, redirects are not followed, and auth headers are masked.
                    </p>
                    <button
                      type="button"
                      onClick={handleRunTest}
                      disabled={testing}
                      className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                      <span>{testing ? 'Sending...' : 'Send request'}</span>
                    </button>
                  </div>
                </div>

                {response && (
                  <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
                      <div className="flex items-center gap-3 text-[13px]">
                        <span className={`font-mono font-semibold tabular-nums ${response.ok ? 'text-status-ok' : 'text-status-err'}`}>
                          HTTP {response.status}
                        </span>
                        <span className="font-mono text-[12px] text-ink-muted tabular-nums">
                          {response.durationMs} ms
                        </span>
                        {response.truncated && (
                          <span className="text-[11.5px] text-ink-muted">Truncated at 200 KB</span>
                        )}
                      </div>
                    </div>
                    {response.error ? (
                      <p className="text-[13px] text-status-err">{response.error}</p>
                    ) : (
                      <pre className="max-h-72 overflow-auto rounded-md bg-canvas p-3 font-mono text-[12px] text-ink">
                        {response.body || '(empty body)'}
                      </pre>
                    )}
                    {response.headers && Object.keys(response.headers).length > 0 && (
                      <details className="text-[12px] text-ink-secondary">
                        <summary className="cursor-pointer font-medium hover:text-ink">Response headers (redacted)</summary>
                        <pre className="mt-2 max-h-40 overflow-auto rounded-md bg-canvas p-2.5 font-mono text-[11.5px]">
                          {JSON.stringify(response.headers, null, 2)}
                        </pre>
                      </details>
                    )}
                  </div>
                )}

                {logs.length > 0 && (
                  <section className="space-y-2">
                    <h2 className="text-[13px] font-medium text-ink">Recent test runs</h2>
                    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
                      <table className="w-full text-start text-[12.5px]">
                        <thead>
                          <tr className="border-b border-line text-ink-muted">
                            <th className="px-3 py-2 text-start font-medium">Method</th>
                            <th className="px-3 py-2 text-start font-medium">Endpoint</th>
                            <th className="px-3 py-2 text-start font-medium">Status</th>
                            <th className="px-3 py-2 text-end font-medium">Latency</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {logs.map((log) => (
                            <tr key={log.id}>
                              <td className="px-3 py-2 font-mono text-accent">{log.method}</td>
                              <td className="px-3 py-2 truncate max-w-[280px] text-ink">{log.connectionName}</td>
                              <td className={`px-3 py-2 font-mono tabular-nums ${log.ok ? 'text-status-ok' : 'text-status-err'}`}>
                                {log.status}
                              </td>
                              <td className="px-3 py-2 text-end font-mono tabular-nums text-ink-secondary">
                                {log.durationMs}ms
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
