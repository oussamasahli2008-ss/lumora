export type SupportCategory = 'design' | 'ai' | 'billing' | 'collaboration' | 'account' | 'technical';
export type SupportStatus = 'open' | 'pending' | 'resolved' | 'closed';
export type SupportPriority = 'low' | 'normal' | 'high';

export interface SupportMessage {
  id: string;
  authorId: string;
  authorRole: 'user' | 'admin';
  body: string;
  createdAt: number;
}

export interface SupportTicket {
  id: string;
  userId: string;
  subject: string;
  category: SupportCategory;
  status: SupportStatus;
  priority: SupportPriority;
  messages: SupportMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface HelpArticle {
  id: string;
  title: string;
  category: string;
  body: string;
}

export const SUPPORT_CATEGORIES: SupportCategory[] = ['design', 'ai', 'billing', 'collaboration', 'account', 'technical'];
export const SUPPORT_STATUSES: SupportStatus[] = ['open', 'pending', 'resolved', 'closed'];
export const SUPPORT_PRIORITIES: SupportPriority[] = ['low', 'normal', 'high'];

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: 'editable-designs',
    title: 'Create and save an editable design',
    category: 'Design Studio',
    body: 'Open Design Studio, choose a template or blank canvas, and add text, shapes, or images. Use Save account to store a project in your account, or export JSON for an editable backup. SVG and PNG export the current page; PDF offers direct vector export where supported and a browser print fallback for images and RTL text.',
  },
  {
    id: 'arabic-rtl',
    title: 'Working with Arabic and RTL layouts',
    category: 'Typography',
    body: 'Choose RTL direction for a text layer and use an Arabic font such as IBM Plex Sans Arabic. The canvas preserves direction and text shaping in the browser. Direct PDF export intentionally refuses unsupported scripts; use the PDF button’s print fallback and choose Save as PDF to preserve Arabic shaping.',
  },
  {
    id: 'media-import',
    title: 'Import files and folders',
    category: 'Media Library',
    body: 'Use Import files for individual assets or Import folder for a directory. You can also drop files or folders onto the library drop zone. Folder paths are preserved, duplicate checksums are skipped, and assets are stored in this browser’s IndexedDB rather than cloud storage.',
  },
  {
    id: 'account-security',
    title: 'Account and session security',
    category: 'Account',
    body: 'LUMORA hashes passwords with Argon2id and stores only hashed session tokens. Sessions use HttpOnly cookies and state-changing requests require a CSRF token. The current JSON store is a local-development adapter; production deployment needs encrypted database and object storage.',
  },
  {
    id: 'ai-providers',
    title: 'Configure AI providers safely',
    category: 'AI & Providers',
    body: 'Add provider credentials only on the server. The API Hub and health endpoint expose configuration booleans, never raw keys. If a provider is not configured, the interface reports that limitation instead of returning a fabricated response.',
  },
  {
    id: 'collaboration',
    title: 'Start a collaborative editing session',
    category: 'Collaboration',
    body: 'Save a design to your account first, then open Collaborate in Design Studio. Authenticated users in the same project room receive presence and document updates. The current implementation uses last-write-wins conflict handling, not a CRDT.',
  },
];

export function searchHelpArticles(query: string): HelpArticle[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return HELP_ARTICLES;
  return HELP_ARTICLES.filter((article) => `${article.title} ${article.category} ${article.body}`.toLowerCase().includes(needle));
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function text(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export function validateNewTicket(input: unknown): { value?: { subject: string; category: SupportCategory; priority: SupportPriority; message: string }; error?: string } {
  const body = record(input);
  const subject = text(body.subject, 160);
  const category = text(body.category, 40) as SupportCategory;
  const priority = text(body.priority, 20) as SupportPriority;
  const message = text(body.message, 5000);
  if (subject.length < 3) return { error: 'Subject must contain at least 3 characters.' };
  if (!SUPPORT_CATEGORIES.includes(category)) return { error: 'Choose a valid support category.' };
  if (!SUPPORT_PRIORITIES.includes(priority)) return { error: 'Choose a valid priority.' };
  if (message.length < 10) return { error: 'Describe the issue in at least 10 characters.' };
  return { value: { subject, category, priority, message } };
}

export function validateTicketMessage(input: unknown): { value?: string; error?: string } {
  const body = record(input);
  const message = text(body.message, 5000);
  if (message.length < 2) return { error: 'A reply must contain at least 2 characters.' };
  return { value: message };
}

export function validateTicketUpdate(input: unknown): { value?: { status?: SupportStatus; priority?: SupportPriority }; error?: string } {
  const body = record(input);
  const status = body.status === undefined ? undefined : body.status as SupportStatus;
  const priority = body.priority === undefined ? undefined : body.priority as SupportPriority;
  if (status !== undefined && !SUPPORT_STATUSES.includes(status)) return { error: 'Choose a valid ticket status.' };
  if (priority !== undefined && !SUPPORT_PRIORITIES.includes(priority)) return { error: 'Choose a valid priority.' };
  if (status === undefined && priority === undefined) return { error: 'Provide a status or priority update.' };
  return { value: { status, priority } };
}
