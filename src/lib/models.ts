export type ModelId = 'gemini-helium' | 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export type ModelFocus = 'general' | 'reasoning' | 'fast';

export interface ModelSpec {
  id: ModelId;
  name: string;
  nameAr: string;
  provider: string;
  focus: ModelFocus;
  summaryEn: string;
  summaryAr: string;
  bestForEn: string[];
  bestForAr: string[];
  contextWindow: string;
  latencyLabelEn: string;
  latencyLabelAr: string;
  supportedThinkingLevels: ThinkingLevel[];
  defaultThinkingLevel: ThinkingLevel;
  supportsImages: boolean;
  supportsSystemInstruction: boolean;
  isDefault?: boolean;
}

export const MODELS: ModelSpec[] = [
  {
    id: 'gemini-helium',
    name: 'Gemini Helium',
    nameAr: 'Gemini Helium',
    provider: 'Google',
    focus: 'general',
    summaryEn:
      'Balanced default model for writing, technical review, synthesis, and everyday problem solving.',
    summaryAr:
      'النموذج الافتراضي المتوازن للكتابة والمراجعة التقنية وتلخيص المعلومات والعمل اليومي.',
    bestForEn: ['Editorial drafting', 'Code review', 'Long-form Q&A', 'Bilingual translation'],
    bestForAr: ['صياغة المحتوى', 'مراجعة الشيفرات البرمجية', 'الأسئلة التحليلية', 'الترجمة ثنائية اللغة'],
    contextWindow: '1,000,000',
    latencyLabelEn: 'Balanced',
    latencyLabelAr: 'متوازن',
    supportedThinkingLevels: ['minimal', 'low', 'medium', 'high'],
    defaultThinkingLevel: 'medium',
    supportsImages: true,
    supportsSystemInstruction: true,
    isDefault: true,
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    nameAr: 'Gemini 4 Hydrogen',
    provider: 'Google',
    focus: 'reasoning',
    summaryEn:
      'Structured reasoning model suited for planning, architecture trade-offs, and multi-step analysis.',
    summaryAr:
      'نموذج مخصّص للتفكير المنظّم والتخطيط ودراسة الخيارات المعمارية والتحليل متعدد الخطوات.',
    bestForEn: ['System design', 'Root-cause analysis', 'Specification writing', 'Structured data'],
    bestForAr: ['تصميم الأنظمة', 'تحليل جذور المشكلات', 'كتابة المواصفات', 'تحليل البيانات المنظّمة'],
    contextWindow: '1,000,000',
    latencyLabelEn: 'Deliberate',
    latencyLabelAr: 'متأنٍ',
    supportedThinkingLevels: ['low', 'medium', 'high'],
    defaultThinkingLevel: 'high',
    supportsImages: true,
    supportsSystemInstruction: true,
  },
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash Lite',
    nameAr: 'Gemini 3.5 Flash Lite',
    provider: 'Google',
    focus: 'fast',
    summaryEn:
      'Lightweight model designed for quick edits, classifications, and short conversational answers.',
    summaryAr:
      'نموذج خفيف وسريع للتعديلات الفورية وتصنيف النصوص والإجابات القصيرة المباشرة.',
    bestForEn: ['Quick copy edits', 'Summarizing notes', 'Format conversion', 'Fast replies'],
    bestForAr: ['تحرير سريع للنصوص', 'تلخيص الملاحظات', 'تحويل التنسيقات', 'ردود فورية'],
    contextWindow: '1,000,000',
    latencyLabelEn: 'Fastest',
    latencyLabelAr: 'الأسرع',
    supportedThinkingLevels: ['minimal', 'low', 'medium'],
    defaultThinkingLevel: 'minimal',
    supportsImages: true,
    supportsSystemInstruction: true,
  },
];

export const DEFAULT_MODEL_ID: ModelId = 'gemini-helium';

export function getModelById(id: string | undefined): ModelSpec {
  return MODELS.find((m) => m.id === id) ?? MODELS[0];
}

export function isValidModelId(id: string): id is ModelId {
  return MODELS.some((m) => m.id === id);
}

/**
 * Ensures the requested thinking level is supported by the given model.
 * Falls back to the model's default level if unsupported.
 */
export function resolveThinkingLevel(
  modelId: ModelId,
  requested?: string | null
): ThinkingLevel {
  const model = getModelById(modelId);
  if (
    requested &&
    model.supportedThinkingLevels.includes(requested as ThinkingLevel)
  ) {
    return requested as ThinkingLevel;
  }
  return model.defaultThinkingLevel;
}

export function filterModels(
  models: ModelSpec[],
  focus: ModelFocus | 'all',
  query: string
): ModelSpec[] {
  const normalized = query.trim().toLowerCase();
  return models.filter((m) => {
    const matchesFocus = focus === 'all' || m.focus === focus;
    if (!matchesFocus) return false;
    if (!normalized) return true;
    return (
      m.name.toLowerCase().includes(normalized) ||
      m.id.toLowerCase().includes(normalized) ||
      m.summaryEn.toLowerCase().includes(normalized) ||
      m.summaryAr.toLowerCase().includes(normalized) ||
      m.bestForEn.some((item) => item.toLowerCase().includes(normalized)) ||
      m.bestForAr.some((item) => item.toLowerCase().includes(normalized))
    );
  });
}
