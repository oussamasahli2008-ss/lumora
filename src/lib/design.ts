export const DESIGN_DOCUMENT_VERSION = 1 as const;

export type DesignElementType = 'text' | 'shape' | 'image';
export type DesignShapeKind = 'rectangle' | 'ellipse' | 'triangle' | 'line';
export type DesignTextAlign = 'left' | 'center' | 'right';
export type DesignDirection = 'ltr' | 'rtl' | 'auto';
export type DesignImageFit = 'cover' | 'contain';

interface DesignElementBase {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  visible: boolean;
}

export interface DesignTextElement extends DesignElementBase {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  letterSpacing: number;
  lineHeight: number;
  color: string;
  align: DesignTextAlign;
  direction: DesignDirection;
}

export interface DesignShapeElement extends DesignElementBase {
  type: 'shape';
  shape: DesignShapeKind;
  fill: string;
  stroke: string;
  strokeWidth: number;
  radius: number;
}

export interface DesignImageElement extends DesignElementBase {
  type: 'image';
  src: string;
  alt: string;
  fit: DesignImageFit;
}

export type DesignElement = DesignTextElement | DesignShapeElement | DesignImageElement;
export type DesignElementPatch = Partial<Omit<DesignTextElement, 'type'>> &
  Partial<Omit<DesignShapeElement, 'type'>> &
  Partial<Omit<DesignImageElement, 'type'>>;

export interface DesignPage {
  id: string;
  name: string;
  width: number;
  height: number;
  background: string;
  elements: DesignElement[];
}

export interface DesignDocument {
  version: typeof DESIGN_DOCUMENT_VERSION;
  id: string;
  name: string;
  pages: DesignPage[];
  createdAt: number;
  updatedAt: number;
}

export interface DesignTemplateInfo {
  id: string;
  name: string;
  description: string;
  category: string;
  width: number;
  height: number;
  accent: string;
}

export const DESIGN_TEMPLATES: DesignTemplateInfo[] = [
  {
    id: 'social-post',
    name: 'Signal social post',
    description: 'A bold editable layout for a launch or campaign.',
    category: 'Social',
    width: 1080,
    height: 1080,
    accent: '#d7ff6f',
  },
  {
    id: 'arabic-poster',
    name: 'Arabic editorial poster',
    description: 'RTL typography with a premium editorial hierarchy.',
    category: 'Branding',
    width: 1080,
    height: 1350,
    accent: '#f2b84b',
  },
  {
    id: 'presentation',
    name: 'Studio presentation',
    description: 'A wide slide with room for ideas and data.',
    category: 'Presentation',
    width: 1600,
    height: 900,
    accent: '#8bd3ff',
  },
  {
    id: 'instagram-story',
    name: 'Instagram story',
    description: 'A vertical editable story layout for launches and campaigns.',
    category: 'Social',
    width: 1080,
    height: 1920,
    accent: '#f2b84b',
  },
  {
    id: 'youtube-thumbnail',
    name: 'YouTube thumbnail',
    description: 'A high-contrast editable thumbnail with a clear focal point.',
    category: 'Social',
    width: 1280,
    height: 720,
    accent: '#8bd3ff',
  },
  {
    id: 'business-card',
    name: 'Business card',
    description: 'A printable editable card for contact and brand details.',
    category: 'Business',
    width: 1050,
    height: 600,
    accent: '#d7ff6f',
  },
  {
    id: 'flyer',
    name: 'Event flyer',
    description: 'A flexible editable flyer for events and promotions.',
    category: 'Marketing',
    width: 1240,
    height: 1754,
    accent: '#e78a8a',
  },
  {
    id: 'resume',
    name: 'Professional resume',
    description: 'An editable resume structure for experience and education.',
    category: 'Documents',
    width: 1240,
    height: 1754,
    accent: '#8bc8a5',
  },
  {
    id: 'certificate',
    name: 'Certificate',
    description: 'A formal editable certificate with room for recipient details.',
    category: 'Education',
    width: 1600,
    height: 1131,
    accent: '#f2b84b',
  },
  {
    id: 'infographic',
    name: 'Infographic',
    description: 'An editable editorial layout for data and key messages.',
    category: 'Education',
    width: 1080,
    height: 1350,
    accent: '#8bd3ff',
  },
  {
    id: 'logo',
    name: 'Logo lockup',
    description: 'An editable brand mark and wordmark starting point.',
    category: 'Branding',
    width: 1080,
    height: 1080,
    accent: '#5b4bdb',
  },
  {
    id: 'blank',
    name: 'Blank canvas',
    description: 'Start with an empty artboard and add your own layers.',
    category: 'Blank',
    width: 1080,
    height: 1080,
    accent: '#c8c8c0',
  },
];

export function createDesignId(prefix = 'design'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function touchDocument(document: DesignDocument): DesignDocument {
  return { ...document, updatedAt: Date.now() };
}

export function createPage(
  params: Partial<Pick<DesignPage, 'id' | 'name' | 'width' | 'height' | 'background' | 'elements'>> = {}
): DesignPage {
  return {
    id: params.id ?? createDesignId('page'),
    name: params.name ?? 'Page 1',
    width: params.width ?? 1080,
    height: params.height ?? 1080,
    background: params.background ?? '#f7f4ee',
    elements: params.elements ?? [],
  };
}

export function createTextElement(
  params: Partial<DesignTextElement> = {}
): DesignTextElement {
  return {
    id: params.id ?? createDesignId('text'),
    name: params.name ?? 'Text',
    type: 'text',
    x: params.x ?? 80,
    y: params.y ?? 80,
    width: params.width ?? 640,
    height: params.height ?? 120,
    rotation: params.rotation ?? 0,
    opacity: params.opacity ?? 1,
    locked: params.locked ?? false,
    visible: params.visible ?? true,
    text: params.text ?? 'Your idea starts here',
    fontFamily: params.fontFamily ?? 'Plus Jakarta Sans',
    fontSize: params.fontSize ?? 56,
    fontWeight: params.fontWeight ?? 600,
    letterSpacing: params.letterSpacing ?? 0,
    lineHeight: params.lineHeight ?? 1.15,
    color: params.color ?? '#171715',
    align: params.align ?? 'left',
    direction: params.direction ?? 'auto',
  };
}

export function createShapeElement(
  params: Partial<DesignShapeElement> = {}
): DesignShapeElement {
  return {
    id: params.id ?? createDesignId('shape'),
    name: params.name ?? 'Shape',
    type: 'shape',
    x: params.x ?? 120,
    y: params.y ?? 120,
    width: params.width ?? 320,
    height: params.height ?? 320,
    rotation: params.rotation ?? 0,
    opacity: params.opacity ?? 1,
    locked: params.locked ?? false,
    visible: params.visible ?? true,
    shape: params.shape ?? 'rectangle',
    fill: params.fill ?? '#1a4d4e',
    stroke: params.stroke ?? '#1a4d4e',
    strokeWidth: params.strokeWidth ?? 0,
    radius: params.radius ?? 24,
  };
}

export function createImageElement(
  params: Partial<DesignImageElement> = {}
): DesignImageElement {
  return {
    id: params.id ?? createDesignId('image'),
    name: params.name ?? 'Image',
    type: 'image',
    x: params.x ?? 120,
    y: params.y ?? 120,
    width: params.width ?? 480,
    height: params.height ?? 480,
    rotation: params.rotation ?? 0,
    opacity: params.opacity ?? 1,
    locked: params.locked ?? false,
    visible: params.visible ?? true,
    src: params.src ?? '',
    alt: params.alt ?? 'Uploaded design asset',
    fit: params.fit ?? 'cover',
  };
}

export function createBlankDocument(name = 'Untitled LUMORA design'): DesignDocument {
  const now = Date.now();
  return {
    version: DESIGN_DOCUMENT_VERSION,
    id: createDesignId('doc'),
    name,
    pages: [createPage()],
    createdAt: now,
    updatedAt: now,
  };
}

function createGenericTemplateDocument(template: DesignTemplateInfo): DesignDocument {
  const now = Date.now();
  const x = (ratio: number) => Math.round(template.width * ratio);
  const y = (ratio: number) => Math.round(template.height * ratio);
  const headlines: Record<string, string> = {
    'instagram-story': 'Your story\nstarts here.',
    'youtube-thumbnail': 'Watch what\ncomes next.',
    'business-card': 'Let’s create\nsomething great.',
    'flyer': 'Make it\nunmissable.',
    'resume': 'Your experience,\nclearly told.',
    'certificate': 'Certificate\nof achievement',
    'infographic': 'Ideas, data,\nand direction.',
    'logo': 'Your brand,\nin focus.',
  };
  const isCard = template.id === 'business-card';
  const isCertificate = template.id === 'certificate';
  return {
    version: DESIGN_DOCUMENT_VERSION,
    id: createDesignId('doc'),
    name: template.name,
    createdAt: now,
    updatedAt: now,
    pages: [createPage({
      name: template.name,
      width: template.width,
      height: template.height,
      background: isCertificate ? '#171715' : '#f7f4ee',
      elements: [
        createShapeElement({
          name: 'Accent header',
          shape: 'rectangle',
          x: 0,
          y: 0,
          width: template.width,
          height: Math.max(18, y(0.075)),
          fill: template.accent,
          radius: 0,
        }),
        createTextElement({
          name: 'Eyebrow',
          text: template.category.toUpperCase(),
          x: x(0.08),
          y: y(0.14),
          width: x(0.7),
          height: y(0.045),
          fontSize: Math.max(18, template.width * 0.022),
          fontWeight: 700,
          letterSpacing: 3,
          color: isCertificate ? template.accent : '#1a4d4e',
        }),
        createTextElement({
          name: 'Headline',
          text: headlines[template.id] || 'Create anything.',
          x: x(0.08),
          y: y(0.25),
          width: x(0.82),
          height: y(0.25),
          fontSize: Math.max(42, template.width * (isCard ? 0.065 : 0.075)),
          fontWeight: 700,
          lineHeight: 1.08,
          color: isCertificate ? '#f7f4ee' : '#171715',
        }),
        createTextElement({
          name: 'Description',
          text: isCertificate ? 'Presented to a remarkable creator for outstanding work.' : 'Replace this editable text with your message, details, and call to action.',
          x: x(0.08),
          y: y(0.58),
          width: x(0.72),
          height: y(0.12),
          fontSize: Math.max(20, template.width * 0.027),
          lineHeight: 1.35,
          color: isCertificate ? '#d7ff6f' : '#4e4e48',
        }),
        createShapeElement({
          name: 'Content card',
          shape: 'rectangle',
          x: x(0.08),
          y: y(0.76),
          width: x(0.84),
          height: y(0.12),
          fill: isCertificate ? '#1a4d4e' : template.accent,
          radius: Math.min(28, template.width * 0.025),
        }),
        createTextElement({
          name: 'Call to action',
          text: isCertificate ? 'AUTHORIZED SIGNATURE  /  DATE' : 'EDIT THIS TEXT  →  MAKE IT YOURS',
          x: x(0.12),
          y: y(0.80),
          width: x(0.76),
          height: y(0.055),
          fontSize: Math.max(16, template.width * 0.021),
          fontWeight: 700,
          letterSpacing: 1,
          color: isCertificate ? '#f7f4ee' : '#171715',
        }),
      ],
    })],
  };
}

export function createTemplateDocument(templateId: string): DesignDocument {
  if (templateId === 'blank') return createBlankDocument('Untitled LUMORA design');
  const genericTemplate = DESIGN_TEMPLATES.find((template) => template.id === templateId);
  if (genericTemplate && !['social-post', 'arabic-poster', 'presentation'].includes(templateId)) return createGenericTemplateDocument(genericTemplate);

  if (templateId === 'arabic-poster') {
    const now = Date.now();
    return {
      version: DESIGN_DOCUMENT_VERSION,
      id: createDesignId('doc'),
      name: 'Arabic editorial poster',
      createdAt: now,
      updatedAt: now,
      pages: [
        createPage({
          name: 'Poster',
          width: 1080,
          height: 1350,
          background: '#171715',
          elements: [
            createShapeElement({
              name: 'Amber orb',
              shape: 'ellipse',
              x: 610,
              y: -160,
              width: 620,
              height: 620,
              fill: '#f2b84b',
              opacity: 0.95,
            }),
            createTextElement({
              name: 'Brand',
              text: 'LUMORA',
              x: 84,
              y: 84,
              width: 360,
              height: 54,
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: 5,
              color: '#f7f4ee',
            }),
            createTextElement({
              name: 'Arabic headline',
              text: 'أبدع أي شيء.\nتخيل كل شيء.',
              x: 84,
              y: 300,
              width: 900,
              height: 300,
              fontFamily: 'IBM Plex Sans Arabic',
              fontSize: 82,
              fontWeight: 700,
              lineHeight: 1.25,
              color: '#f7f4ee',
              align: 'right',
              direction: 'rtl',
            }),
            createTextElement({
              name: 'Arabic subtitle',
              text: 'مساحة تصميم عربية أنيقة وقابلة للتعديل.',
              x: 84,
              y: 720,
              width: 900,
              height: 100,
              fontFamily: 'IBM Plex Sans Arabic',
              fontSize: 30,
              color: '#f2b84b',
              align: 'right',
              direction: 'rtl',
            }),
            createShapeElement({
              name: 'Footer rule',
              shape: 'rectangle',
              x: 84,
              y: 1160,
              width: 912,
              height: 4,
              fill: '#f2b84b',
              radius: 0,
            }),
            createTextElement({
              name: 'Footer',
              text: 'CREATE ANYTHING. IMAGINE EVERYTHING.',
              x: 84,
              y: 1200,
              width: 912,
              height: 50,
              fontSize: 20,
              fontWeight: 600,
              letterSpacing: 2,
              color: '#f7f4ee',
              align: 'right',
            }),
          ],
        }),
      ],
    };
  }

  if (templateId === 'presentation') {
    const now = Date.now();
    return {
      version: DESIGN_DOCUMENT_VERSION,
      id: createDesignId('doc'),
      name: 'Studio presentation',
      createdAt: now,
      updatedAt: now,
      pages: [
        createPage({
          name: 'Slide 1',
          width: 1600,
          height: 900,
          background: '#f7f4ee',
          elements: [
            createShapeElement({
              name: 'Accent panel',
              shape: 'rectangle',
              x: 0,
              y: 0,
              width: 34,
              height: 900,
              fill: '#8bd3ff',
              radius: 0,
            }),
            createTextElement({
              name: 'Eyebrow',
              text: 'LUMORA / CREATIVE OPERATING SYSTEM',
              x: 110,
              y: 100,
              width: 900,
              height: 44,
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: 3,
              color: '#1a4d4e',
            }),
            createTextElement({
              name: 'Title',
              text: 'Make the next idea\nvisible.',
              x: 110,
              y: 220,
              width: 1100,
              height: 260,
              fontSize: 92,
              fontWeight: 700,
              lineHeight: 1.05,
              color: '#171715',
            }),
            createTextElement({
              name: 'Subtitle',
              text: 'A flexible canvas for brands, campaigns, and collaborative teams.',
              x: 110,
              y: 580,
              width: 900,
              height: 90,
              fontSize: 30,
              color: '#4e4e48',
            }),
            createShapeElement({
              name: 'Data card',
              shape: 'rectangle',
              x: 1190,
              y: 190,
              width: 300,
              height: 420,
              fill: '#1a4d4e',
              radius: 28,
            }),
            createTextElement({
              name: 'Data card label',
              text: 'ONE\nWORKSPACE',
              x: 1240,
              y: 260,
              width: 200,
              height: 160,
              fontSize: 42,
              fontWeight: 700,
              lineHeight: 1.1,
              color: '#d7ff6f',
            }),
            createTextElement({
              name: 'Data card caption',
              text: 'Design\nCreate\nPublish',
              x: 1240,
              y: 470,
              width: 200,
              height: 100,
              fontSize: 24,
              lineHeight: 1.4,
              color: '#f7f4ee',
            }),
          ],
        }),
      ],
    };
  }

  const now = Date.now();
  return {
    version: DESIGN_DOCUMENT_VERSION,
    id: createDesignId('doc'),
    name: 'Signal social post',
    createdAt: now,
    updatedAt: now,
    pages: [
      createPage({
        name: 'Post',
        width: 1080,
        height: 1080,
        background: '#f7f4ee',
        elements: [
          createShapeElement({
            name: 'Dark artboard',
            shape: 'rectangle',
            x: 64,
            y: 64,
            width: 952,
            height: 952,
            fill: '#173f3b',
            radius: 32,
          }),
          createShapeElement({
            name: 'Lime orbit',
            shape: 'ellipse',
            x: 690,
            y: -150,
            width: 520,
            height: 520,
            fill: '#d7ff6f',
            opacity: 0.95,
          }),
          createTextElement({
            name: 'Brand',
            text: 'LUMORA',
            x: 124,
            y: 134,
            width: 420,
            height: 54,
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: 5,
            color: '#f7f4ee',
          }),
          createTextElement({
            name: 'Headline',
            text: 'Create anything.\nImagine everything.',
            x: 124,
            y: 300,
            width: 790,
            height: 250,
            fontSize: 76,
            fontWeight: 700,
            lineHeight: 1.08,
            color: '#f7f4ee',
          }),
          createTextElement({
            name: 'Description',
            text: 'A layered design workspace for bold ideas.',
            x: 124,
            y: 620,
            width: 650,
            height: 80,
            fontSize: 28,
            color: '#d7ff6f',
          }),
          createShapeElement({
            name: 'Call to action',
            shape: 'rectangle',
            x: 124,
            y: 790,
            width: 250,
            height: 68,
            fill: '#d7ff6f',
            radius: 34,
          }),
          createTextElement({
            name: 'Call to action label',
            text: 'START CREATING',
            x: 144,
            y: 812,
            width: 210,
            height: 30,
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: 1,
            color: '#173f3b',
            align: 'center',
          }),
        ],
      }),
    ],
  };
}

export function getDesignTemplate(templateId: string): DesignTemplateInfo | undefined {
  return DESIGN_TEMPLATES.find((template) => template.id === templateId);
}

export function updateDocumentName(document: DesignDocument, name: string): DesignDocument {
  return touchDocument({ ...document, name });
}

export function updatePage(
  document: DesignDocument,
  pageId: string,
  patch: Partial<Pick<DesignPage, 'name' | 'width' | 'height' | 'background'>>
): DesignDocument {
  return touchDocument({
    ...document,
    pages: document.pages.map((page) => (page.id === pageId ? { ...page, ...patch } : page)),
  });
}

export function addPage(document: DesignDocument, page?: DesignPage): DesignDocument {
  const nextPage = page ?? createPage({ name: `Page ${document.pages.length + 1}` });
  return touchDocument({ ...document, pages: [...document.pages, nextPage] });
}

export function duplicatePage(document: DesignDocument, pageId: string): DesignDocument {
  const index = document.pages.findIndex((page) => page.id === pageId);
  if (index < 0) return document;
  const source = document.pages[index];
  const copy: DesignPage = {
    ...source,
    id: createDesignId('page'),
    name: `${source.name} copy`,
    elements: source.elements.map((element) => ({
      ...element,
      id: createDesignId(element.type),
    })),
  };
  const pages = [...document.pages];
  pages.splice(index + 1, 0, copy);
  return touchDocument({ ...document, pages });
}

export function removePage(document: DesignDocument, pageId: string): DesignDocument {
  if (document.pages.length <= 1) return document;
  return touchDocument({
    ...document,
    pages: document.pages.filter((page) => page.id !== pageId),
  });
}

export function addElementToPage(
  document: DesignDocument,
  pageId: string,
  element: DesignElement
): DesignDocument {
  return touchDocument({
    ...document,
    pages: document.pages.map((page) =>
      page.id === pageId ? { ...page, elements: [...page.elements, element] } : page
    ),
  });
}

export function updateElementInPage(
  document: DesignDocument,
  pageId: string,
  elementId: string,
  patch: DesignElementPatch
): DesignDocument {
  return touchDocument({
    ...document,
    pages: document.pages.map((page) =>
      page.id === pageId
        ? {
            ...page,
            elements: page.elements.map((element) =>
              element.id === elementId ? { ...element, ...patch } : element
            ),
          }
        : page
    ),
  });
}

export function removeElementFromPage(
  document: DesignDocument,
  pageId: string,
  elementId: string
): DesignDocument {
  return touchDocument({
    ...document,
    pages: document.pages.map((page) =>
      page.id === pageId
        ? { ...page, elements: page.elements.filter((element) => element.id !== elementId) }
        : page
    ),
  });
}

export function duplicateElementInPage(
  document: DesignDocument,
  pageId: string,
  elementId: string
): DesignDocument {
  const page = document.pages.find((candidate) => candidate.id === pageId);
  const index = page?.elements.findIndex((element) => element.id === elementId) ?? -1;
  if (!page || index < 0) return document;
  const source = page.elements[index];
  const copy: DesignElement = {
    ...source,
    id: createDesignId(source.type),
    name: `${source.name} copy`,
    x: source.x + 24,
    y: source.y + 24,
  };
  const elements = [...page.elements];
  elements.splice(index + 1, 0, copy);
  return touchDocument({
    ...document,
    pages: document.pages.map((candidate) =>
      candidate.id === pageId ? { ...candidate, elements } : candidate
    ),
  });
}

export function moveElementLayer(
  document: DesignDocument,
  pageId: string,
  elementId: string,
  direction: 'front' | 'forward' | 'backward' | 'back'
): DesignDocument {
  const page = document.pages.find((candidate) => candidate.id === pageId);
  const index = page?.elements.findIndex((element) => element.id === elementId) ?? -1;
  if (!page || index < 0) return document;
  const elements = [...page.elements];
  const [element] = elements.splice(index, 1);
  const nextIndex =
    direction === 'front'
      ? elements.length
      : direction === 'back'
        ? 0
        : direction === 'forward'
          ? Math.min(index + 1, elements.length)
          : Math.max(index - 1, 0);
  elements.splice(nextIndex, 0, element);
  return touchDocument({
    ...document,
    pages: document.pages.map((candidate) =>
      candidate.id === pageId ? { ...candidate, elements } : candidate
    ),
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function requiredString(value: unknown, label: string): string {
  if (typeof value !== 'string') throw new Error(`${label} must be a string.`);
  return value;
}

function requiredNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number.`);
  }
  return value;
}

function requiredBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') throw new Error(`${label} must be a boolean.`);
  return value;
}

function readBaseElement(value: Record<string, unknown>): DesignElementBase {
  const base = {
    id: requiredString(value.id, 'Element id'),
    name: requiredString(value.name, 'Element name'),
    x: requiredNumber(value.x, 'Element x'),
    y: requiredNumber(value.y, 'Element y'),
    width: requiredNumber(value.width, 'Element width'),
    height: requiredNumber(value.height, 'Element height'),
    rotation: requiredNumber(value.rotation, 'Element rotation'),
    opacity: requiredNumber(value.opacity, 'Element opacity'),
    locked: requiredBoolean(value.locked, 'Element locked'),
    visible: requiredBoolean(value.visible, 'Element visible'),
  };
  if (base.width <= 0 || base.height <= 0) throw new Error('Element dimensions must be positive.');
  if (base.opacity < 0 || base.opacity > 1) throw new Error('Element opacity must be between 0 and 1.');
  return base;
}

function readElement(value: unknown): DesignElement {
  if (!isRecord(value)) throw new Error('Each design element must be an object.');
  const base = readBaseElement(value);
  if (value.type === 'text') {
    const direction = value.direction ?? 'auto';
    const align = value.align ?? 'left';
    if (direction !== 'ltr' && direction !== 'rtl' && direction !== 'auto') {
      throw new Error('Text direction is invalid.');
    }
    if (align !== 'left' && align !== 'center' && align !== 'right') {
      throw new Error('Text alignment is invalid.');
    }
    return {
      ...base,
      type: 'text',
      text: requiredString(value.text, 'Text content'),
      fontFamily: requiredString(value.fontFamily, 'Font family'),
      fontSize: requiredNumber(value.fontSize, 'Font size'),
      fontWeight: requiredNumber(value.fontWeight, 'Font weight'),
      letterSpacing: requiredNumber(value.letterSpacing, 'Letter spacing'),
      lineHeight: requiredNumber(value.lineHeight, 'Line height'),
      color: requiredString(value.color, 'Text color'),
      align,
      direction,
    };
  }
  if (value.type === 'shape') {
    const shape = value.shape ?? 'rectangle';
    if (!['rectangle', 'ellipse', 'triangle', 'line'].includes(String(shape))) {
      throw new Error('Shape kind is invalid.');
    }
    return {
      ...base,
      type: 'shape',
      shape: shape as DesignShapeKind,
      fill: requiredString(value.fill, 'Shape fill'),
      stroke: requiredString(value.stroke, 'Shape stroke'),
      strokeWidth: requiredNumber(value.strokeWidth, 'Shape stroke width'),
      radius: requiredNumber(value.radius, 'Shape radius'),
    };
  }
  if (value.type === 'image') {
    const src = requiredString(value.src, 'Image source');
    if (!isSafeImageSource(src)) throw new Error('Image source is not a supported safe URL.');
    const fit = value.fit ?? 'cover';
    if (fit !== 'cover' && fit !== 'contain') throw new Error('Image fit is invalid.');
    return {
      ...base,
      type: 'image',
      src,
      alt: requiredString(value.alt, 'Image alt text'),
      fit,
    };
  }
  throw new Error('Unsupported design element type.');
}

function readPage(value: unknown): DesignPage {
  if (!isRecord(value)) throw new Error('Each design page must be an object.');
  if (!Array.isArray(value.elements)) throw new Error('Page elements must be an array.');
  const page = {
    id: requiredString(value.id, 'Page id'),
    name: requiredString(value.name, 'Page name'),
    width: requiredNumber(value.width, 'Page width'),
    height: requiredNumber(value.height, 'Page height'),
    background: requiredString(value.background, 'Page background'),
    elements: value.elements.map(readElement),
  };
  if (page.width <= 0 || page.height <= 0) throw new Error('Page dimensions must be positive.');
  return page;
}

export function validateDesignDocument(value: unknown): DesignDocument {
  if (!isRecord(value)) throw new Error('Design document must be an object.');
  if (value.version !== DESIGN_DOCUMENT_VERSION) {
    throw new Error(`Unsupported design document version: ${String(value.version)}`);
  }
  if (!Array.isArray(value.pages) || value.pages.length === 0) {
    throw new Error('Design document must contain at least one page.');
  }
  return {
    version: DESIGN_DOCUMENT_VERSION,
    id: requiredString(value.id, 'Document id'),
    name: requiredString(value.name, 'Document name'),
    pages: value.pages.map(readPage),
    createdAt: requiredNumber(value.createdAt, 'Document createdAt'),
    updatedAt: requiredNumber(value.updatedAt, 'Document updatedAt'),
  };
}

export function serializeDesignDocument(document: DesignDocument): string {
  return JSON.stringify(validateDesignDocument(document), null, 2);
}

export function parseDesignDocument(input: string): DesignDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  return validateDesignDocument(parsed);
}

export function isSafeImageSource(src: string): boolean {
  return /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(src) || src.startsWith('https://');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function elementTransform(element: DesignElement): string {
  return `translate(${element.x} ${element.y}) rotate(${element.rotation} ${element.width / 2} ${element.height / 2})`;
}

function textElementToSvg(element: DesignTextElement): string {
  const anchor = element.align === 'center' ? 'middle' : element.align === 'right' ? 'end' : 'start';
  const x = element.align === 'center' ? element.width / 2 : element.align === 'right' ? element.width : 0;
  const lines = element.text.split('\n');
  const lineHeight = element.fontSize * element.lineHeight;
  const spans = lines
    .map(
      (line, index) =>
        `<tspan x="${x}" dy="${index === 0 ? 0 : lineHeight}">${escapeXml(line)}</tspan>`
    )
    .join('');
  return `<g transform="${elementTransform(element)}" opacity="${element.opacity}"><text x="${x}" y="${element.fontSize}" fill="${escapeXml(element.color)}" font-family="${escapeXml(element.fontFamily)}" font-size="${element.fontSize}" font-weight="${element.fontWeight}" letter-spacing="${element.letterSpacing}" text-anchor="${anchor}" direction="${element.direction === 'auto' ? 'ltr' : element.direction}">${spans}</text></g>`;
}

function shapeElementToSvg(element: DesignShapeElement): string {
  const common = `fill="${escapeXml(element.fill)}" stroke="${escapeXml(element.stroke)}" stroke-width="${element.strokeWidth}"`;
  let shape = '';
  if (element.shape === 'ellipse') {
    shape = `<ellipse cx="${element.width / 2}" cy="${element.height / 2}" rx="${element.width / 2}" ry="${element.height / 2}" ${common}/>`;
  } else if (element.shape === 'triangle') {
    shape = `<polygon points="${element.width / 2},0 ${element.width},${element.height} 0,${element.height}" ${common}/>`;
  } else if (element.shape === 'line') {
    shape = `<line x1="0" y1="${element.height / 2}" x2="${element.width}" y2="${element.height / 2}" stroke="${escapeXml(element.stroke)}" stroke-width="${Math.max(element.strokeWidth, 1)}"/>`;
  } else {
    shape = `<rect width="${element.width}" height="${element.height}" rx="${element.radius}" ${common}/>`;
  }
  return `<g transform="${elementTransform(element)}" opacity="${element.opacity}">${shape}</g>`;
}

function imageElementToSvg(element: DesignImageElement): string {
  if (!isSafeImageSource(element.src)) return '';
  const fit = element.fit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice';
  return `<g transform="${elementTransform(element)}" opacity="${element.opacity}"><image width="${element.width}" height="${element.height}" href="${escapeXml(element.src)}" preserveAspectRatio="${fit}"/></g>`;
}

export function elementToSvg(element: DesignElement): string {
  if (!element.visible) return '';
  if (element.type === 'text') return textElementToSvg(element);
  if (element.type === 'shape') return shapeElementToSvg(element);
  return imageElementToSvg(element);
}

export function documentToSvg(document: DesignDocument, pageId?: string): string {
  const page = document.pages.find((candidate) => candidate.id === pageId) ?? document.pages[0];
  const content = page.elements.map(elementToSvg).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${page.width}" height="${page.height}" viewBox="0 0 ${page.width} ${page.height}"><rect width="${page.width}" height="${page.height}" fill="${escapeXml(page.background)}"/>${content}</svg>`;
}
