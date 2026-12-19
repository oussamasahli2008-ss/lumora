import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { isValidModelId, resolveThinkingLevel } from './src/lib/models';
import {
  PROVIDER_DIRECTORY,
  parseDiscoveredModelsPayload,
} from './src/lib/providers';
import {
  DESIGN_GENERATION_SYSTEM_INSTRUCTION,
  createGeneratedDesignDocument,
  parseDesignGenerationPlan,
} from './src/lib/designAI';
import {
  redactHeaders,
  sanitizeHeaderMap,
  validateExternalUrl,
} from './src/lib/security';
import { createAccountRouter } from './server/accountRoutes';
import { createBillingRouter } from './server/billingRoutes';
import { createSupportRouter } from './server/supportRoutes';
import { createRecoveryRouter } from './server/recoveryRoutes';
import { JsonStore } from './server/store';
import { createCollaborationServer } from './server/collaboration';
import { getEnvSecret } from './server/secrets';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const designGenerationRequests = new Map<string, { count: number; resetAt: number }>();

function isDesignGenerationRateLimited(key: string): boolean {
  const now = Date.now();
  const current = designGenerationRequests.get(key);
  if (!current || current.resetAt <= now) {
    designGenerationRequests.set(key, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  current.count += 1;
  if (designGenerationRequests.size > 1000) designGenerationRequests.clear();
  return current.count > 5;
}

interface IncomingAttachment {
  name?: string;
  mimeType?: string;
  kind?: 'image' | 'text';
  data?: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: IncomingAttachment[];
}

interface CustomProviderRequest {
  providerId?: string;
  protocol?: 'openai-compatible' | 'anthropic-messages';
  baseUrl?: string;
  envVarName?: string;
  modelId?: string;
}

interface ChatRequestBody {
  modelId?: string;
  thinkingLevel?: string;
  systemInstruction?: string;
  messages?: IncomingMessage[];
  customProvider?: CustomProviderRequest;
}

function getClient(): GoogleGenAI | null {
  const apiKey = getEnvSecret('GEMINI_API_KEY');
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getAudioClient(): GoogleGenAI | null {
  const apiKey = getEnvSecret('GEMINI_API_KEY');
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getMediaBetaClient(): GoogleGenAI | null {
  const apiKey = getEnvSecret('GEMINI_API_KEY');
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { timeout: 300_000, headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildInputSteps(messages: IncomingMessage[]) {
  return messages.map((msg) => {
    if (msg.role === 'assistant') {
      return {
        type: 'model_output' as const,
        content: [{ type: 'text' as const, text: msg.content || '' }],
      };
    }

    const contentParts: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
    > = [];

    const textSections: string[] = [];

    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments) {
        if (!att || typeof att.data !== 'string') continue;
        if (att.kind === 'image' && att.mimeType?.startsWith('image/')) {
          contentParts.push({
            type: 'image',
            mime_type: att.mimeType,
            data: att.data,
          });
        } else if (att.kind === 'text' && att.data.trim()) {
          const safeName = (att.name || 'attachment.txt').slice(0, 120);
          textSections.push(`Attached file (${safeName}):\n\`\`\`\n${att.data.slice(0, 40000)}\n\`\`\``);
        }
      }
    }

    if (msg.content?.trim()) {
      textSections.push(msg.content);
    }

    const combinedText = textSections.join('\n\n').trim();
    if (combinedText) {
      contentParts.push({ type: 'text', text: combinedText });
    }

    if (contentParts.length === 0) {
      contentParts.push({ type: 'text', text: '' });
    }

    return {
      type: 'user_input' as const,
      content: contentParts,
    };
  });
}

function formatReadableError(error: unknown): { status: number; message: string; code: string } {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      code: 'KEY_INVALID',
      message:
        'The configured API key was rejected or lacks permission for this model. Check Settings > Secrets and try again.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message:
        'The rate limit or quota for this model has been reached. Wait a moment or switch to a lighter or paid-tier model.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message:
        'The selected model is unavailable for this key or endpoint. Verify the model name or switch to Gemini Helium.',
    };
  }
  return {
    status: 500,
    code: 'UPSTREAM_ERROR',
    message: rawMessage.slice(0, 320) || 'The request could not be completed. Please try again.',
  };
}

function safeGitHubSegment(value: string): boolean {
  return /^[A-Za-z0-9._-]+$/.test(value) && value !== '..' && value !== '.';
}

function githubHeaders(): Record<string, string> {
  const token = getEnvSecret('GITHUB_TOKEN');
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'AI-Model-Studio',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function handleCustomProviderChat(
  res: Response,
  custom: CustomProviderRequest,
  messages: IncomingMessage[],
  systemInstruction?: string
) {
  const providerDef = PROVIDER_DIRECTORY.find((p) => p.id === custom.providerId);
  const baseUrl = (custom.baseUrl || providerDef?.baseUrl || '').replace(/\/+$/, '');
  const envVarName = custom.envVarName || providerDef?.envKeyName || 'CUSTOM_AI_API_KEY';
  const protocol = custom.protocol || providerDef?.protocol || 'openai-compatible';
  const modelId = (custom.modelId || '').trim();

  if (!modelId) {
    res.status(400).json({ error: 'Model ID is required for external provider routing.', code: 'INVALID_MODEL' });
    return;
  }

  const urlCheck = validateExternalUrl(baseUrl);
  if (!urlCheck.ok) {
    res.status(400).json({ error: urlCheck.reason || 'Invalid provider URL.', code: 'BLOCKED_URL' });
    return;
  }

  const apiKey = getEnvSecret(envVarName);
  if (!apiKey) {
    res.status(503).json({
      error: `Missing server environment variable ${envVarName}. Add it in Settings > Secrets to call ${providerDef?.name || 'this provider'}.`,
      code: 'KEY_MISSING',
    });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const writeEvent = (payload: Record<string, unknown>) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60_000);

    if (protocol === 'anthropic-messages') {
      const targetUrl = `${baseUrl}/messages`;
      const upstream = await fetch(targetUrl, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: modelId,
          max_tokens: 2048,
          ...(systemInstruction ? { system: systemInstruction } : {}),
          messages: messages.map((m) => ({
            role: m.role,
            content: m.content || '',
          })),
        }),
      });
      clearTimeout(timer);
      const payload = (await upstream.json().catch(() => ({}))) as {
        content?: Array<{ type?: string; text?: string }>;
        error?: { message?: string };
      };
      if (!upstream.ok) {
        writeEvent({
          type: 'error',
          code: 'UPSTREAM_ERROR',
          error: payload.error?.message || `Provider returned HTTP ${upstream.status}.`,
        });
      } else {
        const text = (payload.content || [])
          .filter((c) => c.type === 'text' && typeof c.text === 'string')
          .map((c) => c.text)
          .join('');
        if (text) writeEvent({ type: 'delta', text });
        writeEvent({ type: 'done', emittedText: Boolean(text) });
      }
    } else {
      const targetUrl = baseUrl.endsWith('/chat/completions')
        ? baseUrl
        : `${baseUrl}/chat/completions`;
      const openAiMessages = [
        ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
        ...messages.map((m) => {
          const textExtras = (m.attachments || [])
            .filter((a) => a.kind === 'text' && a.data)
            .map((a) => `Attached (${a.name || 'file'}):\n${(a.data || '').slice(0, 20000)}`)
            .join('\n\n');
          return {
            role: m.role,
            content: [textExtras, m.content].filter(Boolean).join('\n\n'),
          };
        }),
      ];

      const upstream = await fetch(targetUrl, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelId,
          messages: openAiMessages,
          stream: false,
        }),
      });
      clearTimeout(timer);
      const payload = (await upstream.json().catch(() => ({}))) as {
        choices?: Array<{ message?: { content?: string } }>;
        error?: { message?: string };
      };
      if (!upstream.ok) {
        writeEvent({
          type: 'error',
          code: 'UPSTREAM_ERROR',
          error: payload.error?.message || `Provider returned HTTP ${upstream.status}.`,
        });
      } else {
        const text = payload.choices?.[0]?.message?.content || '';
        if (text) writeEvent({ type: 'delta', text });
        writeEvent({ type: 'done', emittedText: Boolean(text) });
      }
    }
  } catch (err) {
    const formatted = formatReadableError(err);
    writeEvent({ type: 'error', code: formatted.code, error: formatted.message });
  } finally {
    if (!res.writableEnded) res.end();
  }
}

async function startServer() {
  const app = express();
  const accountStore = new JsonStore(
    process.env.LUMORA_DATA_FILE
      ? path.resolve(process.env.LUMORA_DATA_FILE)
      : path.resolve(__dirname, '.data', 'lumora.json')
  );
  app.use('/api/billing/webhook', express.raw({ type: 'application/json' }));
  app.use(express.json({ limit: '20mb' }));
  app.use('/api', createRecoveryRouter(accountStore));
  app.use('/api', createAccountRouter(accountStore));
  app.use('/api/billing', createBillingRouter(accountStore));
  app.use('/api/support', createSupportRouter(accountStore));

  // Health & configured provider flags (booleans only — never returns secrets)
  app.get('/api/health', (_req: Request, res: Response) => {
    const configured = Boolean(getEnvSecret('GEMINI_API_KEY'));
    const providers: Record<string, boolean> = {};
    for (const p of PROVIDER_DIRECTORY) {
      providers[p.id] = Boolean(getEnvSecret(p.envKeyName));
    }
    const githubConfigured = Boolean(getEnvSecret('GITHUB_TOKEN'));
    res.json({ ok: true, configured, providers, githubConfigured });
  });

  // Universal chat endpoint (preserves Gemini Interactions API streaming + adds external gateways)
  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = req.body as ChatRequestBody | undefined;
    const rawModel = body?.modelId ?? 'gemini-helium';
    const messages = Array.isArray(body?.messages)
      ? body.messages.filter(
          (m) =>
            m &&
            (m.role === 'user' || m.role === 'assistant') &&
            (typeof m.content === 'string' || (Array.isArray(m.attachments) && m.attachments.length > 0))
        )
      : [];

    if (messages.length === 0) {
      res.status(400).json({ error: 'Message list cannot be empty.', code: 'EMPTY_MESSAGES' });
      return;
    }

    const systemInstruction =
      typeof body?.systemInstruction === 'string' && body.systemInstruction.trim()
        ? body.systemInstruction.trim().slice(0, 12000)
        : undefined;

    if (body?.customProvider && body.customProvider.providerId !== 'google') {
      await handleCustomProviderChat(
        res,
        { ...body.customProvider, modelId: body.customProvider.modelId || rawModel },
        messages,
        systemInstruction
      );
      return;
    }

    if (!isValidModelId(rawModel)) {
      res.status(400).json({ error: 'Selected model is not supported on the default Gemini route.', code: 'INVALID_MODEL' });
      return;
    }

    const ai = getClient();
    if (!ai) {
      res.status(503).json({
        error:
          'No Gemini API key is configured on the server yet. Add GEMINI_API_KEY in Settings > Secrets to send live prompts.',
        code: 'KEY_MISSING',
      });
      return;
    }

    const thinkingLevel = resolveThinkingLevel(rawModel, body?.thinkingLevel);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const inputSteps = buildInputSteps(messages);
      const stream = await ai.interactions.create({
        model: rawModel,
        input:
          inputSteps.length === 1 &&
          inputSteps[0].type === 'user_input' &&
          inputSteps[0].content.length === 1 &&
          inputSteps[0].content[0].type === 'text'
            ? inputSteps[0].content[0].text
            : inputSteps,
        ...(systemInstruction ? { system_instruction: systemInstruction } : {}),
        generation_config: {
          thinking_level: thinkingLevel,
        },
        stream: true,
        store: false,
      });

      let emittedText = false;
      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          emittedText = true;
          writeEvent({ type: 'delta', text: event.delta.text });
        }
      }

      writeEvent({ type: 'done', emittedText });
    } catch (error) {
      const formatted = formatReadableError(error);
      writeEvent({
        type: 'error',
        code: formatted.code,
        error: formatted.message,
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Dynamic model discovery across OpenAI/Anthropic-compatible providers
  app.post('/api/models/discover', async (req: Request, res: Response) => {
    const body = req.body as {
      providerId?: string;
      baseUrl?: string;
      envVarName?: string;
    };
    const provider =
      PROVIDER_DIRECTORY.find((p) => p.id === body?.providerId) ??
      PROVIDER_DIRECTORY.find((p) => p.id === 'custom')!;
    const baseUrl = (body?.baseUrl || provider.baseUrl || '').replace(/\/+$/, '');
    const envVarName = body?.envVarName || provider.envKeyName;

    const urlCheck = validateExternalUrl(baseUrl);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.reason });
      return;
    }

    const secret = getEnvSecret(envVarName);
    if (!secret && provider.id !== 'openrouter') {
      res.status(503).json({
        error: `Environment variable ${envVarName} is not configured on the server yet.`,
        code: 'KEY_MISSING',
      });
      return;
    }

    const target = `${baseUrl}/models`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (secret) {
        if (provider.protocol === 'anthropic-messages') {
          headers['x-api-key'] = secret;
          headers['anthropic-version'] = '2023-06-01';
        } else {
          headers.Authorization = `Bearer ${secret}`;
        }
      }
      const upstream = await fetch(target, { headers, signal: controller.signal });
      clearTimeout(timer);
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: `Discovery endpoint returned HTTP ${upstream.status}.`,
        });
        return;
      }
      const models = parseDiscoveredModelsPayload(data, provider);
      res.json({ ok: true, count: models.length, models: models.slice(0, 120) });
    } catch (err) {
      clearTimeout(timer);
      const formatted = formatReadableError(err);
      res.status(502).json({ error: formatted.message });
    }
  });

  // SSRF-safe Universal API Hub testing proxy
  app.post('/api/hub/proxy', async (req: Request, res: Response) => {
    const body = req.body as {
      url?: string;
      method?: string;
      headers?: Record<string, string>;
      body?: string;
      authType?: 'none' | 'bearer-env' | 'header-env' | 'query-env';
      envVarName?: string;
      authHeaderName?: string;
      timeoutMs?: number;
    };

    const method = (body?.method || 'GET').toUpperCase();
    if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      res.status(400).json({ error: 'Unsupported HTTP method.' });
      return;
    }

    const urlCheck = validateExternalUrl(body?.url || '');
    if (!urlCheck.ok || !urlCheck.url) {
      res.status(400).json({ error: urlCheck.reason || 'Blocked URL.' });
      return;
    }

    const outgoingUrl = new URL(urlCheck.url.toString());
    const safeHeaders = sanitizeHeaderMap(body?.headers);

    if (body?.authType && body.authType !== 'none' && body.envVarName) {
      const secret = getEnvSecret(body.envVarName);
      if (!secret) {
        res.status(503).json({
          error: `Referenced server secret ${body.envVarName} is not configured.`,
          code: 'KEY_MISSING',
        });
        return;
      }
      if (body.authType === 'bearer-env') {
        safeHeaders.Authorization = `Bearer ${secret}`;
      } else if (body.authType === 'header-env') {
        const headerName = (body.authHeaderName || 'X-API-Key').replace(/[\r\n:]/g, '').slice(0, 64);
        safeHeaders[headerName] = secret;
      } else if (body.authType === 'query-env') {
        outgoingUrl.searchParams.set('api_key', secret);
      }
    }

    const timeoutMs = Math.min(Math.max(Number(body?.timeoutMs) || 12_000, 1000), 20_000);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();

    try {
      const upstream = await fetch(outgoingUrl.toString(), {
        method,
        headers: safeHeaders,
        body: ['GET', 'HEAD'].includes(method) || !body?.body ? undefined : body.body,
        signal: controller.signal,
        redirect: 'manual', // prevents redirect-based SSRF bypass
      });
      clearTimeout(timer);
      const durationMs = Date.now() - startedAt;
      const rawText = await upstream.text();
      const truncated = rawText.slice(0, 200_000);

      const responseHeaders: Record<string, string> = {};
      upstream.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });

      res.json({
        ok: upstream.ok,
        status: upstream.status,
        statusText: upstream.statusText,
        durationMs,
        headers: redactHeaders(responseHeaders),
        body: truncated,
        truncated: rawText.length > 200_000,
      });
    } catch (err) {
      clearTimeout(timer);
      const durationMs = Date.now() - startedAt;
      const formatted = formatReadableError(err);
      res.status(502).json({
        ok: false,
        status: 502,
        durationMs,
        error: formatted.message,
      });
    }
  });

  app.post('/api/design/generate', async (req: Request, res: Response) => {
    const body = req.body as { prompt?: string } | undefined;
    const prompt = (body?.prompt || '').trim().slice(0, 4000);
    if (!prompt) {
      res.status(400).json({ error: 'Describe the design you want to create.', code: 'EMPTY_PROMPT' });
      return;
    }

    const ai = getClient();
    if (!ai) {
      res.status(503).json({
        error: 'AI design generation requires GEMINI_API_KEY on the server. Add it in Settings > Secrets and try again.',
        code: 'KEY_MISSING',
      });
      return;
    }

    const rateKey = req.ip || req.socket.remoteAddress || 'unknown';
    if (isDesignGenerationRateLimited(rateKey)) {
      res.status(429).json({
        error: 'Too many design generation requests. Wait a minute and try again.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    let outputText = '';
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Create an editable LUMORA design from this brief:\n\n${prompt}`,
        system_instruction: DESIGN_GENERATION_SYSTEM_INSTRUCTION,
        store: false,
      }, { timeout: 60_000 });
      outputText = interaction.output_text || '';
    } catch (error) {
      const formatted = formatReadableError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
      return;
    }

    try {
      const plan = parseDesignGenerationPlan(outputText);
      const document = createGeneratedDesignDocument(plan);
      res.json({ ok: true, modelId: 'gemini-helium', document });
    } catch {
      res.status(502).json({
        error: 'The AI response could not be converted into a valid editable design. Please try again.',
        code: 'INVALID_AI_RESPONSE',
      });
    }
  });

  // Image Generation & Editing Studio route (server-side @google/genai)
  app.post('/api/media/image', async (req: Request, res: Response) => {
    const body = req.body as {
      prompt?: string;
      modelId?: string;
      aspectRatio?: string;
      imageSize?: string;
      referenceImage?: { data: string; mimeType: string };
    };
    const prompt = (body?.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'Image prompt is required.' });
      return;
    }

    const ai = getClient();
    if (!ai) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const model =
      body?.modelId === 'gemini-nano-banana-3' || body?.modelId === 'gemini-3.1-flash-lite-image'
        ? body.modelId
        : 'gemini-3.1-flash-lite-image';

    const aspectRatio = ['1:1', '16:9', '9:16', '4:3', '3:2', '3:4'].includes(body?.aspectRatio || '')
      ? body.aspectRatio
      : '1:1';
    const imageSize =
      model === 'gemini-nano-banana-3' && ['1K', '2K', '4K'].includes(body?.imageSize || '')
        ? body.imageSize
        : undefined;

    try {
      const input = body?.referenceImage?.data
        ? [
            {
              type: 'image' as const,
              data: body.referenceImage.data,
              mime_type: body.referenceImage.mimeType || 'image/png',
            },
            { type: 'text' as const, text: prompt },
          ]
        : prompt;

      const interaction = await ai.interactions.create({
        model,
        input,
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio,
          ...(imageSize ? { image_size: imageSize } : {}),
        },
        store: false,
      });

      const img = interaction.output_image;
      if (!img?.data) {
        res.status(502).json({
          error: `No image output returned (status: ${interaction.status ?? 'unknown'}).`,
        });
        return;
      }

      res.json({
        ok: true,
        modelId: model,
        mimeType: img.mime_type || 'image/png',
        data: img.data,
      });
    } catch (error) {
      const formatted = formatReadableError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Video Generation Studio route (gemini-omni-1.2-flash on v1beta)
  app.post('/api/media/video', async (req: Request, res: Response) => {
    const body = req.body as {
      prompt?: string;
      aspectRatio?: string;
      duration?: string;
      resolution?: string;
      referenceImage?: { data: string; mimeType: string };
    };
    const prompt = (body?.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'Video prompt is required.' });
      return;
    }

    const mediaBetaAi = getMediaBetaClient();
    if (!mediaBetaAi) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const aspectRatio = body?.aspectRatio === '9:16' ? '9:16' : '16:9';
    const duration = ['5s', '10s', '15s'].includes(body?.duration || '') ? body.duration : '5s';
    const resolution = ['360p', '720p', '1080p'].includes(body?.resolution || '')
      ? body.resolution
      : '720p';

    try {
      const input = body?.referenceImage?.data
        ? [
            {
              type: 'image' as const,
              data: body.referenceImage.data,
              mime_type: body.referenceImage.mimeType || 'image/png',
            },
            { type: 'text' as const, text: prompt },
          ]
        : prompt;

      const interaction = await mediaBetaAi.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: aspectRatio,
            duration,
            resolution,
          },
        },
        { timeout: 300_000 }
      );

      const videoPart = interaction.output_video;
      if (videoPart?.data) {
        res.json({
          ok: true,
          mimeType: videoPart.mime_type || 'video/mp4',
          data: videoPart.data,
        });
        return;
      }
      if (videoPart?.uri) {
        const parsedUri = new URL(videoPart.uri);
        if (
          parsedUri.protocol !== 'https:' ||
          parsedUri.hostname !== 'generativelanguage.googleapis.com'
        ) {
          res.status(502).json({ error: 'Unexpected upstream video host.' });
          return;
        }
        const upstream = await fetch(parsedUri, {
          headers: { 'x-goog-api-key': getEnvSecret('GEMINI_API_KEY') ?? '' },
        });
        if (!upstream.ok) {
          res.status(502).json({ error: `Video download failed (HTTP ${upstream.status}).` });
          return;
        }
        const buf = Buffer.from(await upstream.arrayBuffer());
        res.json({
          ok: true,
          mimeType: 'video/mp4',
          data: buf.toString('base64'),
        });
        return;
      }
      res.status(502).json({
        error: `No video output returned (status: ${interaction.status ?? 'unknown'}).`,
      });
    } catch (error) {
      const formatted = formatReadableError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Audio Studio: Text-to-Speech (gemini-3.8-flash-lite-tts / gemini-3.8-flash-tts on v1beta)
  app.post('/api/audio/tts', async (req: Request, res: Response) => {
    const body = req.body as {
      text?: string;
      modelId?: string;
      voice?: string;
      style?: string;
      language?: string;
    };
    const text = (body?.text || '').trim();
    if (!text) {
      res.status(400).json({ error: 'Text to synthesize is required.' });
      return;
    }

    const audioAi = getAudioClient();
    if (!audioAi) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const model =
      body?.modelId === 'gemini-3.8-flash-tts' ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';
    const voice = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'].includes(body?.voice || '')
      ? body.voice
      : 'Kore';

    try {
      const interaction = await audioAi.interactions.create({
        model,
        input: [
          {
            type: 'text',
            text: text.slice(0, 6000),
            annotations: [
              {
                type: 'speech_metadata',
                style: (body?.style || 'Clear, natural speaking voice').slice(0, 160),
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: body?.language || 'en-US',
              voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'No audio returned by the speech model.' });
        return;
      }

      res.json({
        ok: true,
        modelId: model,
        mimeType: audio.mime_type || 'audio/wav',
        data: audio.data,
      });
    } catch (error) {
      const formatted = formatReadableError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Audio Studio: Speech-to-Text Transcription (gemini-3.5-transcribe on v1beta)
  app.post('/api/audio/transcribe', async (req: Request, res: Response) => {
    const body = req.body as {
      data?: string;
      mimeType?: string;
      instruction?: string;
    };
    if (!body?.data) {
      res.status(400).json({ error: 'Audio data is required.' });
      return;
    }

    const audioAi = getAudioClient();
    if (!audioAi) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: body.data,
            mime_type: body.mimeType || 'audio/wav',
          },
          {
            type: 'text',
            text: body.instruction?.trim() || 'Transcribe this audio accurately with clean punctuation.',
          },
        ],
        store: false,
      });

      res.json({
        ok: true,
        text: interaction.output_text || '',
      });
    } catch (error) {
      const formatted = formatReadableError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // GitHub REST integration (uses GITHUB_TOKEN when configured, plus public repo browsing)
  app.get('/api/github/status', async (_req: Request, res: Response) => {
    const hasToken = Boolean(getEnvSecret('GITHUB_TOKEN'));
    if (!hasToken) {
      res.json({ ok: true, connected: false, user: null });
      return;
    }
    try {
      const upstream = await fetch('https://api.github.com/user', { headers: githubHeaders() });
      if (!upstream.ok) {
        res.json({ ok: true, connected: false, user: null, error: `GitHub token returned HTTP ${upstream.status}` });
        return;
      }
      const user = await upstream.json();
      res.json({
        ok: true,
        connected: true,
        user: {
          login: user.login,
          name: user.name,
          avatar_url: user.avatar_url,
          public_repos: user.public_repos,
          followers: user.followers,
        },
      });
    } catch (err) {
      const formatted = formatReadableError(err);
      res.status(502).json({ ok: false, error: formatted.message });
    }
  });

  app.get('/api/github/repos', async (req: Request, res: Response) => {
    const username = typeof req.query.username === 'string' ? req.query.username.trim() : '';
    const hasToken = Boolean(getEnvSecret('GITHUB_TOKEN'));
    let target = '';
    if (username && safeGitHubSegment(username)) {
      target = `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=20`;
    } else if (hasToken) {
      target = 'https://api.github.com/user/repos?sort=updated&per_page=30';
    } else {
      res.status(400).json({ error: 'Enter a public GitHub username or configure GITHUB_TOKEN on the server.' });
      return;
    }

    try {
      const upstream = await fetch(target, { headers: githubHeaders() });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: (data as { message?: string }).message || 'GitHub request failed.' });
        return;
      }
      res.json({ ok: true, repos: data });
    } catch (err) {
      res.status(502).json({ error: formatReadableError(err).message });
    }
  });

  app.get('/api/github/contents', async (req: Request, res: Response) => {
    const owner = String(req.query.owner || '').trim();
    const repo = String(req.query.repo || '').trim();
    const filePath = String(req.query.path || '').replace(/^\/+/, '');
    const ref = String(req.query.ref || '').trim();

    if (!safeGitHubSegment(owner) || !safeGitHubSegment(repo)) {
      res.status(400).json({ error: 'Invalid repository owner or name.' });
      return;
    }
    if (filePath.split('/').some((seg) => seg === '..')) {
      res.status(400).json({ error: 'Invalid file path.' });
      return;
    }

    const encodedPath = filePath
      .split('/')
      .filter(Boolean)
      .map(encodeURIComponent)
      .join('/');
    const url = new URL(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`
    );
    if (ref && /^[A-Za-z0-9._\-/]+$/.test(ref)) url.searchParams.set('ref', ref);

    try {
      const upstream = await fetch(url.toString(), { headers: githubHeaders() });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: (data as { message?: string }).message || 'GitHub contents error.' });
        return;
      }
      res.json({ ok: true, data });
    } catch (err) {
      res.status(502).json({ error: formatReadableError(err).message });
    }
  });

  app.get('/api/github/commits', async (req: Request, res: Response) => {
    const owner = String(req.query.owner || '').trim();
    const repo = String(req.query.repo || '').trim();
    if (!safeGitHubSegment(owner) || !safeGitHubSegment(repo)) {
      res.status(400).json({ error: 'Invalid repository owner or name.' });
      return;
    }
    try {
      const upstream = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=15`,
        { headers: githubHeaders() }
      );
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: (data as { message?: string }).message || 'GitHub commits error.' });
        return;
      }
      res.json({ ok: true, commits: data });
    } catch (err) {
      res.status(502).json({ error: formatReadableError(err).message });
    }
  });

  app.get('/api/github/issues', async (req: Request, res: Response) => {
    const owner = String(req.query.owner || '').trim();
    const repo = String(req.query.repo || '').trim();
    if (!safeGitHubSegment(owner) || !safeGitHubSegment(repo)) {
      res.status(400).json({ error: 'Invalid repository owner or name.' });
      return;
    }
    try {
      const upstream = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues?per_page=15&state=open`,
        { headers: githubHeaders() }
      );
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: (data as { message?: string }).message || 'GitHub issues error.' });
        return;
      }
      res.json({ ok: true, issues: data });
    } catch (err) {
      res.status(502).json({ error: formatReadableError(err).message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`LUMORA server listening on http://${HOST}:${PORT}`);
  });
  createCollaborationServer(server, accountStore);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
