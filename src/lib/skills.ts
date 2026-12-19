import {
  DesignDocument,
  DesignElement,
  createDesignId,
  validateDesignDocument,
} from './design';

export type SkillOperation = 'resize' | 'social-set';

export interface SkillDefinition {
  id: string;
  name: string;
  description: string;
  version: string;
  operation: SkillOperation;
  parameters: {
    width?: number;
    height?: number;
  };
}

export interface SkillRunResult {
  document: DesignDocument;
  summary: string;
}

export const BUILT_IN_SKILLS: SkillDefinition[] = [
  {
    id: 'resize-artboard',
    name: 'Resize artboard',
    description: 'Scale the current artboard and every editable layer proportionally.',
    version: '1.0.0',
    operation: 'resize',
    parameters: { width: 1080, height: 1080 },
  },
  {
    id: 'create-social-set',
    name: 'Create social size set',
    description: 'Create square, story, and landscape pages from the current design.',
    version: '1.0.0',
    operation: 'social-set',
    parameters: {},
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function validateSkillDefinition(value: unknown): SkillDefinition {
  if (!isRecord(value)) throw new Error('Skill definition must be an object.');
  if (typeof value.id !== 'string' || !/^[a-zA-Z0-9_-]{3,80}$/.test(value.id)) throw new Error('Skill id is invalid.');
  if (typeof value.name !== 'string' || !value.name.trim()) throw new Error('Skill name is required.');
  if (typeof value.description !== 'string') throw new Error('Skill description must be a string.');
  if (typeof value.version !== 'string' || !value.version.trim()) throw new Error('Skill version is required.');
  if (value.operation !== 'resize' && value.operation !== 'social-set') throw new Error('Skill operation is not supported.');
  const parameters = isRecord(value.parameters) ? value.parameters : {};
  const width = parameters.width === undefined ? undefined : Number(parameters.width);
  const height = parameters.height === undefined ? undefined : Number(parameters.height);
  if (width !== undefined && (!Number.isFinite(width) || width <= 0 || width > 10000)) throw new Error('Skill width is invalid.');
  if (height !== undefined && (!Number.isFinite(height) || height <= 0 || height > 10000)) throw new Error('Skill height is invalid.');
  return {
    id: value.id,
    name: value.name.trim().slice(0, 120),
    description: value.description.trim().slice(0, 500),
    version: value.version.trim().slice(0, 40),
    operation: value.operation,
    parameters: { ...(width !== undefined ? { width } : {}), ...(height !== undefined ? { height } : {}) },
  };
}

function scaleElement(element: DesignElement, scaleX: number, scaleY: number, offsetX = 0, offsetY = 0): DesignElement {
  const uniformScale = Math.min(scaleX, scaleY);
  const position = {
    x: element.x * scaleX + offsetX,
    y: element.y * scaleY + offsetY,
    width: element.width * scaleX,
    height: element.height * scaleY,
  };
  if (element.type === 'text') {
    return {
      ...element,
      ...position,
      fontSize: element.fontSize * uniformScale,
      letterSpacing: element.letterSpacing * uniformScale,
    };
  }
  if (element.type === 'shape') {
    return {
      ...element,
      ...position,
      radius: element.radius * uniformScale,
      strokeWidth: element.strokeWidth * uniformScale,
    };
  }
  return { ...element, ...position };
}

export function resizeDesignDocument(document: DesignDocument, width: number, height: number): DesignDocument {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || width > 10000 || height > 10000) {
    throw new Error('Resize dimensions must be positive and no greater than 10000.');
  }
  const page = document.pages[0];
  const scaleX = width / page.width;
  const scaleY = height / page.height;
  return validateDesignDocument({
    ...document,
    pages: [
      {
        ...page,
        width,
        height,
        elements: page.elements.map((element) => scaleElement(element, scaleX, scaleY)),
      },
      ...document.pages.slice(1),
    ],
    updatedAt: Date.now(),
  });
}

export function createSocialSizeDocument(document: DesignDocument): DesignDocument {
  const source = document.pages[0];
  const formats = [
    { name: 'Square 1080', width: 1080, height: 1080 },
    { name: 'Story 1080×1920', width: 1080, height: 1920 },
    { name: 'Landscape 1600×900', width: 1600, height: 900 },
  ];
  const pages = formats.map((format) => {
    const scale = Math.min(format.width / source.width, format.height / source.height);
    const scaledWidth = source.width * scale;
    const scaledHeight = source.height * scale;
    const offsetX = (format.width - scaledWidth) / 2;
    const offsetY = (format.height - scaledHeight) / 2;
    return {
      ...source,
      id: createDesignId('page'),
      name: format.name,
      width: format.width,
      height: format.height,
      elements: source.elements.map((element) => scaleElement(element, scale, scale, offsetX, offsetY)),
    };
  });
  return validateDesignDocument({ ...document, pages, updatedAt: Date.now() });
}

export function executeSkill(skill: SkillDefinition, document: DesignDocument): SkillRunResult {
  const validSkill = validateSkillDefinition(skill);
  if (validSkill.operation === 'resize') {
    const result = resizeDesignDocument(document, validSkill.parameters.width || 1080, validSkill.parameters.height || 1080);
    return { document: result, summary: `Resized the first artboard to ${validSkill.parameters.width || 1080}×${validSkill.parameters.height || 1080}.` };
  }
  const result = createSocialSizeDocument(document);
  return { document: result, summary: `Created ${result.pages.length} editable social pages.` };
}
