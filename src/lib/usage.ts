// Usage tracking, cost estimation, budget threshold alerts, credits & workspace backup types.

export type UsageCategory = 'chat' | 'agent' | 'benchmark' | 'workflow' | 'image' | 'video' | 'audio' | 'api-hub' | 'design';

export interface UsageRecord {
  id: string;
  timestamp: number;
  category: UsageCategory;
  modelId: string;
  providerId: string;
  project: string;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
  estimatedCostUsd: number | null;
  creditsUsed: number;
  ok: boolean;
  error?: string;
}

export interface BudgetConfig {
  monthlyLimitUsd: number;
  warningThresholdPct: number;
  blockOnExceed: boolean;
  planId: 'free' | 'pro' | 'team' | 'enterprise';
  creditsAllowance: number;
}

export type BudgetStatus = 'ok' | 'warn' | 'exceeded';

export function checkBudgetStatus(
  spentUsd: number,
  budget: BudgetConfig
): { status: BudgetStatus; percentUsed: number } {
  if (budget.monthlyLimitUsd <= 0) return { status: 'ok', percentUsed: 0 };
  const percentUsed = Math.round((spentUsd / budget.monthlyLimitUsd) * 1000) / 10;
  if (spentUsd >= budget.monthlyLimitUsd) return { status: 'exceeded', percentUsed };
  if (percentUsed >= budget.warningThresholdPct) return { status: 'warn', percentUsed };
  return { status: 'ok', percentUsed };
}

export function aggregateUsage(records: UsageRecord[]) {
  const byModel = new Map<string, { requests: number; inputTokens: number; outputTokens: number; costUsd: number; avgMs: number; totalMs: number }>();
  const byCategory = new Map<UsageCategory, number>();
  let totalInput = 0;
  let totalOutput = 0;
  let totalCostUsd = 0;
  let totalCredits = 0;
  let failedCount = 0;

  for (const r of records) {
    totalInput += r.inputTokens;
    totalOutput += r.outputTokens;
    totalCostUsd += r.estimatedCostUsd ?? 0;
    totalCredits += r.creditsUsed;
    if (!r.ok) failedCount += 1;

    byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + 1);
    const prev = byModel.get(r.modelId) ?? {
      requests: 0,
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 0,
      avgMs: 0,
      totalMs: 0,
    };
    prev.requests += 1;
    prev.inputTokens += r.inputTokens;
    prev.outputTokens += r.outputTokens;
    prev.costUsd += r.estimatedCostUsd ?? 0;
    prev.totalMs += r.durationMs;
    prev.avgMs = Math.round(prev.totalMs / prev.requests);
    byModel.set(r.modelId, prev);
  }

  return {
    totalRequests: records.length,
    totalInput,
    totalOutput,
    totalCostUsd: Math.round(totalCostUsd * 1_000_000) / 1_000_000,
    totalCredits: Math.round(totalCredits * 100) / 100,
    failedCount,
    byModel: Array.from(byModel.entries())
      .map(([modelId, stats]) => ({ modelId, ...stats }))
      .sort((a, b) => b.requests - a.requests),
    byCategory: Array.from(byCategory.entries()).map(([category, count]) => ({ category, count })),
  };
}

export interface WorkspaceNotification {
  id: string;
  level: 'info' | 'warning' | 'error' | 'approval';
  title: string;
  body: string;
  timestamp: number;
  read: boolean;
  sourceView?: string;
}

export interface WorkspaceSnapshot {
  id: string;
  label: string;
  createdAt: number;
  counts: {
    conversations: number;
    prompts: number;
    agents: number;
    memories: number;
    files: number;
    apis: number;
    workflows: number;
  };
  payloadJson: string;
}

export const PLAN_TIERS = [
  {
    id: 'free' as const,
    name: 'Starter',
    audience: 'For individual exploration',
    monthlyPrice: '$0',
    credits: 500,
    limits: '1 workspace · Local backups · Core chat & prompts',
  },
  {
    id: 'pro' as const,
    name: 'Pro',
    audience: 'For builders & analysts',
    monthlyPrice: '$24',
    credits: 10000,
    limits: 'Unlimited agents · API Hub · Benchmark Lab · Studios',
  },
  {
    id: 'team' as const,
    name: 'Team',
    audience: 'For collaborative product teams',
    monthlyPrice: '$59 / seat',
    credits: 50000,
    limits: 'Shared knowledge · RBAC roles · Approval gates · Audit log',
  },
  {
    id: 'enterprise' as const,
    name: 'Enterprise',
    audience: 'For regulated organizations',
    monthlyPrice: 'Custom',
    credits: 250000,
    limits: 'Dedicated gateways · SSO/SCIM · Custom SLAs · Region pinning',
  },
];

export interface MarketplaceItem {
  id: string;
  kind: 'agent' | 'prompt' | 'workflow' | 'mcp' | 'plugin';
  title: string;
  author: string;
  category: string;
  description: string;
  permissions: string[];
  version: string;
  installed?: boolean;
  payload: Record<string, unknown>;
}

export const MARKETPLACE_CATALOG: MarketplaceItem[] = [
  {
    id: 'mkt_agent_rtl_qa',
    kind: 'agent',
    title: 'Arabic/French RTL Quality Auditor',
    author: 'Studio Core',
    category: 'Localization',
    description: 'Audits bilingual EN/AR/FR UI strings, punctuation spacing, and RTL layout alignment.',
    permissions: ['knowledge-search', 'memory'],
    version: '1.1.0',
    payload: {
      name: 'RTL Quality Auditor',
      role: 'Audits Arabic RTL and French localization copy',
      category: 'custom',
      modelId: 'gemini-helium',
      thinkingLevel: 'medium',
      systemInstruction: 'Inspect UI copy for natural Arabic (RTL), English, and French phrasing. Flag literal translations, punctuation flips, and missing plurals.',
      tools: ['knowledge-search', 'memory'],
    },
  },
  {
    id: 'mkt_prompt_openapi_doc',
    kind: 'prompt',
    title: 'OpenAPI Contract Reviewer',
    author: 'Studio Core',
    category: 'Engineering',
    description: 'Evaluates REST endpoints for pagination consistency, idempotency, error schemas, and auth gaps.',
    permissions: ['chat'],
    version: '1.0.2',
    payload: {
      title: 'OpenAPI Contract Reviewer',
      category: 'engineering',
      description: 'Reviews REST API contracts for consistency, pagination, and safe error envelopes.',
      systemInstruction: 'Review the endpoint schema for HTTP semantics, auth boundaries, pagination edge cases, and error payloads. Present findings in a compact table.',
      starterMessage: 'Review this API endpoint specification:\n\n',
      recommendedModel: 'gemini-4-hydrogen',
    },
  },
  {
    id: 'mkt_workflow_pr_summary',
    kind: 'workflow',
    title: 'Release Notes from Changelog',
    author: 'Studio Core',
    category: 'Automation',
    description: 'Transforms raw commit lists into user-facing English and Arabic release notes with human sign-off.',
    permissions: ['chat', 'approval-gate'],
    version: '1.0.0',
    payload: {
      name: 'Release Notes from Changelog',
      description: 'Converts commit diffs into polished bilingual release notes.',
      nodes: [
        { id: 'rn1', type: 'trigger', title: 'Commit Notes', config: {}, x: 24, y: 80 },
        {
          id: 'rn2',
          type: 'prompt',
          title: 'English Draft',
          config: {
            modelId: 'gemini-helium',
            systemInstruction: 'Write concise, customer-facing release notes grouped by Added, Improved, and Fixed.',
            promptTemplate: 'Turn these commits into clean release notes:\n{{input}}',
          },
          x: 260,
          y: 80,
        },
        {
          id: 'rn3',
          type: 'prompt',
          title: 'Arabic Adaptation',
          config: {
            modelId: 'gemini-helium',
            systemInstruction: 'Adapt release notes into natural commercial Arabic.',
            promptTemplate: 'Adapt these release notes to natural Arabic:\n{{prev}}',
          },
          x: 496,
          y: 80,
        },
        { id: 'rn4', type: 'output', title: 'Bilingual Notes', config: {}, x: 732, y: 80 },
      ],
      edges: [
        { id: 'rne1', from: 'rn1', to: 'rn2' },
        { id: 'rne2', from: 'rn2', to: 'rn3' },
        { id: 'rne3', from: 'rn3', to: 'rn4' },
      ],
    },
  },
  {
    id: 'mkt_mcp_filesystem_readonly',
    kind: 'mcp',
    title: 'Read-Only Knowledge Search MCP',
    author: 'Studio Core',
    category: 'MCP Server',
    description: 'Exposes local indexed folder chunks as structured tool calls for research and engineering agents.',
    permissions: ['read:knowledge'],
    version: '1.0.0',
    payload: {
      name: 'Knowledge Search MCP',
      transport: 'http',
      endpoint: '/api/health',
      tools: ['search_chunks', 'list_folders', 'read_file_preview'],
    },
  },
  {
    id: 'mkt_plugin_export_guard',
    kind: 'plugin',
    title: 'Secret Redaction Guard',
    author: 'Studio Core',
    category: 'Security',
    description: 'Automatically strips API keys, tokens, and authorization headers from API Hub logs and backups.',
    permissions: ['filter:exports', 'filter:logs'],
    version: '1.2.0',
    payload: {
      name: 'Secret Redaction Guard',
      scope: 'global',
      enabledByDefault: true,
    },
  },
];
