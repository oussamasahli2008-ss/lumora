import { useEffect, useState } from 'react';
import { FileCode, Folder, GitCommit, Search } from 'lucide-react';
import { CopyDictionary, Locale } from '../lib/i18n';
import { ViewHeader } from './ViewHeader';

interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  owner: { login: string };
  description: string | null;
  stargazers_count: number;
  default_branch: string;
  language: string | null;
  updated_at: string;
}

interface GitHubContentItem {
  name: string;
  path: string;
  type: 'file' | 'dir';
  size: number;
  content?: string;
  encoding?: string;
}

interface GitHubCommit {
  sha: string;
  commit: { message: string; author: { name: string; date: string } };
}

interface GitHubViewProps {
  onImportToCode: (path: string, content: string) => void;
  onAskAiRepo: (prompt: string) => void;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

export function GitHubView({
  onImportToCode,
  onAskAiRepo,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: GitHubViewProps) {
  const [status, setStatus] = useState<{ connected: boolean; user: { login: string; avatar_url: string; public_repos: number } | null } | null>(null);
  const [username, setUsername] = useState('vercel');
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepo | null>(null);
  const [currentPath, setCurrentPath] = useState('');
  const [items, setItems] = useState<GitHubContentItem[]>([]);
  const [fileContent, setFileContent] = useState<{ path: string; text: string } | null>(null);
  const [commits, setCommits] = useState<GitHubCommit[]>([]);
  const [repoTab, setRepoTab] = useState<'files' | 'commits'>('files');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/github/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setStatus({ connected: Boolean(d.connected), user: d.user || null });
          if (d.connected && d.user?.login) {
            setUsername(d.user.login);
          }
        }
      })
      .catch(() => null);
  }, []);

  const loadRepos = async () => {
    setBusy(true);
    setError(null);
    try {
      const q = username.trim() ? `?username=${encodeURIComponent(username.trim())}` : '';
      const res = await fetch(`/api/github/repos${q}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not load repositories.');
      } else {
        setRepos(Array.isArray(data.repos) ? data.repos : []);
      }
    } catch {
      setError('Network error while contacting GitHub proxy.');
    } finally {
      setBusy(false);
    }
  };

  const openRepo = async (repo: GitHubRepo, path = '') => {
    setSelectedRepo(repo);
    setCurrentPath(path);
    setFileContent(null);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/github/contents?owner=${encodeURIComponent(repo.owner.login)}&repo=${encodeURIComponent(repo.name)}&path=${encodeURIComponent(path)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not read repository contents.');
      } else if (Array.isArray(data.data)) {
        setItems(data.data as GitHubContentItem[]);
      } else if (data.data && data.data.type === 'file' && data.data.content) {
        const decoded = atob(String(data.data.content).replace(/\n/g, ''));
        setFileContent({ path: data.data.path, text: decoded });
      }
    } catch {
      setError('Could not load repository path.');
    } finally {
      setBusy(false);
    }
  };

  const loadCommits = async (repo: GitHubRepo) => {
    setRepoTab('commits');
    setBusy(true);
    try {
      const res = await fetch(
        `/api/github/commits?owner=${encodeURIComponent(repo.owner.login)}&repo=${encodeURIComponent(repo.name)}`
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.commits)) {
        setCommits(data.commits);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-canvas">
      <ViewHeader
        title="GitHub Integration"
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
      />

      <div className="flex-1 overflow-y-auto px-4 py-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-[1120px] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-4">
            <div className="text-[13px]">
              {status?.connected && status.user ? (
                <div className="flex items-center gap-3">
                  <img
                    src={status.user.avatar_url}
                    alt={status.user.login}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 rounded-full"
                  />
                  <div>
                    <div className="font-semibold text-ink">@{status.user.login}</div>
                    <div className="text-ink-muted">
                      Authenticated via server GITHUB_TOKEN · {status.user.public_repos} public repos
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="font-semibold text-ink">Public GitHub browsing active</div>
                  <div className="text-ink-muted">
                    Add GITHUB_TOKEN in Settings &gt; Secrets to access private repositories and higher rate limits. Write/PR actions always require explicit user confirmation.
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 start-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void loadRepos()}
                  placeholder="GitHub username"
                  className="h-9 w-[190px] rounded-lg border border-line bg-canvas ps-8 pe-3 text-[13px] text-ink"
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={loadRepos}
                className="h-9 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 whitespace-nowrap"
              >
                {busy ? 'Loading…' : 'Load repos'}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-status-err/30 bg-status-err-soft px-4 py-3 text-[13px] text-status-err">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
            <div className="rounded-xl border border-line bg-surface">
              <div className="border-b border-line px-4 py-2.5 text-[12.5px] font-semibold text-ink">
                Repositories ({repos.length})
              </div>
              <div className="max-h-[480px] divide-y divide-line overflow-y-auto">
                {repos.length === 0 ? (
                  <p className="p-5 text-[13px] text-ink-muted">
                    Enter a GitHub username and click Load repos to inspect real repositories.
                  </p>
                ) : (
                  repos.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setRepoTab('files');
                        void openRepo(r, '');
                      }}
                      className={`block w-full px-4 py-3 text-start hover:bg-hover/60 ${
                        selectedRepo?.id === r.id ? 'bg-accent-soft/60' : ''
                      }`}
                    >
                      <div className="font-medium text-ink">{r.name}</div>
                      {r.description && (
                        <p className="mt-0.5 line-clamp-2 text-[12px] text-ink-secondary">{r.description}</p>
                      )}
                      <div className="mt-1 text-[11.5px] text-ink-muted tabular-nums">
                        {r.language || 'Mixed'} · {r.stargazers_count} stars · {r.default_branch}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-line bg-surface p-4">
              {!selectedRepo ? (
                <p className="py-12 text-center text-[13.5px] text-ink-muted">
                  Select a repository to browse files, inspect commits, or send code to the sandbox and AI review.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                    <div>
                      <h2 className="font-display text-[16px] font-semibold text-ink">
                        {selectedRepo.full_name}
                      </h2>
                      <p className="font-mono text-[11.5px] text-ink-muted">/{currentPath}</p>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-subtle p-1">
                      <button
                        type="button"
                        onClick={() => setRepoTab('files')}
                        className={`rounded px-2.5 py-1 text-[12px] font-medium ${
                          repoTab === 'files' ? 'bg-surface text-ink surface-shadow' : 'text-ink-secondary'
                        }`}
                      >
                        Files
                      </button>
                      <button
                        type="button"
                        onClick={() => void loadCommits(selectedRepo)}
                        className={`rounded px-2.5 py-1 text-[12px] font-medium ${
                          repoTab === 'commits' ? 'bg-surface text-ink surface-shadow' : 'text-ink-secondary'
                        }`}
                      >
                        Commits
                      </button>
                    </div>
                  </div>

                  {repoTab === 'files' ? (
                    fileContent ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[12px] text-ink-secondary">{fileContent.path}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setFileContent(null)}
                              className="h-7 rounded border border-line px-2.5 text-[12px] text-ink-secondary hover:bg-hover"
                            >
                              Back
                            </button>
                            <button
                              type="button"
                              onClick={() => onImportToCode(fileContent.path, fileContent.text)}
                              className="h-7 rounded border border-line bg-subtle px-2.5 text-[12px] font-medium text-ink hover:bg-hover"
                            >
                              Open in Sandbox
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onAskAiRepo(
                                  `Analyze this file from ${selectedRepo.full_name} (${fileContent.path}):\n\`\`\`\n${fileContent.text.slice(0, 12000)}\n\`\`\``
                                )
                              }
                              className="h-7 rounded bg-accent px-2.5 text-[12px] font-medium text-accent-ink"
                            >
                              Review with AI
                            </button>
                          </div>
                        </div>
                        <pre dir="ltr" className="max-h-[420px] overflow-auto rounded-lg border border-line bg-subtle p-3.5 font-mono text-[12px] leading-[1.6] text-ink">
                          {fileContent.text}
                        </pre>
                      </div>
                    ) : (
                      <div className="divide-y divide-line">
                        {currentPath && (
                          <button
                            type="button"
                            onClick={() => {
                              const parts = currentPath.split('/').slice(0, -1).join('/');
                              void openRepo(selectedRepo, parts);
                            }}
                            className="flex w-full items-center gap-2 py-2 text-start text-[12.5px] text-accent hover:underline"
                          >
                            .. (parent folder)
                          </button>
                        )}
                        {items.map((item) => (
                          <button
                            key={item.path}
                            type="button"
                            onClick={() => void openRepo(selectedRepo, item.path)}
                            className="flex w-full items-center justify-between py-2.5 text-start text-[13px] hover:bg-hover/40"
                          >
                            <span className="flex items-center gap-2 text-ink">
                              {item.type === 'dir' ? (
                                <Folder className="h-4 w-4 text-status-warn" />
                              ) : (
                                <FileCode className="h-4 w-4 text-ink-muted" />
                              )}
                              <span>{item.name}</span>
                            </span>
                            <span className="font-mono text-[11.5px] text-ink-muted tabular-nums">
                              {item.type === 'file' ? `${item.size} B` : 'dir'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )
                  ) : (
                    <div className="divide-y divide-line">
                      {commits.map((c) => (
                        <div key={c.sha} className="flex items-start gap-2.5 py-2.5 text-[13px]">
                          <GitCommit className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                          <div className="min-w-0">
                            <div className="font-medium text-ink">{c.commit.message.split('\n')[0]}</div>
                            <div className="text-[11.5px] text-ink-muted">
                              {c.sha.slice(0, 7)} · {c.commit.author.name} · {new Date(c.commit.author.date).toLocaleDateString()}
                            </div>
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
      </div>
    </div>
  );
}
