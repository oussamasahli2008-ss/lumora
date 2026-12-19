import { createId } from './conversations';

export type DocumentBlockType = 'heading' | 'paragraph' | 'list';
export interface DocumentBlock {
  id: string;
  type: DocumentBlockType;
  text: string;
}
export interface CreativeDocument {
  id: string;
  title: string;
  blocks: DocumentBlock[];
  updatedAt: number;
}

export type SlideLayout = 'title' | 'content' | 'quote';
export interface Slide {
  id: string;
  title: string;
  body: string;
  layout: SlideLayout;
  background: string;
  accent: string;
}
export interface Presentation {
  id: string;
  title: string;
  slides: Slide[];
  updatedAt: number;
}

export interface WhiteboardNote {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
}
export interface Whiteboard {
  id: string;
  notes: WhiteboardNote[];
  updatedAt: number;
}

export type WebsiteSectionType = 'hero' | 'features' | 'contact';
export interface WebsiteSection {
  id: string;
  type: WebsiteSectionType;
  title: string;
  body: string;
  buttonLabel: string;
  href: string;
}
export interface WebsitePage {
  id: string;
  title: string;
  sections: WebsiteSection[];
  updatedAt: number;
}

export function createDocumentBlock(type: DocumentBlockType = 'paragraph', text = ''): DocumentBlock {
  return { id: createId('block'), type, text };
}

export function createCreativeDocument(): CreativeDocument {
  return {
    id: createId('document'),
    title: 'Untitled document',
    blocks: [createDocumentBlock('heading', 'Untitled document'), createDocumentBlock('paragraph', 'Start writing…')],
    updatedAt: Date.now(),
  };
}

export function createSlide(index = 1): Slide {
  return {
    id: createId('slide'),
    title: index === 1 ? 'Untitled presentation' : `Slide ${index}`,
    body: index === 1 ? 'Add your story here.' : 'Add slide content.',
    layout: index === 1 ? 'title' : 'content',
    background: '#f7f4ee',
    accent: '#5b4bdb',
  };
}

export function createPresentation(): Presentation {
  return { id: createId('presentation'), title: 'Untitled presentation', slides: [createSlide()], updatedAt: Date.now() };
}

export function createWhiteboard(): Whiteboard {
  return { id: createId('whiteboard'), notes: [], updatedAt: Date.now() };
}

export function createWebsiteSection(type: WebsiteSectionType = 'hero', index = 1): WebsiteSection {
  const titles: Record<WebsiteSectionType, string> = {
    hero: 'Create anything. Imagine everything.',
    features: 'Everything your team needs.',
    contact: 'Let’s work together.',
  };
  return {
    id: createId('section'),
    type,
    title: index === 1 && type === 'hero' ? titles.hero : titles[type],
    body: type === 'features' ? 'Design, create, publish, and collaborate in one workspace.' : 'Add a clear, editable message for your audience.',
    buttonLabel: type === 'contact' ? 'Get in touch' : 'Start creating',
    href: '',
  };
}

export function createWebsitePage(): WebsitePage {
  return {
    id: createId('website'),
    title: 'Untitled website',
    sections: [createWebsiteSection('hero', 1), createWebsiteSection('features', 2)],
    updatedAt: Date.now(),
  };
}

export function touchCreative<T extends { updatedAt: number }>(value: T): T {
  return { ...value, updatedAt: Date.now() };
}

export function moveById<T extends { id: string }>(items: T[], id: string, direction: -1 | 1): T[] {
  const index = items.findIndex((item) => item.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function documentToMarkdown(document: CreativeDocument): string {
  const blocks = document.blocks.map((block) => {
    if (block.type === 'heading') return `# ${block.text}`;
    if (block.type === 'list') return `- ${block.text}`;
    return block.text;
  });
  return `# ${document.title}\n\n${blocks.join('\n\n')}\n`;
}

export function documentToHtml(document: CreativeDocument): string {
  const blocks = document.blocks.map((block) => {
    const text = escapeHtml(block.text);
    if (block.type === 'heading') return `<h2>${text}</h2>`;
    if (block.type === 'list') return `<ul><li>${text}</li></ul>`;
    return `<p>${text}</p>`;
  }).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(document.title)}</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:48px auto;padding:0 24px;line-height:1.6;color:#171715}h1{line-height:1.15}h2{margin-top:2em}ul{padding-left:1.5em}</style></head><body><h1>${escapeHtml(document.title)}</h1>${blocks}</body></html>`;
}

export function presentationToHtml(value: Presentation): string {
  const slides = value.slides.map((slide) => `<section style="background:${escapeHtml(slide.background)};color:#171715"><h2 style="color:${escapeHtml(slide.accent)}">${escapeHtml(slide.title)}</h2><p>${escapeHtml(slide.body).replace(/\n/g, '<br>')}</p></section>`).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(value.title)}</title><style>body{margin:0;font-family:system-ui,sans-serif}section{min-height:100vh;box-sizing:border-box;padding:8vw;display:flex;flex-direction:column;justify-content:center}h2{font-size:clamp(2rem,6vw,5rem);margin:0 0 2rem}p{font-size:clamp(1.2rem,2.5vw,2rem);max-width:900px;line-height:1.5}</style></head><body>${slides}</body></html>`;
}

export function safeWebsiteHref(value: string): string | null {
  const href = value.trim();
  return /^(https?:\/\/|mailto:|#)/i.test(href) ? href : null;
}

export function websiteToHtml(page: WebsitePage): string {
  const sections = page.sections.map((section) => {
    const id = `section-${section.id}`;
    const href = safeWebsiteHref(section.href);
    const button = href && section.buttonLabel ? `<a href="${escapeHtml(href)}">${escapeHtml(section.buttonLabel)}</a>` : '';
    return `<section id="${id}"><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.body).replace(/\n/g, '<br>')}</p>${button}</section>`;
  }).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(page.title)}</title><style>body{font-family:system-ui,sans-serif;margin:0;color:#171715;background:#f7f4ee}section{min-height:70vh;padding:10vw;display:flex;flex-direction:column;justify-content:center;gap:1.5rem}h2{font-size:clamp(2rem,5vw,4.5rem);max-width:900px;margin:0}p{font-size:1.2rem;max-width:650px;line-height:1.6}a{display:inline-block;width:max-content;background:#5b4bdb;color:white;padding:1rem 1.5rem;border-radius:999px;text-decoration:none}</style></head><body><h1 style="position:absolute;left:-10000px">${escapeHtml(page.title)}</h1>${sections}</body></html>`;
}

export function whiteboardToSvg(board: Whiteboard): string {
  const notes = board.notes.map((note) => {
    const lines = note.text.split('\n').map((line, index) => `<text x="20" y="${34 + index * 24}" font-family="system-ui,sans-serif" font-size="18" fill="#171715">${escapeHtml(line)}</text>`).join('');
    return `<g transform="translate(${note.x} ${note.y})"><rect width="240" height="150" rx="16" fill="${escapeHtml(note.color)}" stroke="#d8d8d0"/>${lines}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="#f7f7f4"/>${notes}</svg>`;
}
