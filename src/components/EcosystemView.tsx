import { useState } from 'react';
import { Check, Download, Plus, Search, Trash2 } from 'lucide-react';
import { createId } from '../lib/conversations';
import { CopyDictionary, Locale } from '../lib/i18n';
import { MARKETPLACE_CATALOG, MarketplaceItem } from '../lib/usage';
import { ViewHeader } from './ViewHeader';

export interface McpServerRecord {
  id: string;
  name: string;
  transport: 'http' | 'stdio';
  endpoint: string;
  tools: string[];
  enabled: boolean;
}

export interface PluginRecord {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  version: string;
  enabled: boolean;
}

interface EcosystemViewProps {
  installedMarketplaceIds: string[];
  onInstallMarketplaceItem: (item: MarketplaceItem) => void;
  mcpServers: McpServerRecord[];
  onSaveMcpServers: (next: McpServerRecord[]) => void;
  plugins: PluginRecord[];
  onSavePlugins: (next: PluginRecord[]) => void;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

export function EcosystemView({
  installedMarketplaceIds,
  onInstallMarketplaceItem,
  mcpServers,
  onSaveMcpServers,
  plugins,
  onSavePlugins,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: EcosystemViewProps) {
  const [tab, setTab] = useState<'marketplace' | 'mcp' | 'plugins'>('marketplace');
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | MarketplaceItem['kind']>('all');
  const [newMcpName, setNewMcpName] = useState('');
  const [newMcpEndpoint, setNewMcpEndpoint] = useState('');

  const filteredCatalog = MARKETPLACE_CATALOG.filter((item) => {
    if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  const handleAddMcp = () => {
    if (!newMcpName.trim()) return;
    onSaveMcpServers([
      {
        id: createId('mcp'),
        name: newMcpName.trim(),
        transport: 'http',
        endpoint: newMcpEndpoint.trim() || 'https://api.example.com/mcp',
        tools: ['list_resources'],
        enabled: true,
      },
      ...mcpServers,
    ]);
    setNewMcpName('');
    setNewMcpEndpoint('');
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <ViewHeader
        title={copy.nav.ecosystem}
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
        actions={
          <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
            {([['marketplace', 'Marketplace'], ['mcp', 'MCP Servers'], ['plugins', 'Plugins']] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`h-7 rounded-md px-2.5 text-[12.5px] font-medium whitespace-nowrap shrink-0 ${
                  tab === id ? 'bg-accent text-accent-ink' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
          {tab === 'marketplace' && (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search agents, prompts, workflows, MCP servers..."
                    className="h-9 w-full rounded-md border border-line bg-surface ps-9 pe-3 text-[13px] text-ink placeholder:text-ink-muted"
                  />
                </div>
                <select
                  value={kindFilter}
                  onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}
                  className="h-9 rounded-md border border-line bg-surface px-3 text-[13px] text-ink"
                >
                  <option value="all">All types</option>
                  <option value="agent">Agents</option>
                  <option value="prompt">Prompts</option>
                  <option value="workflow">Workflows</option>
                  <option value="mcp">MCP</option>
                  <option value="plugin">Plugins</option>
                </select>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {filteredCatalog.map((item) => {
                  const installed = installedMarketplaceIds.includes(item.id);
                  return (
                    <article key={item.id} className="flex flex-col justify-between gap-4 rounded-lg border border-line bg-surface p-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11.5px] text-ink-muted">
                          <span className="font-mono uppercase">{item.kind} · {item.category}</span>
                          <span className="font-mono tabular-nums">v{item.version}</span>
                        </div>
                        <h3 className="text-[14.5px] font-semibold text-ink">{item.title}</h3>
                        <p className="text-[13px] leading-relaxed text-ink-secondary">{item.description}</p>
                        <p className="pt-1 text-[11.5px] text-ink-muted">
                          Permissions: <span className="font-mono">{item.permissions.join(', ')}</span>
                        </p>
                      </div>
                      <div className="flex items-center justify-between border-t border-line pt-3">
                        <span className="text-[12px] text-ink-muted">{item.author}</span>
                        <button
                          type="button"
                          onClick={() => onInstallMarketplaceItem(item)}
                          disabled={installed}
                          className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[12.5px] font-medium whitespace-nowrap shrink-0 ${
                            installed
                              ? 'border border-line bg-canvas text-ink-muted'
                              : 'bg-accent text-accent-ink hover:bg-accent-hover'
                          }`}
                        >
                          {installed ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                          <span>{installed ? 'Installed' : 'Install'}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'mcp' && (
            <div className="space-y-4">
              <div className="grid gap-2.5 rounded-lg border border-line bg-surface p-4 sm:grid-cols-[1fr_1.4fr_auto]">
                <input
                  type="text"
                  value={newMcpName}
                  onChange={(e) => setNewMcpName(e.target.value)}
                  placeholder="MCP server name"
                  className="h-9 rounded-md border border-line bg-canvas px-3 text-[13px] text-ink"
                />
                <input
                  type="text"
                  value={newMcpEndpoint}
                  onChange={(e) => setNewMcpEndpoint(e.target.value)}
                  placeholder="https://your-mcp-server.example/mcp"
                  className="h-9 rounded-md border border-line bg-canvas px-3 font-mono text-[12.5px] text-ink"
                />
                <button
                  type="button"
                  onClick={handleAddMcp}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" /> Register
                </button>
              </div>

              {mcpServers.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line px-6 py-10 text-center text-[13px] text-ink-muted">
                  No MCP servers registered yet. Add one above or install from the Marketplace.
                </div>
              ) : (
                <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                  {mcpServers.map((srv) => (
                    <div key={srv.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-medium text-ink">{srv.name}</p>
                        <p className="truncate font-mono text-[12px] text-ink-muted">{srv.endpoint}</p>
                        <p className="mt-1 text-[11.5px] text-ink-secondary">
                          Tools: <span className="font-mono">{srv.tools.join(', ')}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onSaveMcpServers(mcpServers.map((s) => (s.id === srv.id ? { ...s, enabled: !s.enabled } : s)))
                          }
                          className={`h-8 rounded-md border px-3 text-[12px] font-medium whitespace-nowrap shrink-0 ${
                            srv.enabled ? 'border-accent/40 bg-accent-soft text-accent' : 'border-line bg-canvas text-ink-muted'
                          }`}
                        >
                          {srv.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSaveMcpServers(mcpServers.filter((s) => s.id !== srv.id))}
                          className="rounded-md p-1.5 text-ink-muted hover:bg-status-err-soft hover:text-status-err"
                          aria-label="Remove MCP server"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'plugins' && (
            <div className="space-y-3">
              {plugins.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line px-6 py-10 text-center text-[13px] text-ink-muted">
                  No plugins installed yet. Install extensions from the Marketplace tab.
                </div>
              ) : (
                <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                  {plugins.map((plg) => (
                    <div key={plg.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-[13.5px] font-medium text-ink">{plg.name}</p>
                          <span className="font-mono text-[11.5px] text-ink-muted">v{plg.version}</span>
                        </div>
                        <p className="text-[12.5px] text-ink-secondary">{plg.description}</p>
                        <p className="mt-1 font-mono text-[11px] text-ink-muted">{plg.permissions.join(', ')}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onSavePlugins(plugins.map((p) => (p.id === plg.id ? { ...p, enabled: !p.enabled } : p)))
                          }
                          className={`h-8 rounded-md border px-3 text-[12px] font-medium whitespace-nowrap shrink-0 ${
                            plg.enabled ? 'border-accent/40 bg-accent-soft text-accent' : 'border-line bg-canvas text-ink-muted'
                          }`}
                        >
                          {plg.enabled ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSavePlugins(plugins.filter((p) => p.id !== plg.id))}
                          className="rounded-md p-1.5 text-ink-muted hover:bg-status-err-soft hover:text-status-err"
                          aria-label="Remove plugin"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
