import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isPrivateOrBlockedHost,
  isValidEnvVarName,
  redactHeaders,
  sanitizeHeaderMap,
  stripSecretFields,
  validateExternalUrl,
} from './security';
import {
  PROVIDER_DIRECTORY,
  INITIAL_UNIVERSAL_MODELS,
  estimateCostUsd,
  estimateTextTokens,
  filterUniversalModels,
  parseDiscoveredModelsPayload,
} from './providers';
import {
  buildDefaultApiConnections,
  exportApiConnectionsSafely,
  importOpenApiSpec,
} from './apiHub';
import {
  buildKnowledgeGraph,
  buildSeedMemories,
  chunkTextContent,
  classifyFileKind,
  searchKnowledgeChunks,
} from './knowledge';
import {
  buildSeedWorkflows,
  evaluateCondition,
  interpolateTemplate,
  orderWorkflowNodes,
} from './workflows';
import {
  aggregateUsage,
  checkBudgetStatus,
  UsageRecord,
} from './usage';
import { COPY } from './i18n';

describe('security guards', () => {
  it('blocks localhost, RFC1918, metadata, and IPv6 private hosts', () => {
    assert.equal(isPrivateOrBlockedHost('localhost'), true);
    assert.equal(isPrivateOrBlockedHost('127.0.0.1'), true);
    assert.equal(isPrivateOrBlockedHost('10.0.0.5'), true);
    assert.equal(isPrivateOrBlockedHost('172.16.0.1'), true);
    assert.equal(isPrivateOrBlockedHost('192.168.1.10'), true);
    assert.equal(isPrivateOrBlockedHost('169.254.169.254'), true);
    assert.equal(isPrivateOrBlockedHost('metadata.google.internal'), true);
    assert.equal(isPrivateOrBlockedHost('::1'), true);
    assert.equal(isPrivateOrBlockedHost('api.github.com'), false);
    assert.equal(isPrivateOrBlockedHost('openrouter.ai'), false);
  });

  it('validates external URLs and rejects credentials or private hosts', () => {
    assert.equal(validateExternalUrl('https://api.github.com/repos').ok, true);
    assert.equal(validateExternalUrl('http://127.0.0.1:3000/api/health').ok, false);
    assert.equal(validateExternalUrl('ftp://example.com/file').ok, false);
    assert.equal(validateExternalUrl('https://user:pass@example.com').ok, false);
  });

  it('redacts sensitive headers and strips secret fields', () => {
    const redacted = redactHeaders({
      Authorization: 'Bearer sk-test-123',
      'X-API-Key': 'secret-key',
      'Content-Type': 'application/json',
    });
    assert.equal(redacted.Authorization, '[REDACTED]');
    assert.equal(redacted['X-API-Key'], '[REDACTED]');
    assert.equal(redacted['Content-Type'], 'application/json');

    const stripped = stripSecretFields({
      name: 'Conn',
      apiKey: 'secret',
      nested: { token: 'abc', keep: true },
    });
    assert.equal('apiKey' in stripped, false);
    assert.equal('token' in stripped.nested, false);
    assert.equal(stripped.nested.keep, true);
  });

  it('validates env var names and strips CRLF headers', () => {
    assert.equal(isValidEnvVarName('OPENROUTER_API_KEY'), true);
    assert.equal(isValidEnvVarName('bad-var'), false);
    const clean = sanitizeHeaderMap({
      Accept: 'application/json',
      'Bad:Header': 'val',
      Injected: 'foo\r\nbar',
    });
    assert.deepEqual(clean, { Accept: 'application/json' });
  });
});

describe('universal providers & model registry', () => {
  it('filters models by capability, query, and pin state', () => {
    const withPin = INITIAL_UNIVERSAL_MODELS.map((m, idx) =>
      idx === 0 ? { ...m, isPinned: true } : m
    );
    assert.equal(filterUniversalModels(withPin, { pinnedOnly: true }).length, 1);
    assert.ok(filterUniversalModels(withPin, { capability: 'video' }).length >= 1);
    assert.ok(filterUniversalModels(withPin, { query: 'transcribe' }).length >= 1);
  });

  it('estimates tokens and costs deterministically', () => {
    const enTokens = estimateTextTokens('Hello world this is a test prompt.');
    const arTokens = estimateTextTokens('مرحبا بكم في استوديو نماذج الذكاء الاصطناعي');
    assert.ok(enTokens > 0);
    assert.ok(arTokens > 0);
    const cost = estimateCostUsd(INITIAL_UNIVERSAL_MODELS[0], 1000, 1000);
    assert.ok(cost !== null && cost > 0);
  });

  it('parses OpenAI-compatible model discovery payloads', () => {
    const provider = PROVIDER_DIRECTORY.find((p) => p.id === 'openrouter')!;
    const parsed = parseDiscoveredModelsPayload(
      { data: [{ id: 'anthropic/claude-sonnet-4', name: 'Claude Sonnet 4', context_length: 200000 }] },
      provider
    );
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].id, 'anthropic/claude-sonnet-4');
    assert.equal(parsed[0].contextWindow, '200,000');
  });
});

describe('api hub import & export', () => {
  it('exports without secrets and re-imports native format', () => {
    const defaults = buildDefaultApiConnections();
    const json = exportApiConnectionsSafely(defaults);
    const imported = importOpenApiSpec(json);
    assert.equal(imported.connections.length, defaults.length);
  });

  it('imports OpenAPI 3.x paths', () => {
    const spec = JSON.stringify({
      openapi: '3.0.0',
      info: { title: 'Demo Service' },
      servers: [{ url: 'https://api.example.com' }],
      paths: {
        '/v1/items': {
          get: { summary: 'List items' },
          post: { summary: 'Create item' },
        },
      },
    });
    const res = importOpenApiSpec(spec);
    assert.equal(res.connections.length, 2);
    assert.equal(res.connections[0].baseUrl, 'https://api.example.com');
  });
});

describe('knowledge & memory', () => {
  it('classifies file kinds, chunks text, ranks search, and builds graph', () => {
    assert.equal(classifyFileKind('app.tsx', 'text/plain'), 'code');
    assert.equal(classifyFileKind('photo.png', 'image/png'), 'image');
    const chunks = chunkTextContent('f1', 'docs/architecture.md', 'Express server proxies Gemini requests safely with SSRF checks.', 40, 10);
    assert.ok(chunks.length >= 1);
    const hits = searchKnowledgeChunks(chunks, 'SSRF Gemini');
    assert.ok(hits.length >= 1);
    const graph = buildKnowledgeGraph(
      [
        {
          id: 'f1',
          name: 'architecture.md',
          path: 'docs/architecture.md',
          folder: 'docs',
          mimeType: 'text/markdown',
          size: 120,
          project: 'Studio',
          kind: 'document',
          contentPreview: 'Express server',
          chunkCount: chunks.length,
          status: 'indexed',
          importedAt: Date.now(),
        },
      ],
      buildSeedMemories()
    );
    assert.ok(graph.nodes.length >= 3);
    assert.ok(graph.edges.length >= 2);
  });
});

describe('workflows', () => {
  it('orders nodes topologically, interpolates templates, and evaluates conditions', () => {
    const wf = buildSeedWorkflows()[0];
    const ordered = orderWorkflowNodes([...wf.nodes].reverse(), wf.edges);
    assert.equal(ordered[0].type, 'trigger');
    assert.equal(ordered[ordered.length - 1].type, 'output');
    assert.equal(
      interpolateTemplate('In: {{input}} | Prev: {{prev}} | Step: {{s1}}', {
        input: 'A',
        previous: 'B',
        outputs: { s1: 'C' },
      }),
      'In: A | Prev: B | Step: C'
    );
    assert.equal(evaluateCondition('Contains warning flag', 'warning'), true);
    assert.equal(evaluateCondition('Clean output', 'warning'), false);
  });
});

describe('usage, budgets & localization', () => {
  it('checks budget thresholds and aggregates usage records', () => {
    const budget = {
      monthlyLimitUsd: 10,
      warningThresholdPct: 80,
      blockOnExceed: false,
      planId: 'pro' as const,
      creditsAllowance: 1000,
    };
    assert.equal(checkBudgetStatus(2, budget).status, 'ok');
    assert.equal(checkBudgetStatus(8.5, budget).status, 'warn');
    assert.equal(checkBudgetStatus(12, budget).status, 'exceeded');

    const records: UsageRecord[] = [
      {
        id: '1',
        timestamp: Date.now(),
        category: 'chat',
        modelId: 'gemini-helium',
        providerId: 'google',
        project: 'Test',
        inputTokens: 100,
        outputTokens: 200,
        durationMs: 500,
        estimatedCostUsd: 0.001,
        creditsUsed: 1,
        ok: true,
      },
      {
        id: '2',
        timestamp: Date.now(),
        category: 'workflow',
        modelId: 'gemini-helium',
        providerId: 'google',
        project: 'Test',
        inputTokens: 50,
        outputTokens: 50,
        durationMs: 300,
        estimatedCostUsd: 0.002,
        creditsUsed: 1,
        ok: false,
      },
    ];
    const agg = aggregateUsage(records);
    assert.equal(agg.totalRequests, 2);
    assert.equal(agg.failedCount, 1);
    assert.equal(agg.byModel[0].avgMs, 400);
  });

  it('defines matching navigation keys across EN, AR, and FR', () => {
    const enKeys = Object.keys(COPY.en.nav).sort();
    assert.deepEqual(Object.keys(COPY.ar.nav).sort(), enKeys);
    assert.deepEqual(Object.keys(COPY.fr.nav).sort(), enKeys);
  });
});
