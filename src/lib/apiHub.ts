// Universal API Hub types, OpenAPI importer, and secret-free export utilities.
import { stripSecretFields } from './security';

export type ApiAuthType = 'none' | 'bearer-env' | 'header-env' | 'query-env';

export type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiConnection {
  id: string;
  name: string;
  providerName: string;
  protocol: 'rest' | 'openai-compatible' | 'anthropic-compatible' | 'mcp-http' | 'websocket';
  baseUrl: string;
  endpoint: string;
  method: ApiMethod;
  authType: ApiAuthType;
  envVarName: string; // references server environment variable only; never stores raw secret
  authHeaderName: string;
  headers: Record<string, string>;
  defaultBody: string;
  timeoutMs: number;
  retries: number;
  streaming: boolean;
  notes: string;
  assignedAgents: string[];
  lastTestedAt?: number;
  lastStatus?: number;
  lastLatencyMs?: number;
  updatedAt: number;
}

export interface ApiTestLog {
  id: string;
  connectionId: string;
  connectionName: string;
  method: string;
  url: string;
  status: number;
  durationMs: number;
  ok: boolean;
  timestamp: number;
  summary: string;
}

export interface OpenApiImportResult {
  connections: ApiConnection[];
  warnings: string[];
}

export function buildDefaultApiConnections(): ApiConnection[] {
  const now = Date.now();
  return [
    {
      id: 'api_openrouter_models',
      name: 'OpenRouter Model Discovery',
      providerName: 'OpenRouter',
      protocol: 'openai-compatible',
      baseUrl: 'https://openrouter.ai/api/v1',
      endpoint: '/models',
      method: 'GET',
      authType: 'bearer-env',
      envVarName: 'OPENROUTER_API_KEY',
      authHeaderName: 'Authorization',
      headers: { Accept: 'application/json' },
      defaultBody: '',
      timeoutMs: 12000,
      retries: 1,
      streaming: false,
      notes: 'Lists available models across GPT, Claude, Qwen, DeepSeek, Llama, and Mistral.',
      assignedAgents: ['agent_research', 'agent_architect'],
      updatedAt: now,
    },
    {
      id: 'api_github_meta',
      name: 'GitHub Public User Profile',
      providerName: 'GitHub',
      protocol: 'rest',
      baseUrl: 'https://api.github.com',
      endpoint: '/repos/vercel/next.js',
      method: 'GET',
      authType: 'bearer-env',
      envVarName: 'GITHUB_TOKEN',
      authHeaderName: 'Authorization',
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'AI-Model-Studio',
      },
      defaultBody: '',
      timeoutMs: 10000,
      retries: 1,
      streaming: false,
      notes: 'Inspects repository metadata, stars, default branch, and open issues.',
      assignedAgents: ['agent_swe', 'agent_reviewer'],
      updatedAt: now,
    },
    {
      id: 'api_httpbin_echo',
      name: 'JSON Echo Connectivity Check',
      providerName: 'HTTPBin',
      protocol: 'rest',
      baseUrl: 'https://httpbin.org',
      endpoint: '/post',
      method: 'POST',
      authType: 'none',
      envVarName: '',
      authHeaderName: 'Authorization',
      headers: { 'Content-Type': 'application/json' },
      defaultBody: JSON.stringify({ source: 'LUMORA', check: 'ok' }, null, 2),
      timeoutMs: 10000,
      retries: 0,
      streaming: false,
      notes: 'Safe public test endpoint for verifying outbound JSON POST requests and latency.',
      assignedAgents: [],
      updatedAt: now,
    },
  ];
}

export function exportApiConnectionsSafely(connections: ApiConnection[]): string {
  const sanitized = connections.map((c) => stripSecretFields({ ...c }));
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      schema: 'ai-model-studio.api-hub.v1',
      note: 'Secrets are never included. Configure referenced envVarName values on the server.',
      connections: sanitized,
    },
    null,
    2
  );
}

export function importOpenApiSpec(rawJson: string): OpenApiImportResult {
  const warnings: string[] = [];
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawJson) as Record<string, unknown>;
  } catch {
    return { connections: [], warnings: ['Invalid JSON document.'] };
  }

  // Handle native AI Model Studio API Hub export format
  if (Array.isArray(parsed.connections)) {
    const imported: ApiConnection[] = [];
    for (const item of parsed.connections) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<ApiConnection>;
      if (!rec.name || !rec.baseUrl) continue;
      imported.push({
        id: `api_imp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name: String(rec.name).slice(0, 120),
        providerName: String(rec.providerName || 'Imported').slice(0, 80),
        protocol: rec.protocol || 'rest',
        baseUrl: String(rec.baseUrl).slice(0, 300),
        endpoint: String(rec.endpoint || '/').slice(0, 300),
        method: rec.method || 'GET',
        authType: rec.authType || 'none',
        envVarName: String(rec.envVarName || '').slice(0, 64),
        authHeaderName: String(rec.authHeaderName || 'Authorization').slice(0, 64),
        headers: rec.headers && typeof rec.headers === 'object' ? rec.headers : {},
        defaultBody: typeof rec.defaultBody === 'string' ? rec.defaultBody : '',
        timeoutMs: Number(rec.timeoutMs) || 12000,
        retries: Number(rec.retries) || 0,
        streaming: Boolean(rec.streaming),
        notes: String(rec.notes || '').slice(0, 500),
        assignedAgents: Array.isArray(rec.assignedAgents) ? rec.assignedAgents : [],
        updatedAt: Date.now(),
      });
    }
    return { connections: imported, warnings };
  }

  // Handle OpenAPI 3.x spec
  const servers = Array.isArray(parsed.servers) ? parsed.servers : [];
  const baseUrl =
    servers[0] && typeof servers[0] === 'object' && typeof (servers[0] as { url?: unknown }).url === 'string'
      ? String((servers[0] as { url: string }).url)
      : '';
  const info = (parsed.info && typeof parsed.info === 'object'
    ? parsed.info
    : {}) as Record<string, unknown>;
  const providerName = typeof info.title === 'string' ? info.title : 'OpenAPI Service';
  const paths = parsed.paths;

  if (!paths || typeof paths !== 'object' || Array.isArray(paths)) {
    return { connections: [], warnings: ['No "paths" or "connections" field found in specification.'] };
  }

  const connections: ApiConnection[] = [];
  const allowedMethods = new Set(['get', 'post', 'put', 'patch', 'delete']);

  for (const [endpoint, methodsObj] of Object.entries(paths as Record<string, unknown>)) {
    if (!methodsObj || typeof methodsObj !== 'object') continue;
    for (const [m, op] of Object.entries(methodsObj as Record<string, unknown>)) {
      if (!allowedMethods.has(m.toLowerCase())) continue;
      const opObj = (op && typeof op === 'object' ? op : {}) as Record<string, unknown>;
      const summary =
        typeof opObj.summary === 'string'
          ? opObj.summary
          : typeof opObj.operationId === 'string'
            ? opObj.operationId
            : `${m.toUpperCase()} ${endpoint}`;
      connections.push({
        id: `api_oa_${Date.now().toString(36)}_${connections.length}`,
        name: summary.slice(0, 120),
        providerName: providerName.slice(0, 80),
        protocol: 'rest',
        baseUrl: baseUrl || 'https://api.example.com',
        endpoint,
        method: m.toUpperCase() as ApiMethod,
        authType: 'none',
        envVarName: '',
        authHeaderName: 'Authorization',
        headers: { Accept: 'application/json' },
        defaultBody: '',
        timeoutMs: 12000,
        retries: 0,
        streaming: false,
        notes: typeof opObj.description === 'string' ? opObj.description.slice(0, 400) : '',
        assignedAgents: [],
        updatedAt: Date.now(),
      });
      if (connections.length >= 25) {
        warnings.push('Imported first 25 operations to keep the registry manageable.');
        return { connections, warnings };
      }
    }
  }

  if (!baseUrl) {
    warnings.push('No server URL found in spec; update baseUrl before testing.');
  }

  return { connections, warnings };
}
