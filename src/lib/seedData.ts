import { Conversation, SavedPrompt } from './conversations';

const now = Date.now();
const hour = 60 * 60 * 1000;
const day = 24 * hour;

export function buildSeedConversations(): Conversation[] {
  return [
    {
      id: 'seed_eng_design_review',
      title: 'Pagination helper and API contract review',
      modelId: 'gemini-helium',
      thinkingLevel: 'medium',
      systemInstruction:
        'Provide concise, practical engineering feedback. Use short code blocks and clear comparison tables where helpful.',
      createdAt: now - 2 * hour,
      updatedAt: now - 2 * hour,
      messages: [
        {
          id: 'seed_m1',
          role: 'user',
          createdAt: now - 2 * hour,
          content:
            'We are moving our invoice list endpoint from offset pagination to cursor pagination. Can you show a compact TypeScript helper for encoding opaque cursors and briefly compare the trade-offs?',
        },
        {
          id: 'seed_m2',
          role: 'assistant',
          modelId: 'gemini-helium',
          thinkingLevel: 'medium',
          createdAt: now - 2 * hour + 12_000,
          content: `Switching to cursor pagination avoids duplicate or skipped rows when new invoices arrive while someone is browsing. Keep the cursor payload minimal—typically the sort timestamp and record ID—so ordering remains deterministic.

### Compact cursor helper

\`\`\`ts
export interface InvoiceCursor {
  createdAt: string; // ISO-8601 timestamp
  id: string;
}

export function encodeCursor(cursor: InvoiceCursor): string {
  const json = JSON.stringify(cursor);
  return Buffer.from(json, 'utf8').toString('base64url');
}

export function decodeCursor(raw: string): InvoiceCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (typeof parsed.createdAt !== 'string' || typeof parsed.id !== 'string') {
      return null;
    }
    return { createdAt: parsed.createdAt, id: parsed.id };
  } catch {
    return null;
  }
}
\`\`\`

### Practical trade-offs

| Aspect | Offset pagination | Cursor pagination |
| --- | --- | --- |
| Jump to page N | Built in | Requires extra index or search |
| Consistency under writes | Rows can repeat or shift | Stable across concurrent inserts |
| Large table performance | Degrades linearly with offset | Constant-time seek with composite index |
| Recommended index | Single sort column | \`(created_at DESC, id DESC)\` |

If your UI includes a page-number bar, keep offset pagination for small filtered views under a few hundred rows, and use cursor pagination for the default chronological feed.`,
        },
      ],
    },
    {
      id: 'seed_ar_editorial',
      title: 'مراجعة نصوص واجهة التسجيل باللغة العربية',
      modelId: 'gemini-4-hydrogen',
      thinkingLevel: 'high',
      systemInstruction:
        'اكتب بلغة عربية واضحة ومهنية تناسب واجهات البرمجيات التجارية، وتجنّب الصياغة الحرفية المترجمة من الإنجليزية.',
      createdAt: now - day - 3 * hour,
      updatedAt: now - day - 3 * hour,
      messages: [
        {
          id: 'seed_a1',
          role: 'user',
          createdAt: now - day - 3 * hour,
          content:
            'لدينا رسالة خطأ مترجمة حرفياً تقول: "حدث خطأ غير متوقع، فشل إنشاء الحساب الخاص بك، يرجى المحاولة في وقت لاحق." كيف نصيغها بشكل إنساني أوضح، مع الحفاظ على مصطلح API أو Email عند الحاجة؟',
        },
        {
          id: 'seed_a2',
          role: 'assistant',
          modelId: 'gemini-4-hydrogen',
          thinkingLevel: 'high',
          createdAt: now - day - 3 * hour + 18_000,
          content: `العبارة الحالية طويلة ومبهمة لأنها تكرّر المشكلة دون توجيه المستخدم إلى الخطوة التالية. في واجهات العمل اليومية، من الأفضل اختصار الجملة وذكر السبب المحتمل أو الإجراء المباشر.

### بدائل مقترحة حسب الحالة

| الحالة | الصياغة المقترحة |
| --- | --- |
| خطأ عام في الخادم | تعذّر إنشاء الحساب الآن. أعد المحاولة بعد لحظات. |
| البريد مستخدم مسبقاً | هذا البريد مسجّل بالفعل. يمكنك تسجيل الدخول أو استعادة كلمة المرور. |
| مهلة الطلب انتهت | استغرق الاتصال وقتاً أطول من المعتاد. تحقّق من الشبكة وحاول مجدداً. |

### ملاحظات سريعة للصياغة

- احذف عبارة «الخاص بك» لأن ضمير الملكية أو السياق يؤدي المعنى بسلاسة أكبر.
- عند دمج مصطلحات مثل **Email** أو **API** داخل جملة عربية، ضعها بين مسافتين واضحتين ولا تُتبعها مباشرة بعلامة ترقيم ملتصقة.
- ابدأ الفعل بصيغة مباشرة: *أعد المحاولة*، *تحقّق من*، *سجّل الدخول*.`,
        },
      ],
    },
  ];
}

export function buildSeedPrompts(): SavedPrompt[] {
  return [
    {
      id: 'prompt_code_review',
      title: 'Code review notes',
      category: 'engineering',
      description: 'Focuses feedback on correctness, clarity, and edge cases.',
      systemInstruction:
        'Review the provided code for correctness, readability, and concrete edge cases. Prioritize real bugs over style preferences. Return concise bullet points followed by a short suggested patch only where needed.',
      starterMessage: 'Please review the following module for edge cases and maintainability:\n\n',
      recommendedModel: 'gemini-4-hydrogen',
      updatedAt: now - 4 * hour,
    },
    {
      id: 'prompt_editorial_tighten',
      title: 'Tighten a draft',
      category: 'writing',
      description: 'Removes filler and keeps the writer’s original tone intact.',
      systemInstruction:
        'Edit the text for clarity and economy while preserving the author’s voice and factual meaning. Avoid adding marketing adjectives or generic introductory sentences. Show the revised version first, then a brief list of key edits.',
      starterMessage: 'Edit the draft below to read more directly without changing its tone:\n\n',
      recommendedModel: 'gemini-helium',
      updatedAt: now - day,
    },
    {
      id: 'prompt_ar_ux_copy',
      title: 'Arabic UX copy review',
      category: 'localization',
      description: 'Rewrites literal Arabic translations into natural product phrasing.',
      systemInstruction:
        'راجع نصوص الواجهة العربية واقترح صياغات طبيعية ومختصرة تناسب تطبيقات الأعمال، مع تجنّب الترجمة الحرفية. حافظ على اتجاه علامات الترقيم وتناسق المصطلحات التقنية الإنجليزية عند وجودها داخل الجملة العربية.',
      starterMessage: 'اقترح صياغة عربية أكثر سلاسة لعناصر الواجهة التالية:\n\n',
      recommendedModel: 'gemini-helium',
      updatedAt: now - 2 * day,
    },
    {
      id: 'prompt_decision_memo',
      title: 'Technical decision memo',
      category: 'analysis',
      description: 'Structures options, trade-offs, and a clear recommendation.',
      systemInstruction:
        'Write a crisp technical decision memo with four sections: Context, Options considered (as a table), Key trade-offs, and Recommendation. Keep every section short enough to scan in under two minutes.',
      starterMessage: 'Help me outline a decision memo for the following choice:\n\n',
      recommendedModel: 'gemini-4-hydrogen',
      updatedAt: now - 3 * day,
    },
    {
      id: 'prompt_meeting_notes',
      title: 'Clean meeting notes',
      category: 'writing',
      description: 'Turns rough notes into decisions, owners, and open questions.',
      systemInstruction:
        'Convert rough meeting notes into three clean lists: Decisions made, Next actions (with owner if mentioned), and Open questions. Do not invent facts or deadlines missing from the source text.',
      starterMessage: 'Organize these notes into decisions, actions, and open questions:\n\n',
      recommendedModel: 'gemini-3.5-flash-lite',
      updatedAt: now - 5 * day,
    },
  ];
}

export const STARTER_PROMPTS = {
  en: [
    'Review this TypeScript function for edge cases',
    'Rewrite a product update note so it sounds direct and human',
    'Compare two database schemas for an invoicing workflow',
    'Draft clear empty-state copy for a shared document library',
  ],
  ar: [
    'راجع هذه الدالة البرمجية وحدّد الحالات الحدّية المحتملة',
    'أعد صياغة ملاحظة تحديث للمنتج بأسلوب مباشر وطبيعي',
    'قارن بين خيارين لتصميم قاعدة بيانات لإدارة الفواتير',
    'اكتب نصوص حالة فارغة واضحة لمكتبة مستندات مشتركة',
  ],
  fr: [
    'Analysez cette fonction TypeScript pour détecter les cas limites',
    'Réécrivez une note de mise à jour produit de façon directe et claire',
    'Comparez deux schémas de base de données pour un flux de facturation',
    'Rédigez des textes d’état vide clairs pour une bibliothèque partagée',
  ],
};
