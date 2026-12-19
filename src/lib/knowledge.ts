// Persistent AI Memory, Recursive File/Folder Ingestion, Chunked Search & Knowledge Graph logic.

export type MemoryScope = 'personal' | 'project';

export interface MemoryItem {
  id: string;
  scope: MemoryScope;
  project: string;
  category: 'preference' | 'architecture' | 'decision' | 'fact' | 'workflow';
  title: string;
  content: string;
  source?: string;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface KnowledgeChunk {
  id: string;
  fileId: string;
  path: string;
  index: number;
  text: string;
  tokens: string[];
}

export interface KnowledgeFile {
  id: string;
  name: string;
  path: string; // preserves folder hierarchy e.g. "src/lib/auth.ts"
  folder: string;
  mimeType: string;
  size: number;
  project: string;
  kind: 'code' | 'document' | 'data' | 'image' | 'audio' | 'video' | 'archive' | 'other';
  contentPreview: string;
  chunkCount: number;
  status: 'indexed' | 'metadata-only' | 'error';
  error?: string;
  importedAt: number;
}

export interface GraphNode {
  id: string;
  label: string;
  type: 'project' | 'folder' | 'file' | 'memory' | 'concept';
  meta?: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  label: string;
}

export function classifyFileKind(name: string, mimeType: string): KnowledgeFile['kind'] {
  const lower = name.toLowerCase();
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp)$/.test(lower)) return 'image';
  if (mimeType.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|flac|webm)$/.test(lower)) return 'audio';
  if (mimeType.startsWith('video/') || /\.(mp4|mov|avi|mkv)$/.test(lower)) return 'video';
  if (/\.(zip|tar|gz|rar|7z)$/.test(lower)) return 'archive';
  if (/\.(ts|tsx|js|jsx|py|go|rs|java|c|cpp|h|cs|php|rb|sql|sh|css|html|xml|yaml|yml)$/.test(lower)) {
    return 'code';
  }
  if (/\.(json|csv|tsv|xls|xlsx)$/.test(lower)) return 'data';
  if (/\.(md|txt|pdf|doc|docx|ppt|pptx|rtf)$/.test(lower)) return 'document';
  return 'other';
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'are', 'was', 'were', 'not', 'but',
  'you', 'your', 'can', 'will', 'into', 'about', 'then', 'than', 'when', 'where', 'what', 'which',
  'في', 'من', 'على', 'إلى', 'عن', 'مع', 'هذا', 'هذه', 'التي', 'الذي', 'أن', 'أو', 'لا',
]);

export function tokenizeText(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9\u0600-\u06ff_]+/i)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function chunkTextContent(
  fileId: string,
  filePath: string,
  text: string,
  chunkSize = 1200,
  overlap = 180
): KnowledgeChunk[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  const chunks: KnowledgeChunk[] = [];
  let start = 0;
  let index = 0;
  const maxChunks = 60; // bounds memory per large file

  while (start < cleaned.length && index < maxChunks) {
    const end = Math.min(cleaned.length, start + chunkSize);
    const slice = cleaned.slice(start, end).trim();
    if (slice) {
      chunks.push({
        id: `${fileId}_c${index}`,
        fileId,
        path: filePath,
        index,
        text: slice,
        tokens: tokenizeText(slice),
      });
      index += 1;
    }
    if (end >= cleaned.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

export interface SearchHit {
  chunk: KnowledgeChunk;
  score: number;
}

export function searchKnowledgeChunks(
  chunks: KnowledgeChunk[],
  query: string,
  options?: { folderPrefix?: string; limit?: number }
): SearchHit[] {
  const qTokens = tokenizeText(query);
  if (qTokens.length === 0) return [];

  const qSet = new Set(qTokens);
  const folderPrefix = options?.folderPrefix?.trim() || '';
  const limit = options?.limit ?? 8;

  const hits: SearchHit[] = [];
  for (const chunk of chunks) {
    if (folderPrefix && !chunk.path.startsWith(folderPrefix)) continue;
    let overlapCount = 0;
    const lowerText = chunk.text.toLowerCase();
    for (const qt of qSet) {
      if (chunk.tokens.includes(qt)) {
        overlapCount += 2;
      } else if (lowerText.includes(qt)) {
        overlapCount += 1;
      }
    }
    if (overlapCount > 0) {
      // Bonus for matching file path
      const pathLower = chunk.path.toLowerCase();
      let pathBonus = 0;
      for (const qt of qSet) {
        if (pathLower.includes(qt)) pathBonus += 1.5;
      }
      hits.push({
        chunk,
        score: Math.round((overlapCount + pathBonus) * 100) / 100,
      });
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function buildKnowledgeGraph(
  files: KnowledgeFile[],
  memories: MemoryItem[]
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodeIds = new Set<string>();

  const addNode = (node: GraphNode) => {
    if (!nodeIds.has(node.id)) {
      nodeIds.add(node.id);
      nodes.push(node);
    }
  };

  for (const file of files.slice(0, 40)) {
    const projectId = `proj:${file.project || 'Default'}`;
    addNode({ id: projectId, label: file.project || 'Default', type: 'project' });

    const folderLabel = file.folder || '/';
    const folderId = `dir:${file.project}:${folderLabel}`;
    addNode({ id: folderId, label: folderLabel, type: 'folder' });
    edges.push({ source: projectId, target: folderId, label: 'contains' });

    const fileId = `file:${file.id}`;
    addNode({ id: fileId, label: file.name, type: 'file', meta: file.kind });
    edges.push({ source: folderId, target: fileId, label: 'stores' });
  }

  for (const mem of memories.filter((m) => m.enabled).slice(0, 25)) {
    const projectId = `proj:${mem.project || 'Personal'}`;
    addNode({ id: projectId, label: mem.project || 'Personal', type: 'project' });
    const memId = `mem:${mem.id}`;
    addNode({ id: memId, label: mem.title, type: 'memory', meta: mem.scope });
    edges.push({ source: projectId, target: memId, label: mem.category });
  }

  return { nodes, edges };
}

export function buildSeedMemories(): MemoryItem[] {
  const now = Date.now();
  return [
    {
      id: 'mem_bilingual_tone',
      scope: 'personal',
      project: 'Workspace',
      category: 'preference',
      title: 'Bilingual EN/AR response style',
      content: 'Use direct, concise engineering English and natural commercial Arabic without literal translations.',
      source: 'User preference',
      enabled: true,
      createdAt: now - 86_400_000 * 3,
      updatedAt: now - 86_400_000 * 2,
    },
    {
      id: 'mem_architecture_preserve',
      scope: 'project',
      project: 'LUMORA',
      category: 'architecture',
      title: 'Preserve existing studio identity and server proxy',
      content: 'Keep all Gemini and external API calls server-side via Express routes, preserving light/dark semantic tokens and RTL support.',
      source: 'Project instructions',
      enabled: true,
      createdAt: now - 86_400_000,
      updatedAt: now - 86_400_000,
    },
  ];
}
