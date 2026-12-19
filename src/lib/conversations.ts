import { DEFAULT_MODEL_ID, ModelId, ThinkingLevel } from './models';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'text';
  data: string; // base64 for image, plain text for text files
  size: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  modelId?: ModelId;
  thinkingLevel?: ThinkingLevel;
  attachments?: Attachment[];
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  modelId: ModelId;
  thinkingLevel: ThinkingLevel;
  systemInstruction: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface SavedPrompt {
  id: string;
  title: string;
  category: 'writing' | 'engineering' | 'analysis' | 'localization';
  description: string;
  systemInstruction: string;
  starterMessage: string;
  recommendedModel: ModelId;
  updatedAt: number;
}

export type DateGroupKey = 'today' | 'yesterday' | 'week' | 'earlier';

export interface GroupedConversations {
  key: DateGroupKey;
  items: Conversation[];
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function deriveConversationTitle(firstPrompt: string, fallback = 'Untitled chat'): string {
  const cleaned = firstPrompt
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= 54) return cleaned;
  const sliced = cleaned.slice(0, 54);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 24 ? sliced.slice(0, lastSpace) : sliced).trim() + '…';
}

export function createEmptyConversation(params?: {
  modelId?: ModelId;
  thinkingLevel?: ThinkingLevel;
  systemInstruction?: string;
  title?: string;
}): Conversation {
  const now = Date.now();
  return {
    id: createId('conv'),
    title: params?.title ?? '',
    modelId: params?.modelId ?? DEFAULT_MODEL_ID,
    thinkingLevel: params?.thinkingLevel ?? 'medium',
    systemInstruction: params?.systemInstruction ?? '',
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function filterConversations(
  conversations: Conversation[],
  query: string
): Conversation[] {
  const q = query.trim().toLowerCase();
  const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
  if (!q) return sorted;
  return sorted.filter(
    (c) =>
      c.title.toLowerCase().includes(q) ||
      c.messages.some((m) => m.content.toLowerCase().includes(q))
  );
}

export function groupConversationsByDate(
  conversations: Conversation[],
  nowMs = Date.now()
): GroupedConversations[] {
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfWeek = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const buckets: Record<DateGroupKey, Conversation[]> = {
    today: [],
    yesterday: [],
    week: [],
    earlier: [],
  };

  const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
  for (const conv of sorted) {
    if (conv.updatedAt >= startOfToday) {
      buckets.today.push(conv);
    } else if (conv.updatedAt >= startOfYesterday) {
      buckets.yesterday.push(conv);
    } else if (conv.updatedAt >= startOfWeek) {
      buckets.week.push(conv);
    } else {
      buckets.earlier.push(conv);
    }
  }

  const order: DateGroupKey[] = ['today', 'yesterday', 'week', 'earlier'];
  return order
    .filter((key) => buckets[key].length > 0)
    .map((key) => ({ key, items: buckets[key] }));
}

export function buildExportPayload(
  conversations: Conversation[],
  prompts: SavedPrompt[]
): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      application: 'LUMORA',
      conversations: conversations.map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({
          ...m,
          // Omit raw base64 payloads from lightweight JSON archive if oversized
          attachments: m.attachments?.map((a) => ({
            id: a.id,
            name: a.name,
            mimeType: a.mimeType,
            kind: a.kind,
            size: a.size,
          })),
        })),
      })),
      prompts,
    },
    null,
    2
  );
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
