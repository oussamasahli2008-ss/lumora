import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Attachment,
  ChatMessage,
  Conversation,
  SavedPrompt,
  buildExportPayload,
  createEmptyConversation,
  createId,
  deriveConversationTitle,
} from './lib/conversations';
import {
  DEFAULT_MODEL_ID,
  ModelId,
  ThinkingLevel,
  resolveThinkingLevel,
} from './lib/models';
import { COPY, Locale, ReadingSize, ThemePreference } from './lib/i18n';
import { buildSeedConversations, buildSeedPrompts } from './lib/seedData';
import {
  INITIAL_UNIVERSAL_MODELS,
  UniversalModelRecord,
  estimateCostUsd,
  estimateTextTokens,
} from './lib/providers';
import { AgentProfile, buildDefaultAgents } from './lib/agents';
import {
  KnowledgeChunk,
  KnowledgeFile,
  MemoryItem,
  buildSeedMemories,
  searchKnowledgeChunks,
} from './lib/knowledge';
import { ApiConnection, buildDefaultApiConnections } from './lib/apiHub';
import { WorkflowDefinition, buildSeedWorkflows } from './lib/workflows';
import {
  BudgetConfig,
  MarketplaceItem,
  UsageCategory,
  UsageRecord,
  WorkspaceNotification,
  WorkspaceSnapshot,
  aggregateUsage,
  checkBudgetStatus,
} from './lib/usage';
import { stripSecretFields } from './lib/security';
import { Sidebar, WorkspaceView } from './components/Sidebar';
import { ChatWorkspace } from './components/ChatWorkspace';
import { DesignStudioView } from './components/DesignStudioView';
import { AccountView } from './components/AccountView';
import { DocumentView } from './components/DocumentView';
import { PresentationView } from './components/PresentationView';
import { WhiteboardView } from './components/WhiteboardView';
import { WebsiteBuilderView } from './components/WebsiteBuilderView';
import { SkillsView } from './components/SkillsView';
import { AdminView } from './components/AdminView';
import { MediaLibraryView } from './components/MediaLibraryView';
import { SupportView } from './components/SupportView';
import { BrandKitView } from './components/BrandKitView';
import type { AccountUser } from './lib/account';
import { ModelsView } from './components/ModelsView';
import { PromptsView } from './components/PromptsView';
import { SettingsView, WorkspaceProfile } from './components/SettingsView';
import { AgentsView } from './components/AgentsView';
import { BenchmarkView } from './components/BenchmarkView';
import { KnowledgeView } from './components/KnowledgeView';
import { CodeSandboxView, WorkspaceFile } from './components/CodeSandboxView';
import { GitHubView } from './components/GitHubView';
import {
  AudioStudioView,
  ImageStudioView,
  VideoStudioView,
} from './components/MediaStudiosView';
import { ApiHubView } from './components/ApiHubView';
import { WorkflowsView } from './components/WorkflowsView';
import {
  EcosystemView,
  McpServerRecord,
  PluginRecord,
} from './components/EcosystemView';
import { UsageBillingView } from './components/UsageBillingView';
import { NotificationsDrawer } from './components/NotificationsDrawer';

const STORAGE_KEYS = {
  conversations: 'ams_conversations_v1',
  prompts: 'ams_prompts_v1',
  preferences: 'ams_preferences_v1',
  universalModels: 'ams_universal_models_v1',
  agents: 'ams_agents_v1',
  memories: 'ams_memories_v1',
  kbFiles: 'ams_kb_files_v1',
  kbChunks: 'ams_kb_chunks_v1',
  codeFiles: 'ams_code_files_v1',
  apiConnections: 'ams_api_connections_v1',
  workflows: 'ams_workflows_v1',
  usage: 'ams_usage_v1',
  budget: 'ams_budget_v1',
  snapshots: 'ams_snapshots_v1',
  profile: 'ams_profile_v1',
  installedMarketplace: 'ams_installed_marketplace_v1',
  mcpServers: 'ams_mcp_servers_v1',
  plugins: 'ams_plugins_v1',
  notifications: 'ams_notifications_v1',
};

interface Preferences {
  locale: Locale;
  theme: ThemePreference;
  readingSize: ReadingSize;
  defaultModelId: ModelId;
  defaultThinkingLevel: ThinkingLevel;
  enterToSend: boolean;
}

const DEFAULT_PREFERENCES: Preferences = {
  locale: 'en',
  theme: 'light',
  readingSize: 'comfortable',
  defaultModelId: DEFAULT_MODEL_ID,
  defaultThinkingLevel: 'medium',
  enterToSend: true,
};

const DEFAULT_BUDGET: BudgetConfig = {
  monthlyLimitUsd: 25,
  warningThresholdPct: 80,
  blockOnExceed: false,
  planId: 'pro',
  creditsAllowance: 10000,
};

const DEFAULT_PROFILE: WorkspaceProfile = {
  name: 'Workspace Owner',
  organization: 'LUMORA',
  role: 'Owner',
  currency: 'USD',
};

const INITIAL_CODE_FILES: WorkspaceFile[] = [
  {
    id: 'code_retry',
    path: 'examples/retry.js',
    language: 'javascript',
    content: `// Isolated Web Worker sandbox example
function exponentialDelay(attempt, baseMs = 100) {
  return baseMs * Math.pow(2, attempt);
}

for (let i = 0; i < 4; i++) {
  console.log(\`attempt \${i + 1}: \${exponentialDelay(i)}ms\`);
}
return 'done';`,
    originalContent: `// Isolated Web Worker sandbox example
function exponentialDelay(attempt, baseMs = 100) {
  return baseMs * Math.pow(2, attempt);
}

for (let i = 0; i < 4; i++) {
  console.log(\`attempt \${i + 1}: \${exponentialDelay(i)}ms\`);
}
return 'done';`,
  },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota exceeded or unavailable
  }
}

export default function App() {
  const [preferences, setPreferences] = useState<Preferences>(() => {
    const loaded = loadJson<Partial<Preferences>>(STORAGE_KEYS.preferences, {});
    const validLocale: Locale =
      loaded.locale === 'ar' || loaded.locale === 'fr' ? loaded.locale : 'en';
    return {
      ...DEFAULT_PREFERENCES,
      ...loaded,
      locale: validLocale,
      defaultThinkingLevel: resolveThinkingLevel(
        loaded.defaultModelId ?? DEFAULT_PREFERENCES.defaultModelId,
        loaded.defaultThinkingLevel ?? DEFAULT_PREFERENCES.defaultThinkingLevel
      ),
    };
  });

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const loaded = loadJson<Conversation[] | null>(STORAGE_KEYS.conversations, null);
    if (Array.isArray(loaded)) return loaded;
    return buildSeedConversations();
  });

  const [prompts, setPrompts] = useState<SavedPrompt[]>(() => {
    const loaded = loadJson<SavedPrompt[] | null>(STORAGE_KEYS.prompts, null);
    if (Array.isArray(loaded)) return loaded;
    return buildSeedPrompts();
  });

  const [universalModels, setUniversalModels] = useState<UniversalModelRecord[]>(() => {
    const loaded = loadJson<UniversalModelRecord[] | null>(STORAGE_KEYS.universalModels, null);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : INITIAL_UNIVERSAL_MODELS;
  });

  const [agents, setAgents] = useState<AgentProfile[]>(() => {
    const loaded = loadJson<AgentProfile[] | null>(STORAGE_KEYS.agents, null);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : buildDefaultAgents();
  });

  const [memories, setMemories] = useState<MemoryItem[]>(() => {
    const loaded = loadJson<MemoryItem[] | null>(STORAGE_KEYS.memories, null);
    return Array.isArray(loaded) ? loaded : buildSeedMemories();
  });

  const [kbFiles, setKbFiles] = useState<KnowledgeFile[]>(() => {
    const loaded = loadJson<KnowledgeFile[] | null>(STORAGE_KEYS.kbFiles, null);
    return Array.isArray(loaded) ? loaded : [];
  });

  const [kbChunks, setKbChunks] = useState<KnowledgeChunk[]>(() => {
    const loaded = loadJson<KnowledgeChunk[] | null>(STORAGE_KEYS.kbChunks, null);
    return Array.isArray(loaded) ? loaded : [];
  });

  const [codeFiles, setCodeFiles] = useState<WorkspaceFile[]>(() => {
    const loaded = loadJson<WorkspaceFile[] | null>(STORAGE_KEYS.codeFiles, null);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : INITIAL_CODE_FILES;
  });

  const [apiConnections, setApiConnections] = useState<ApiConnection[]>(() => {
    const loaded = loadJson<ApiConnection[] | null>(STORAGE_KEYS.apiConnections, null);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : buildDefaultApiConnections();
  });

  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>(() => {
    const loaded = loadJson<WorkflowDefinition[] | null>(STORAGE_KEYS.workflows, null);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : buildSeedWorkflows();
  });

  const [usageRecords, setUsageRecords] = useState<UsageRecord[]>(() => {
    const loaded = loadJson<UsageRecord[] | null>(STORAGE_KEYS.usage, null);
    return Array.isArray(loaded) ? loaded : [];
  });

  const [budget, setBudget] = useState<BudgetConfig>(() => {
    const loaded = loadJson<Partial<BudgetConfig>>(STORAGE_KEYS.budget, {});
    return { ...DEFAULT_BUDGET, ...loaded };
  });

  const [snapshots, setSnapshots] = useState<WorkspaceSnapshot[]>(() => {
    const loaded = loadJson<WorkspaceSnapshot[] | null>(STORAGE_KEYS.snapshots, null);
    return Array.isArray(loaded) ? loaded : [];
  });

  const [profile, setProfile] = useState<WorkspaceProfile>(() => {
    const loaded = loadJson<Partial<WorkspaceProfile>>(STORAGE_KEYS.profile, {});
    return { ...DEFAULT_PROFILE, ...loaded };
  });

  const [installedMarketplaceIds, setInstalledMarketplaceIds] = useState<string[]>(() => {
    const loaded = loadJson<string[] | null>(STORAGE_KEYS.installedMarketplace, null);
    return Array.isArray(loaded) ? loaded : [];
  });

  const [mcpServers, setMcpServers] = useState<McpServerRecord[]>(() => {
    const loaded = loadJson<McpServerRecord[] | null>(STORAGE_KEYS.mcpServers, null);
    return Array.isArray(loaded) ? loaded : [];
  });

  const [plugins, setPlugins] = useState<PluginRecord[]>(() => {
    const loaded = loadJson<PluginRecord[] | null>(STORAGE_KEYS.plugins, null);
    return Array.isArray(loaded) ? loaded : [];
  });

  const [notifications, setNotifications] = useState<WorkspaceNotification[]>(() => {
    const loaded = loadJson<WorkspaceNotification[] | null>(STORAGE_KEYS.notifications, null);
    return Array.isArray(loaded) ? loaded : [];
  });

  const [activeView, setActiveView] = useState<WorkspaceView>('design');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    return conversations[0]?.id ?? null;
  });
  const [draftConversation, setDraftConversation] = useState<Conversation>(() =>
    createEmptyConversation({
      modelId: preferences.defaultModelId,
      thinkingLevel: preferences.defaultThinkingLevel,
    })
  );

  const [knowledgeEnabled, setKnowledgeEnabled] = useState(true);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountUser, setAccountUser] = useState<AccountUser | null>(null);
  const [accountCsrfToken, setAccountCsrfToken] = useState('');
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingStarter, setPendingStarter] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);
  const [providerStatus, setProviderStatus] = useState<Record<string, boolean>>({});
  const [systemDark, setSystemDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const abortRef = useRef<AbortController | null>(null);
  const budgetWarnedRef = useRef(false);

  const effectiveTheme: 'light' | 'dark' =
    preferences.theme === 'system'
      ? systemDark
        ? 'dark'
        : 'light'
      : preferences.theme;

  const copy = COPY[preferences.locale];
  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Track OS color scheme when theme is 'system'
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Sync <html> lang, dir, and dark class
  useEffect(() => {
    const root = document.documentElement;
    root.lang = preferences.locale;
    root.dir = preferences.locale === 'ar' ? 'rtl' : 'ltr';
    root.classList.toggle('dark', effectiveTheme === 'dark');
  }, [preferences.locale, effectiveTheme]);

  // Persist workspace state slices locally
  useEffect(() => saveJson(STORAGE_KEYS.preferences, preferences), [preferences]);
  useEffect(() => saveJson(STORAGE_KEYS.conversations, conversations), [conversations]);
  useEffect(() => saveJson(STORAGE_KEYS.prompts, prompts), [prompts]);
  useEffect(() => saveJson(STORAGE_KEYS.universalModels, universalModels), [universalModels]);
  useEffect(() => saveJson(STORAGE_KEYS.agents, agents), [agents]);
  useEffect(() => saveJson(STORAGE_KEYS.memories, memories), [memories]);
  useEffect(() => saveJson(STORAGE_KEYS.kbFiles, kbFiles), [kbFiles]);
  useEffect(() => saveJson(STORAGE_KEYS.kbChunks, kbChunks.slice(0, 800)), [kbChunks]);
  useEffect(() => saveJson(STORAGE_KEYS.codeFiles, codeFiles), [codeFiles]);
  useEffect(() => saveJson(STORAGE_KEYS.apiConnections, apiConnections), [apiConnections]);
  useEffect(() => saveJson(STORAGE_KEYS.workflows, workflows), [workflows]);
  useEffect(() => saveJson(STORAGE_KEYS.usage, usageRecords.slice(0, 300)), [usageRecords]);
  useEffect(() => saveJson(STORAGE_KEYS.budget, budget), [budget]);
  useEffect(() => saveJson(STORAGE_KEYS.snapshots, snapshots.slice(0, 10)), [snapshots]);
  useEffect(() => saveJson(STORAGE_KEYS.profile, profile), [profile]);
  useEffect(() => saveJson(STORAGE_KEYS.installedMarketplace, installedMarketplaceIds), [installedMarketplaceIds]);
  useEffect(() => saveJson(STORAGE_KEYS.mcpServers, mcpServers), [mcpServers]);
  useEffect(() => saveJson(STORAGE_KEYS.plugins, plugins), [plugins]);
  useEffect(() => saveJson(STORAGE_KEYS.notifications, notifications.slice(0, 50)), [notifications]);

  // Check backend readiness (boolean status only — never exposes keys)
  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (typeof data.configured === 'boolean') {
          setServerConfigured(data.configured);
        }
        if (data.providers && typeof data.providers === 'object') {
          setProviderStatus(data.providers as Record<string, boolean>);
        }
      })
      .catch(() => {
        if (active) setServerConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me')
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as { user?: AccountUser; csrfToken?: string };
      })
      .then((data) => {
        if (!active || !data?.user || !data.csrfToken) return;
        setAccountUser(data.user);
        setAccountCsrfToken(data.csrfToken);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const pushNotification = useCallback(
    (
      level: 'info' | 'warning' | 'error' | 'approval',
      title: string,
      body: string,
      sourceView?: WorkspaceView
    ) => {
      setNotifications((prev) => [
        {
          id: createId('ntf'),
          level,
          title,
          body,
          timestamp: Date.now(),
          read: false,
          sourceView,
        },
        ...prev.slice(0, 49),
      ]);
    },
    []
  );

  const recordUsage = useCallback(
    (entry: {
      category: UsageCategory;
      modelId: string;
      inputText: string;
      outputText: string;
      durationMs: number;
      ok: boolean;
      error?: string;
    }) => {
      const model = universalModels.find((m) => m.id === entry.modelId);
      const inputTokens = estimateTextTokens(entry.inputText);
      const outputTokens = estimateTextTokens(entry.outputText);
      const estimatedCostUsd = estimateCostUsd(model, inputTokens, outputTokens);
      const creditsUsed =
        entry.category === 'video'
          ? 25
          : entry.category === 'image'
            ? 5
            : entry.category === 'design'
              ? 3
              : Math.max(0.5, Math.round(((inputTokens + outputTokens) / 500) * 10) / 10);

      const rec: UsageRecord = {
        id: createId('usg'),
        timestamp: Date.now(),
        category: entry.category,
        modelId: entry.modelId,
        providerId: model?.providerId ?? 'google',
        project: profile.organization || 'Workspace',
        inputTokens,
        outputTokens,
        durationMs: entry.durationMs,
        estimatedCostUsd,
        creditsUsed,
        ok: entry.ok,
        error: entry.error,
      };

      setUsageRecords((prev) => {
        const next = [rec, ...prev.slice(0, 299)];
        const agg = aggregateUsage(next);
        const state = checkBudgetStatus(agg.totalCostUsd, budget);
        if (state.status !== 'ok' && !budgetWarnedRef.current) {
          budgetWarnedRef.current = true;
          pushNotification(
            state.status === 'exceeded' ? 'error' : 'warning',
            state.status === 'exceeded' ? 'Budget cap reached' : 'Budget warning',
            `Estimated spend is $${agg.totalCostUsd.toFixed(4)} (${state.percentUsed}% of $${budget.monthlyLimitUsd}).`,
            'usage'
          );
        }
        return next;
      });
    },
    [universalModels, profile.organization, budget, pushNotification]
  );

  const activeConversation: Conversation = useMemo(() => {
    if (activeConversationId) {
      const found = conversations.find((c) => c.id === activeConversationId);
      if (found) return found;
    }
    return draftConversation;
  }, [activeConversationId, conversations, draftConversation]);

  const updateActiveConversation = useCallback(
    (updater: (conv: Conversation) => Conversation) => {
      if (activeConversationId && conversations.some((c) => c.id === activeConversationId)) {
        setConversations((prev) =>
          prev.map((c) => (c.id === activeConversationId ? updater(c) : c))
        );
      } else {
        setDraftConversation((prev) => updater(prev));
      }
    },
    [activeConversationId, conversations]
  );

  const buildAugmentedSystemInstruction = useCallback(
    (baseInstruction: string, userText: string): string => {
      if (!knowledgeEnabled) return baseInstruction;
      const enabledMemories = memories.filter((m) => m.enabled).slice(0, 10);
      const hits = userText.trim()
        ? searchKnowledgeChunks(kbChunks, userText, { limit: 4 })
        : [];
      const parts: string[] = [];
      if (baseInstruction.trim()) parts.push(baseInstruction.trim());
      if (enabledMemories.length > 0) {
        parts.push(
          `Workspace Memory:\n${enabledMemories.map((m) => `- [${m.category}] ${m.title}: ${m.content}`).join('\n')}`
        );
      }
      if (hits.length > 0) {
        parts.push(
          `Relevant Knowledge Files:\n${hits.map((h) => `[${h.chunk.path}#${h.chunk.index}]\n${h.chunk.text.slice(0, 700)}`).join('\n\n')}`
        );
      }
      return parts.join('\n\n');
    },
    [knowledgeEnabled, memories, kbChunks]
  );

  const handleNewChat = useCallback(
    (options?: { modelId?: ModelId; systemInstruction?: string; starter?: string }) => {
      abortRef.current?.abort();
      setIsStreaming(false);
      const modelId = options?.modelId ?? preferences.defaultModelId;
      const thinkingLevel = resolveThinkingLevel(modelId, preferences.defaultThinkingLevel);
      const next = createEmptyConversation({
        modelId,
        thinkingLevel,
        systemInstruction: options?.systemInstruction ?? '',
      });
      setDraftConversation(next);
      setActiveConversationId(null);
      setActiveView('chat');
      if (options?.starter) {
        setPendingStarter(options.starter);
      }
    },
    [preferences.defaultModelId, preferences.defaultThinkingLevel]
  );

  const handleSelectConversation = useCallback((id: string) => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveConversationId(id);
    setActiveView('chat');
  }, []);

  const handleRenameConversation = useCallback((id: string, title: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title, updatedAt: Date.now() } : c))
    );
  }, []);

  const handleDeleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setDraftConversation(
          createEmptyConversation({
            modelId: preferences.defaultModelId,
            thinkingLevel: preferences.defaultThinkingLevel,
          })
        );
      }
    },
    [activeConversationId, preferences.defaultModelId, preferences.defaultThinkingLevel]
  );

  const streamAssistantTurn = useCallback(
    async (
      convId: string,
      modelId: ModelId,
      thinkingLevel: ThinkingLevel,
      systemInstruction: string,
      historyForApi: ChatMessage[],
      assistantMessageId: string
    ) => {
      // Optional budget safety gate
      if (budget.blockOnExceed) {
        const agg = aggregateUsage(usageRecords);
        const state = checkBudgetStatus(agg.totalCostUsd, budget);
        if (state.status === 'exceeded') {
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convId
                ? {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMessageId
                        ? { ...m, error: `Budget cap reached ($${budget.monthlyLimitUsd}). Adjust limit in Usage & Billing to continue.` }
                        : m
                    ),
                  }
                : c
            )
          );
          return;
        }
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      const startedAt = Date.now();
      let accumulated = '';
      const lastUserText = historyForApi[historyForApi.length - 1]?.content ?? '';
      const augmentedSys = buildAugmentedSystemInstruction(systemInstruction, lastUserText);

      const patchAssistant = (patch: Partial<ChatMessage>) => {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) =>
                    m.id === assistantMessageId ? { ...m, ...patch } : m
                  ),
                }
              : c
          )
        );
      };

      const appendDelta = (delta: string) => {
        accumulated += delta;
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) =>
                    m.id === assistantMessageId ? { ...m, content: m.content + delta } : m
                  ),
                }
              : c
          )
        );
      };

      let succeeded = false;
      let errMsg: string | undefined;

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            modelId,
            thinkingLevel,
            systemInstruction: augmentedSys,
            messages: historyForApi.map((m) => ({
              role: m.role,
              content: m.content,
              attachments: m.attachments?.map((a) => ({
                name: a.name,
                mimeType: a.mimeType,
                kind: a.kind,
                data: a.data,
              })),
            })),
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          errMsg =
            typeof data?.error === 'string' && data.error
              ? data.error
              : `Request failed (${res.status}).`;
          patchAssistant({ error: errMsg });
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          errMsg = 'Unable to read response stream.';
          patchAssistant({ error: errMsg });
          return;
        }

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const jsonStr = trimmed.slice(5).trim();
            if (!jsonStr) continue;
            try {
              const event = JSON.parse(jsonStr) as {
                type: string;
                text?: string;
                error?: string;
              };
              if (event.type === 'delta' && event.text) {
                appendDelta(event.text);
              } else if (event.type === 'error' && event.error) {
                errMsg = event.error;
                patchAssistant({ error: event.error });
              }
            } catch {
              // Ignore malformed SSE chunk
            }
          }
        }
        if (!errMsg) succeeded = true;
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          errMsg =
            preferences.locale === 'ar'
              ? 'تعذّر الاتصال بالخادم. تحقّق من الاتصال وأعد المحاولة.'
              : preferences.locale === 'fr'
                ? 'Impossible de joindre le serveur. Vérifiez votre connexion.'
                : 'Could not reach the server. Check your connection and try again.';
          patchAssistant({ error: errMsg });
        }
      } finally {
        recordUsage({
          category: 'chat',
          modelId,
          inputText: `${augmentedSys}\n${historyForApi.map((m) => m.content).join('\n')}`,
          outputText: accumulated,
          durationMs: Date.now() - startedAt,
          ok: succeeded,
          error: errMsg,
        });
        if (abortRef.current === controller) {
          abortRef.current = null;
          setIsStreaming(false);
        }
      }
    },
    [preferences.locale, budget, usageRecords, buildAugmentedSystemInstruction, recordUsage]
  );

  const handleSendMessage = useCallback(
    (text: string, attachments: Attachment[]) => {
      const now = Date.now();
      const userMessage: ChatMessage = {
        id: createId('msg'),
        role: 'user',
        content: text,
        createdAt: now,
        attachments: attachments.length > 0 ? attachments : undefined,
      };
      const assistantMessage: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        content: '',
        createdAt: now + 1,
        modelId: activeConversation.modelId,
        thinkingLevel: activeConversation.thinkingLevel,
      };

      const isSaved =
        activeConversationId !== null &&
        conversations.some((c) => c.id === activeConversationId);

      const historyForApi = [...activeConversation.messages.filter((m) => !m.error), userMessage];
      const fallbackTitle =
        preferences.locale === 'ar'
          ? 'محادثة جديدة'
          : preferences.locale === 'fr'
            ? 'Nouvelle conversation'
            : 'Untitled chat';

      if (isSaved && activeConversationId) {
        const nextTitle =
          activeConversation.title ||
          deriveConversationTitle(text || attachments[0]?.name || '', fallbackTitle);

        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConversationId
              ? {
                  ...c,
                  title: nextTitle,
                  updatedAt: now,
                  messages: [...c.messages, userMessage, assistantMessage],
                }
              : c
          )
        );
        void streamAssistantTurn(
          activeConversationId,
          activeConversation.modelId,
          activeConversation.thinkingLevel,
          activeConversation.systemInstruction,
          historyForApi,
          assistantMessage.id
        );
      } else {
        const newConv: Conversation = {
          ...activeConversation,
          title: deriveConversationTitle(text || attachments[0]?.name || '', fallbackTitle),
          updatedAt: now,
          messages: [userMessage, assistantMessage],
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveConversationId(newConv.id);
        setDraftConversation(
          createEmptyConversation({
            modelId: preferences.defaultModelId,
            thinkingLevel: preferences.defaultThinkingLevel,
          })
        );
        void streamAssistantTurn(
          newConv.id,
          newConv.modelId,
          newConv.thinkingLevel,
          newConv.systemInstruction,
          historyForApi,
          assistantMessage.id
        );
      }
    },
    [
      activeConversation,
      activeConversationId,
      conversations,
      preferences.defaultModelId,
      preferences.defaultThinkingLevel,
      preferences.locale,
      streamAssistantTurn,
    ]
  );

  const handleRetryLast = useCallback(() => {
    if (!activeConversationId) return;
    const conv = conversations.find((c) => c.id === activeConversationId);
    if (!conv || conv.messages.length === 0) return;

    const trimmed = [...conv.messages];
    if (trimmed[trimmed.length - 1]?.role === 'assistant') {
      trimmed.pop();
    }
    const lastUser = trimmed[trimmed.length - 1];
    if (!lastUser || lastUser.role !== 'user') return;

    const assistantMessage: ChatMessage = {
      id: createId('msg'),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      modelId: conv.modelId,
      thinkingLevel: conv.thinkingLevel,
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === conv.id
          ? {
              ...c,
              updatedAt: Date.now(),
              messages: [...trimmed, assistantMessage],
            }
          : c
      )
    );

    void streamAssistantTurn(
      conv.id,
      conv.modelId,
      conv.thinkingLevel,
      conv.systemInstruction,
      trimmed.filter((m) => !m.error),
      assistantMessage.id
    );
  }, [activeConversationId, conversations, streamAssistantTurn]);

  const handleStopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  // Prompt Library handlers
  const handleCreatePrompt = useCallback((): SavedPrompt => {
    const newPrompt: SavedPrompt = {
      id: createId('prompt'),
      title: copy.prompts.untitledPrompt,
      category: 'writing',
      description: '',
      systemInstruction: '',
      starterMessage: '',
      recommendedModel: preferences.defaultModelId,
      updatedAt: Date.now(),
    };
    setPrompts((prev) => [newPrompt, ...prev]);
    return newPrompt;
  }, [copy.prompts.untitledPrompt, preferences.defaultModelId]);

  const handleSavePrompt = useCallback((updated: SavedPrompt) => {
    setPrompts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  }, []);

  const handleDuplicatePrompt = useCallback(
    (id: string): SavedPrompt | null => {
      const original = prompts.find((p) => p.id === id);
      if (!original) return null;
      const duplicated: SavedPrompt = {
        ...original,
        id: createId('prompt'),
        title: `${original.title} (${preferences.locale === 'ar' ? 'نسخة' : preferences.locale === 'fr' ? 'Copie' : 'Copy'})`,
        updatedAt: Date.now(),
      };
      setPrompts((prev) => [duplicated, ...prev]);
      return duplicated;
    },
    [prompts, preferences.locale]
  );

  const handleDeletePrompt = useCallback((id: string) => {
    setPrompts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleUsePromptInChat = useCallback(
    (prompt: SavedPrompt) => {
      handleNewChat({
        modelId: prompt.recommendedModel,
        systemInstruction: prompt.systemInstruction,
        starter: prompt.starterMessage,
      });
    },
    [handleNewChat]
  );

  // Version snapshot handlers (secret-free)
  const handleCreateSnapshot = useCallback(
    (label: string) => {
      const payload = stripSecretFields({
        conversations,
        prompts,
        agents,
        memories,
        apiConnections,
        workflows,
        mcpServers,
        plugins,
        profile,
        budget,
      });
      const snapshot: WorkspaceSnapshot = {
        id: createId('snap'),
        label: label.trim() || `Snapshot ${new Date().toLocaleDateString()}`,
        createdAt: Date.now(),
        counts: {
          conversations: conversations.length,
          prompts: prompts.length,
          agents: agents.length,
          memories: memories.length,
          files: kbFiles.length,
          apis: apiConnections.length,
          workflows: workflows.length,
        },
        payloadJson: JSON.stringify(payload),
      };
      setSnapshots((prev) => [snapshot, ...prev.slice(0, 9)]);
      pushNotification('info', 'Snapshot saved', snapshot.label, 'settings');
    },
    [conversations, prompts, agents, memories, kbFiles.length, apiConnections, workflows, mcpServers, plugins, profile, budget, pushNotification]
  );

  const handleRestoreSnapshot = useCallback(
    (id: string) => {
      const snap = snapshots.find((s) => s.id === id);
      if (!snap) return;
      try {
        const parsed = JSON.parse(snap.payloadJson) as Record<string, unknown>;
        if (Array.isArray(parsed.conversations)) setConversations(parsed.conversations as Conversation[]);
        if (Array.isArray(parsed.prompts)) setPrompts(parsed.prompts as SavedPrompt[]);
        if (Array.isArray(parsed.agents)) setAgents(parsed.agents as AgentProfile[]);
        if (Array.isArray(parsed.memories)) setMemories(parsed.memories as MemoryItem[]);
        if (Array.isArray(parsed.apiConnections)) setApiConnections(parsed.apiConnections as ApiConnection[]);
        if (Array.isArray(parsed.workflows)) setWorkflows(parsed.workflows as WorkflowDefinition[]);
        if (Array.isArray(parsed.mcpServers)) setMcpServers(parsed.mcpServers as McpServerRecord[]);
        if (Array.isArray(parsed.plugins)) setPlugins(parsed.plugins as PluginRecord[]);
        pushNotification('info', 'Snapshot restored', snap.label, 'settings');
      } catch {
        pushNotification('error', 'Snapshot restore failed', snap.label, 'settings');
      }
    },
    [snapshots, pushNotification]
  );

  const handleDeleteSnapshot = useCallback((id: string) => {
    setSnapshots((prev) => prev.filter((s) => s.id !== id));
  }, []);

  // Marketplace real installer
  const handleInstallMarketplaceItem = useCallback(
    (item: MarketplaceItem) => {
      if (installedMarketplaceIds.includes(item.id)) return;
      const p = item.payload;
      if (item.kind === 'agent') {
        setAgents((prev) => [
          {
            id: createId('agent'),
            name: String(p.name || item.title),
            role: String(p.role || item.description),
            category: 'custom',
            modelId: String(p.modelId || 'gemini-helium'),
            thinkingLevel: (p.thinkingLevel as AgentProfile['thinkingLevel']) || 'medium',
            systemInstruction: String(p.systemInstruction || ''),
            tools: Array.isArray(p.tools) ? (p.tools as string[]) : [],
            memoryEnabled: true,
            requiresApprovalForWrites: false,
            isCustom: true,
            updatedAt: Date.now(),
          },
          ...prev,
        ]);
      } else if (item.kind === 'prompt') {
        setPrompts((prev) => [
          {
            id: createId('prompt'),
            title: String(p.title || item.title),
            category: 'engineering',
            description: String(p.description || item.description),
            systemInstruction: String(p.systemInstruction || ''),
            starterMessage: String(p.starterMessage || ''),
            recommendedModel: (p.recommendedModel as ModelId) || preferences.defaultModelId,
            updatedAt: Date.now(),
          },
          ...prev,
        ]);
      } else if (item.kind === 'workflow') {
        setWorkflows((prev) => [
          {
            id: createId('wf'),
            name: String(p.name || item.title),
            description: String(p.description || item.description),
            nodes: Array.isArray(p.nodes) ? (p.nodes as WorkflowDefinition['nodes']) : [],
            edges: Array.isArray(p.edges) ? (p.edges as WorkflowDefinition['edges']) : [],
            updatedAt: Date.now(),
          },
          ...prev,
        ]);
      } else if (item.kind === 'mcp') {
        setMcpServers((prev) => [
          {
            id: createId('mcp'),
            name: String(p.name || item.title),
            transport: (p.transport as 'http' | 'stdio') || 'http',
            endpoint: String(p.endpoint || '/api/health'),
            tools: Array.isArray(p.tools) ? (p.tools as string[]) : [],
            enabled: true,
          },
          ...prev,
        ]);
      } else if (item.kind === 'plugin') {
        setPlugins((prev) => [
          {
            id: createId('plg'),
            name: String(p.name || item.title),
            description: item.description,
            permissions: item.permissions,
            version: item.version,
            enabled: true,
          },
          ...prev,
        ]);
      }
      setInstalledMarketplaceIds((prev) => [...prev, item.id]);
      pushNotification('info', `Installed: ${item.title}`, `Added to ${item.kind} workspace.`, 'ecosystem');
    },
    [installedMarketplaceIds, preferences.defaultModelId, pushNotification]
  );

  // Settings data actions
  const handleExportData = useCallback(() => {
    const payload = buildExportPayload(conversations, prompts);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `lumora-export-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [conversations, prompts]);

  const handleClearHistory = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setConversations([]);
    setActiveConversationId(null);
    setDraftConversation(
      createEmptyConversation({
        modelId: preferences.defaultModelId,
        thinkingLevel: preferences.defaultThinkingLevel,
      })
    );
  }, [preferences.defaultModelId, preferences.defaultThinkingLevel]);

  const handleRestoreSamples = useCallback(() => {
    const samples = buildSeedConversations();
    setConversations((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      const missing = samples.filter((s) => !existingIds.has(s.id));
      return missing.length > 0 ? [...missing, ...prev] : prev;
    });
  }, []);

  const sidebarSharedProps = {
    activeView,
    onNavigate: setActiveView,
    conversations,
    activeConversationId,
    onSelectConversation: handleSelectConversation,
    onNewChat: () => handleNewChat(),
    onRenameConversation: handleRenameConversation,
    onDeleteConversation: handleDeleteConversation,
    searchQuery: sidebarSearch,
    onSearchChange: setSidebarSearch,
    locale: preferences.locale,
    onToggleLocale: () =>
      setPreferences((prev) => ({
        ...prev,
        locale: prev.locale === 'en' ? 'ar' : prev.locale === 'ar' ? 'fr' : 'en',
      })),
    effectiveTheme,
    onToggleTheme: () =>
      setPreferences((prev) => ({
        ...prev,
        theme: effectiveTheme === 'dark' ? 'light' : 'dark',
      })),
    copy,
    unreadNotifications,
    isAdmin: accountUser?.role === 'admin',
    onOpenNotifications: () => setNotificationsOpen(true),
  };

  const viewNavProps = {
    locale: preferences.locale,
    copy,
    sidebarCollapsed,
    onExpandSidebar: () => setSidebarCollapsed(false),
    onOpenMobileMenu: () => setMobileMenuOpen(true),
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-canvas text-ink">
      {/* Desktop sidebar */}
      {!sidebarCollapsed && (
        <div className="hidden h-full lg:block">
          <Sidebar
            {...sidebarSharedProps}
            onCollapse={() => setSidebarCollapsed(true)}
          />
        </div>
      )}

      {/* Mobile slide-in navigation */}
      {mobileMenuOpen && (
        <Sidebar
          {...sidebarSharedProps}
          mobileOpen
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Active OS view */}
      <div className="flex min-w-0 flex-1 overflow-hidden">
        {activeView === 'chat' && (
          <ChatWorkspace
            conversation={activeConversation}
            onUpdateModel={(modelId) =>
              updateActiveConversation((c) => ({
                ...c,
                modelId,
                thinkingLevel: resolveThinkingLevel(modelId, c.thinkingLevel),
              }))
            }
            onUpdateThinkingLevel={(thinkingLevel) =>
              updateActiveConversation((c) => ({
                ...c,
                thinkingLevel: resolveThinkingLevel(c.modelId, thinkingLevel),
              }))
            }
            onUpdateSystemInstruction={(systemInstruction) =>
              updateActiveConversation((c) => ({ ...c, systemInstruction }))
            }
            onSendMessage={handleSendMessage}
            onRetryLast={handleRetryLast}
            onStopStreaming={handleStopStreaming}
            isStreaming={isStreaming}
            serverConfigured={serverConfigured}
            enterToSend={preferences.enterToSend}
            readingSize={preferences.readingSize}
            pendingStarter={pendingStarter}
            onClearPendingStarter={() => setPendingStarter('')}
            agents={agents}
            knowledgeEnabled={knowledgeEnabled}
            onToggleKnowledge={() => setKnowledgeEnabled((v) => !v)}
            memoryCount={memories.filter((m) => m.enabled).length}
            unreadNotifications={unreadNotifications}
            onOpenNotifications={() => setNotificationsOpen(true)}
            {...viewNavProps}
          />
        )}

        {activeView === 'design' && (
          <DesignStudioView
            locale={preferences.locale}
            copy={copy}
            sidebarCollapsed={sidebarCollapsed}
            onExpandSidebar={() => setSidebarCollapsed(false)}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onRecordUsage={recordUsage}
            accountUser={accountUser}
            accountCsrfToken={accountCsrfToken}
            onOpenAccount={() => setActiveView('account')}
          />
        )}

        {activeView === 'brands' && <BrandKitView onOpenDesign={() => setActiveView('design')} {...viewNavProps} />}
        {activeView === 'documents' && <DocumentView {...viewNavProps} />}

        {activeView === 'presentations' && <PresentationView {...viewNavProps} />}

        {activeView === 'whiteboard' && <WhiteboardView {...viewNavProps} />}

        {activeView === 'websites' && <WebsiteBuilderView {...viewNavProps} />}

        {activeView === 'skills' && <SkillsView onOpenDesign={() => setActiveView('design')} {...viewNavProps} />}

        {activeView === 'models' && (
          <ModelsView
            defaultModelId={preferences.defaultModelId}
            onSetDefaultModel={(defaultModelId) =>
              setPreferences((prev) => ({
                ...prev,
                defaultModelId,
                defaultThinkingLevel: resolveThinkingLevel(
                  defaultModelId,
                  prev.defaultThinkingLevel
                ),
              }))
            }
            onStartChatWithModel={(modelId) => handleNewChat({ modelId })}
            universalModels={universalModels}
            onAddUniversalModel={(model) =>
              setUniversalModels((prev) => [model, ...prev.filter((m) => m.id !== model.id)])
            }
            onRemoveUniversalModel={(id) =>
              setUniversalModels((prev) => prev.filter((m) => m.id !== id))
            }
            onTogglePinModel={(id) =>
              setUniversalModels((prev) =>
                prev.map((m) => (m.id === id ? { ...m, isPinned: !m.isPinned } : m))
              )
            }
            onMergeDiscoveredModels={(discovered) =>
              setUniversalModels((prev) => {
                const map = new Map(prev.map((m) => [m.id, m]));
                for (const d of discovered) {
                  if (!map.has(d.id)) map.set(d.id, d);
                }
                return Array.from(map.values());
              })
            }
            providerStatus={providerStatus}
            {...viewNavProps}
          />
        )}

        {activeView === 'prompts' && (
          <PromptsView
            prompts={prompts}
            onCreatePrompt={handleCreatePrompt}
            onSavePrompt={handleSavePrompt}
            onDuplicatePrompt={handleDuplicatePrompt}
            onDeletePrompt={handleDeletePrompt}
            onUsePromptInChat={handleUsePromptInChat}
            {...viewNavProps}
          />
        )}

        {activeView === 'agents' && (
          <AgentsView
            agents={agents}
            onSaveAgent={(agent) =>
              setAgents((prev) => prev.map((a) => (a.id === agent.id ? agent : a)))
            }
            onCreateAgent={(agent) => setAgents((prev) => [agent, ...prev])}
            onDeleteAgent={(id) => setAgents((prev) => prev.filter((a) => a.id !== id))}
            onLaunchAgentChat={(agent) =>
              handleNewChat({
                modelId:
                  agent.modelId === 'gemini-4-hydrogen' ||
                  agent.modelId === 'gemini-3.5-flash-lite'
                    ? agent.modelId
                    : 'gemini-helium',
                systemInstruction: agent.systemInstruction,
              })
            }
            onRecordUsage={recordUsage}
            onPushNotification={(level, title, body) =>
              pushNotification(level, title, body, 'agents')
            }
            {...viewNavProps}
          />
        )}

        {activeView === 'benchmark' && (
          <BenchmarkView onRecordUsage={recordUsage} {...viewNavProps} />
        )}

        {activeView === 'image' && (
          <ImageStudioView
            onRecordUsage={recordUsage}
            onPushNotification={(level, title, body) =>
              pushNotification(level, title, body, 'image')
            }
            {...viewNavProps}
          />
        )}

        {activeView === 'video' && (
          <VideoStudioView
            onRecordUsage={recordUsage}
            onPushNotification={(level, title, body) =>
              pushNotification(level, title, body, 'video')
            }
            {...viewNavProps}
          />
        )}

        {activeView === 'audio' && (
          <AudioStudioView
            onRecordUsage={recordUsage}
            onPushNotification={(level, title, body) =>
              pushNotification(level, title, body, 'audio')
            }
            {...viewNavProps}
          />
        )}

        {activeView === 'library' && <MediaLibraryView {...viewNavProps} />}
        {activeView === 'support' && <SupportView user={accountUser} csrfToken={accountCsrfToken} onOpenAccount={() => setActiveView('account')} {...viewNavProps} />}

        {activeView === 'knowledge' && (
          <KnowledgeView
            files={kbFiles}
            chunks={kbChunks}
            memories={memories}
            onImportFiles={(newFiles, newChunks) => {
              setKbFiles((prev) => [...newFiles, ...prev]);
              setKbChunks((prev) => [...newChunks, ...prev].slice(0, 800));
              pushNotification('info', 'Files indexed', `Imported ${newFiles.length} file(s).`, 'knowledge');
            }}
            onDeleteFile={(id) => {
              setKbFiles((prev) => prev.filter((f) => f.id !== id));
              setKbChunks((prev) => prev.filter((c) => c.fileId !== id));
            }}
            onAddMemory={(item) => setMemories((prev) => [item, ...prev])}
            onToggleMemory={(id) =>
              setMemories((prev) =>
                prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled, updatedAt: Date.now() } : m))
              )
            }
            onDeleteMemory={(id) => setMemories((prev) => prev.filter((m) => m.id !== id))}
            onAskAboutContext={(question, contextText) =>
              handleNewChat({
                systemInstruction: `Answer strictly using the cited context when relevant:\n\n${contextText}`,
                starter: question,
              })
            }
            {...viewNavProps}
          />
        )}

        {activeView === 'code' && (
          <CodeSandboxView
            files={codeFiles}
            onSaveFiles={setCodeFiles}
            onAskAiCode={(prompt) => handleNewChat({ starter: prompt })}
            {...viewNavProps}
          />
        )}

        {activeView === 'github' && (
          <GitHubView
            onImportToCode={(path, content) => {
              const ext = path.split('.').pop()?.toLowerCase() || '';
              const next: WorkspaceFile = {
                id: createId('code'),
                path,
                language: ext === 'ts' || ext === 'tsx' ? 'typescript' : ext === 'js' || ext === 'jsx' ? 'javascript' : ext || 'text',
                content,
                originalContent: content,
              };
              setCodeFiles((prev) => [next, ...prev.filter((f) => f.path !== path)]);
              setActiveView('code');
              pushNotification('info', 'Opened in Sandbox', path, 'code');
            }}
            onAskAiRepo={(prompt) => handleNewChat({ starter: prompt })}
            {...viewNavProps}
          />
        )}

        {activeView === 'apihub' && (
          <ApiHubView
            connections={apiConnections}
            onSaveConnections={setApiConnections}
            onRecordUsage={recordUsage}
            onPushNotification={(level, title, body) =>
              pushNotification(level, title, body, 'apihub')
            }
            {...viewNavProps}
          />
        )}

        {activeView === 'workflows' && (
          <WorkflowsView
            workflows={workflows}
            onSaveWorkflows={setWorkflows}
            agents={agents}
            apiConnections={apiConnections}
            onRecordUsage={recordUsage}
            onPushNotification={(level, title, body) =>
              pushNotification(level, title, body, 'workflows')
            }
            {...viewNavProps}
          />
        )}

        {activeView === 'ecosystem' && (
          <EcosystemView
            installedMarketplaceIds={installedMarketplaceIds}
            onInstallMarketplaceItem={handleInstallMarketplaceItem}
            mcpServers={mcpServers}
            onSaveMcpServers={setMcpServers}
            plugins={plugins}
            onSavePlugins={setPlugins}
            {...viewNavProps}
          />
        )}

        {activeView === 'usage' && (
          <UsageBillingView
            records={usageRecords}
            onClearRecords={() => {
              setUsageRecords([]);
              budgetWarnedRef.current = false;
            }}
            budget={budget}
            onChangeBudget={(next) => {
              budgetWarnedRef.current = false;
              setBudget(next);
            }}
            {...viewNavProps}
          />
        )}

        {activeView === 'admin' && <AdminView user={accountUser} csrfToken={accountCsrfToken} {...viewNavProps} />}

        {activeView === 'account' && (
          <AccountView
            user={accountUser}
            csrfToken={accountCsrfToken}
            onAuthenticated={(user, csrfToken) => {
              setAccountUser(user);
              setAccountCsrfToken(csrfToken);
              pushNotification('info', 'Account connected', user.email, 'account');
            }}
            onLogout={() => {
              setAccountUser(null);
              setAccountCsrfToken('');
            }}
            onOpenDesign={() => setActiveView('design')}
            {...viewNavProps}
          />
        )}

        {activeView === 'settings' && (
          <SettingsView
            theme={preferences.theme}
            onChangeTheme={(theme) => setPreferences((prev) => ({ ...prev, theme }))}
            readingSize={preferences.readingSize}
            onChangeReadingSize={(readingSize) =>
              setPreferences((prev) => ({ ...prev, readingSize }))
            }
            onChangeLocale={(locale) => setPreferences((prev) => ({ ...prev, locale }))}
            defaultModelId={preferences.defaultModelId}
            onChangeDefaultModel={(defaultModelId) =>
              setPreferences((prev) => ({
                ...prev,
                defaultModelId,
                defaultThinkingLevel: resolveThinkingLevel(
                  defaultModelId,
                  prev.defaultThinkingLevel
                ),
              }))
            }
            defaultThinkingLevel={preferences.defaultThinkingLevel}
            onChangeDefaultThinking={(defaultThinkingLevel) =>
              setPreferences((prev) => ({
                ...prev,
                defaultThinkingLevel: resolveThinkingLevel(
                  prev.defaultModelId,
                  defaultThinkingLevel
                ),
              }))
            }
            enterToSend={preferences.enterToSend}
            onChangeEnterToSend={(enterToSend) =>
              setPreferences((prev) => ({ ...prev, enterToSend }))
            }
            onExportData={handleExportData}
            onClearHistory={handleClearHistory}
            onRestoreSamples={handleRestoreSamples}
            snapshots={snapshots}
            onCreateSnapshot={handleCreateSnapshot}
            onRestoreSnapshot={handleRestoreSnapshot}
            onDeleteSnapshot={handleDeleteSnapshot}
            profile={profile}
            onChangeProfile={setProfile}
            {...viewNavProps}
          />
        )}
      </div>

      <NotificationsDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onClearAll={() => setNotifications([])}
        onNavigate={setActiveView}
      />
    </div>
  );
}
