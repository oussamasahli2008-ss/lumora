// Universal multi-provider AI ecosystem catalog, dynamic registration, and routing helpers.
// Keeps existing Gemini models intact while enabling any external provider or custom endpoint.

export type ProviderId =
  | 'google'
  | 'openai'
  | 'anthropic'
  | 'openrouter'
  | 'groq'
  | 'deepseek'
  | 'qwen'
  | 'mistral'
  | 'xai'
  | 'together'
  | 'fireworks'
  | 'cohere'
  | 'perplexity'
  | 'nvidia'
  | 'meta'
  | 'replicate'
  | 'huggingface'
  | 'elevenlabs'
  | 'deepgram'
  | 'custom';

export type ProviderProtocol =
  | 'gemini-interactions'
  | 'openai-compatible'
  | 'anthropic-messages'
  | 'rest-custom';

export type ModelCapability =
  | 'chat'
  | 'reasoning'
  | 'coding'
  | 'vision'
  | 'image'
  | 'video'
  | 'audio-tts'
  | 'audio-stt'
  | 'tool-calling'
  | 'structured-output'
  | 'long-context';

export interface ProviderDefinition {
  id: ProviderId;
  name: string;
  protocol: ProviderProtocol;
  baseUrl: string;
  envKeyName: string; // server-side environment variable name (never a raw key)
  category: 'direct' | 'gateway' | 'media' | 'custom';
  supportsDiscovery: boolean;
  docsHint: string;
}

export interface UniversalModelRecord {
  id: string;
  name: string;
  providerId: ProviderId;
  providerName: string;
  protocol: ProviderProtocol;
  contextWindow: string;
  capabilities: ModelCapability[];
  inputCostPer1M?: number; // USD, estimated reference only
  outputCostPer1M?: number; // USD, estimated reference only
  status: 'connected' | 'needs-env' | 'custom' | 'unverified';
  isCustom?: boolean;
  isPinned?: boolean;
  endpointOverride?: string;
  notes?: string;
  lastCheckedAt?: number;
}

export const PROVIDER_DIRECTORY: ProviderDefinition[] = [
  {
    id: 'google',
    name: 'Google Gemini',
    protocol: 'gemini-interactions',
    baseUrl: 'https://generativelanguage.googleapis.com',
    envKeyName: 'GEMINI_API_KEY',
    category: 'direct',
    supportsDiscovery: false,
    docsHint: 'Configured via server environment GEMINI_API_KEY.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    protocol: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    envKeyName: 'OPENROUTER_API_KEY',
    category: 'gateway',
    supportsDiscovery: true,
    docsHint: 'Routes to GPT, Claude, DeepSeek, Qwen, Llama, Mistral, Kimi, GLM, and more.',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1',
    envKeyName: 'OPENAI_API_KEY',
    category: 'direct',
    supportsDiscovery: true,
    docsHint: 'GPT reasoning/chat, Whisper audio, and image models.',
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    protocol: 'anthropic-messages',
    baseUrl: 'https://api.anthropic.com/v1',
    envKeyName: 'ANTHROPIC_API_KEY',
    category: 'direct',
    supportsDiscovery: true,
    docsHint: 'Claude family via Anthropic Messages API.',
  },
  {
    id: 'groq',
    name: 'Groq',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.groq.com/openai/v1',
    envKeyName: 'GROQ_API_KEY',
    category: 'gateway',
    supportsDiscovery: true,
    docsHint: 'Ultra-low-latency inference for Llama, Qwen, and DeepSeek models.',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com/v1',
    envKeyName: 'DEEPSEEK_API_KEY',
    category: 'direct',
    supportsDiscovery: true,
    docsHint: 'DeepSeek reasoning and coding models.',
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.mistral.ai/v1',
    envKeyName: 'MISTRAL_API_KEY',
    category: 'direct',
    supportsDiscovery: true,
    docsHint: 'Mistral general, coding, and multilingual models.',
  },
  {
    id: 'xai',
    name: 'xAI Grok',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.x.ai/v1',
    envKeyName: 'XAI_API_KEY',
    category: 'direct',
    supportsDiscovery: true,
    docsHint: 'Grok models via OpenAI-compatible API.',
  },
  {
    id: 'together',
    name: 'Together AI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.together.xyz/v1',
    envKeyName: 'TOGETHER_API_KEY',
    category: 'gateway',
    supportsDiscovery: true,
    docsHint: 'Open-weights LLMs, FLUX images, and embeddings.',
  },
  {
    id: 'fireworks',
    name: 'Fireworks AI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    envKeyName: 'FIREWORKS_API_KEY',
    category: 'gateway',
    supportsDiscovery: true,
    docsHint: 'Fast serverless open models and fine-tuned deployments.',
  },
  {
    id: 'qwen',
    name: 'Alibaba Qwen',
    protocol: 'openai-compatible',
    baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    envKeyName: 'DASHSCOPE_API_KEY',
    category: 'direct',
    supportsDiscovery: true,
    docsHint: 'Qwen multilingual, coding, and vision models.',
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.perplexity.ai',
    envKeyName: 'PERPLEXITY_API_KEY',
    category: 'direct',
    supportsDiscovery: false,
    docsHint: 'Search-grounded research models.',
  },
  {
    id: 'cohere',
    name: 'Cohere',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.cohere.com/compatibility/v1',
    envKeyName: 'COHERE_API_KEY',
    category: 'direct',
    supportsDiscovery: true,
    docsHint: 'Command models via compatibility layer.',
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    protocol: 'openai-compatible',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    envKeyName: 'NVIDIA_API_KEY',
    category: 'gateway',
    supportsDiscovery: true,
    docsHint: 'Hosted NIM endpoints for Llama, Phi, Nemotron, and more.',
  },
  {
    id: 'huggingface',
    name: 'Hugging Face Inference',
    protocol: 'openai-compatible',
    baseUrl: 'https://router.huggingface.co/v1',
    envKeyName: 'HF_TOKEN',
    category: 'gateway',
    supportsDiscovery: true,
    docsHint: 'Inference router for open models.',
  },
  {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    protocol: 'rest-custom',
    baseUrl: 'https://api.elevenlabs.io/v1',
    envKeyName: 'ELEVENLABS_API_KEY',
    category: 'media',
    supportsDiscovery: true,
    docsHint: 'Voice synthesis and multilingual speech APIs.',
  },
  {
    id: 'deepgram',
    name: 'Deepgram',
    protocol: 'rest-custom',
    baseUrl: 'https://api.deepgram.com/v1',
    envKeyName: 'DEEPGRAM_API_KEY',
    category: 'media',
    supportsDiscovery: false,
    docsHint: 'Speech-to-text transcription and audio intelligence.',
  },
  {
    id: 'custom',
    name: 'Custom OpenAI/Anthropic Gateway',
    protocol: 'openai-compatible',
    baseUrl: '',
    envKeyName: 'CUSTOM_AI_API_KEY',
    category: 'custom',
    supportsDiscovery: true,
    docsHint: 'Connect LiteLLM, FreeLLM, DeepInfra, vLLM, or any compatible endpoint.',
  },
];

// Reference Gemini catalog including multimodal endpoints supported on server routes.
export const INITIAL_UNIVERSAL_MODELS: UniversalModelRecord[] = [
  {
    id: 'gemini-helium',
    name: 'Gemini Helium',
    providerId: 'google',
    providerName: 'Google Gemini',
    protocol: 'gemini-interactions',
    contextWindow: '1,000,000',
    capabilities: ['chat', 'coding', 'vision', 'tool-calling', 'structured-output', 'long-context'],
    inputCostPer1M: 0.3,
    outputCostPer1M: 1.5,
    status: 'connected',
    notes: 'Default balanced model for daily writing, code review, and bilingual workflows.',
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    providerId: 'google',
    providerName: 'Google Gemini',
    protocol: 'gemini-interactions',
    contextWindow: '1,000,000',
    capabilities: ['chat', 'reasoning', 'coding', 'vision', 'structured-output', 'long-context'],
    inputCostPer1M: 0.8,
    outputCostPer1M: 3.5,
    status: 'connected',
    notes: 'Deliberate reasoning model for architecture trade-offs and multi-step planning.',
  },
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash Lite',
    providerId: 'google',
    providerName: 'Google Gemini',
    protocol: 'gemini-interactions',
    contextWindow: '1,000,000',
    capabilities: ['chat', 'vision', 'structured-output', 'long-context'],
    inputCostPer1M: 0.1,
    outputCostPer1M: 0.4,
    status: 'connected',
    notes: 'Fastest low-latency option for quick edits, triage, and summaries.',
  },
  {
    id: 'gemini-3.1-flash-lite-image',
    name: 'Gemini Flash Lite Image',
    providerId: 'google',
    providerName: 'Google Gemini',
    protocol: 'gemini-interactions',
    contextWindow: 'N/A',
    capabilities: ['image', 'vision'],
    status: 'unverified',
    notes: 'Image generation and editing model (requires enabled image billing tier).',
  },
  {
    id: 'gemini-nano-banana-3',
    name: 'Gemini Nano Banana 3',
    providerId: 'google',
    providerName: 'Google Gemini',
    protocol: 'gemini-interactions',
    contextWindow: 'N/A',
    capabilities: ['image', 'vision'],
    status: 'unverified',
    notes: 'High-resolution 1K/2K/4K image synthesis and editing model.',
  },
  {
    id: 'gemini-omni-1.2-flash',
    name: 'Gemini Omni 1.2 Flash',
    providerId: 'google',
    providerName: 'Google Gemini',
    protocol: 'gemini-interactions',
    contextWindow: 'N/A',
    capabilities: ['video', 'vision'],
    status: 'unverified',
    notes: 'Video generation, image-to-video animation, and editing (v1beta, paid key).',
  },
  {
    id: 'gemini-3.8-flash-lite-tts',
    name: 'Gemini 3.8 Flash Lite TTS',
    providerId: 'google',
    providerName: 'Google Gemini',
    protocol: 'gemini-interactions',
    contextWindow: 'N/A',
    capabilities: ['audio-tts'],
    status: 'connected',
    notes: 'Low-latency single-speaker text-to-speech returning 24 kHz WAV audio.',
  },
  {
    id: 'gemini-3.8-flash-tts',
    name: 'Gemini 3.8 Flash TTS',
    providerId: 'google',
    providerName: 'Google Gemini',
    protocol: 'gemini-interactions',
    contextWindow: 'N/A',
    capabilities: ['audio-tts'],
    status: 'connected',
    notes: 'Multi-speaker voice design, dialogue cues, and expressive narration.',
  },
  {
    id: 'gemini-3.5-transcribe',
    name: 'Gemini 3.5 Transcribe',
    providerId: 'google',
    providerName: 'Google Gemini',
    protocol: 'gemini-interactions',
    contextWindow: 'N/A',
    capabilities: ['audio-stt'],
    status: 'connected',
    notes: 'Multilingual speech-to-text transcription for uploaded or recorded audio.',
  },
];

export function estimateTextTokens(text: string): number {
  if (!text) return 0;
  // Lightweight heuristic: ~4 chars per token for Latin, ~2.5 chars for Arabic/CJK
  const arabicOrWide = (text.match(/[\u0600-\u06FF\u4E00-\u9FFF]/g) || []).length;
  const remaining = Math.max(0, text.length - arabicOrWide);
  return Math.max(1, Math.ceil(remaining / 4 + arabicOrWide / 2.2));
}

export function estimateCostUsd(
  model: Pick<UniversalModelRecord, 'inputCostPer1M' | 'outputCostPer1M'> | undefined,
  inputTokens: number,
  outputTokens: number
): number | null {
  if (!model || model.inputCostPer1M === undefined || model.outputCostPer1M === undefined) {
    return null;
  }
  const cost =
    (inputTokens / 1_000_000) * model.inputCostPer1M +
    (outputTokens / 1_000_000) * model.outputCostPer1M;
  return Math.round(cost * 1_000_000) / 1_000_000;
}

export function filterUniversalModels(
  models: UniversalModelRecord[],
  opts: {
    providerId?: ProviderId | 'all';
    capability?: ModelCapability | 'all';
    query?: string;
    pinnedOnly?: boolean;
  }
): UniversalModelRecord[] {
  const q = (opts.query ?? '').trim().toLowerCase();
  return models.filter((m) => {
    if (opts.pinnedOnly && !m.isPinned) return false;
    if (opts.providerId && opts.providerId !== 'all' && m.providerId !== opts.providerId) {
      return false;
    }
    if (opts.capability && opts.capability !== 'all' && !m.capabilities.includes(opts.capability)) {
      return false;
    }
    if (!q) return true;
    return (
      m.id.toLowerCase().includes(q) ||
      m.name.toLowerCase().includes(q) ||
      m.providerName.toLowerCase().includes(q) ||
      (m.notes ?? '').toLowerCase().includes(q) ||
      m.capabilities.some((c) => c.includes(q))
    );
  });
}

export function parseDiscoveredModelsPayload(
  payload: unknown,
  provider: ProviderDefinition
): UniversalModelRecord[] {
  if (!payload || typeof payload !== 'object') return [];
  const data = (payload as { data?: unknown; models?: unknown }).data ??
    (payload as { models?: unknown }).models;
  if (!Array.isArray(data)) return [];

  const results: UniversalModelRecord[] = [];
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawId =
      typeof rec.id === 'string'
        ? rec.id
        : typeof rec.name === 'string'
          ? rec.name
          : '';
    if (!rawId) continue;
    const displayName =
      typeof rec.display_name === 'string'
        ? rec.display_name
        : typeof rec.name === 'string'
          ? rec.name
          : rawId;
    const ctxLen =
      typeof rec.context_length === 'number'
        ? rec.context_length.toLocaleString('en-US')
        : typeof rec.max_context_length === 'number'
          ? rec.max_context_length.toLocaleString('en-US')
          : 'Unknown';

    results.push({
      id: rawId,
      name: displayName,
      providerId: provider.id,
      providerName: provider.name,
      protocol: provider.protocol,
      contextWindow: ctxLen,
      capabilities: ['chat'],
      status: 'connected',
      lastCheckedAt: Date.now(),
    });
  }
  return results;
}
