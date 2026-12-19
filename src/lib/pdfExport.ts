import type { CreativeDocument, Presentation } from './creative';
import type { DesignDocument } from './design';

export interface PdfTextOperation {
  text: string;
  x: number;
  y: number;
  size: number;
  bold?: boolean;
  color?: string;
}

export interface PdfRectangleOperation {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  kind?: 'rectangle' | 'ellipse' | 'triangle' | 'line';
  stroke?: string;
  strokeWidth?: number;
}

export interface SimplePdfPage {
  width: number;
  height: number;
  background?: string;
  texts: PdfTextOperation[];
  rectangles?: PdfRectangleOperation[];
}

const encoder = new TextEncoder();

function concat(parts: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function ascii(value: string): Uint8Array {
  return encoder.encode(value);
}

function latin1(value: string): Uint8Array {
  const result = new Uint8Array(value.length);
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code > 255) throw new Error('Direct PDF export supports Latin-1 text only. Use Print / PDF for Arabic and other scripts.');
    result[index] = code;
  }
  return result;
}

function color(value = '#171715'): string {
  const match = /^#?([\da-f]{6})$/i.exec(value.trim());
  if (!match) return '0.09 0.09 0.08';
  const number = Number.parseInt(match[1], 16);
  return `${((number >> 16) & 255) / 255} ${((number >> 8) & 255) / 255} ${(number & 255) / 255}`;
}

function pdfString(value: string): string {
  latin1(value);
  return value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/\r/g, ' ').replace(/\n/g, ' ');
}

function wrapText(value: string, maxCharacters: number): string[] {
  const lines: string[] = [];
  for (const paragraph of value.split('\n')) {
    if (!paragraph) {
      lines.push('');
      continue;
    }
    let remaining = paragraph;
    while (remaining.length > maxCharacters) {
      const slice = remaining.slice(0, maxCharacters);
      const space = slice.lastIndexOf(' ');
      const end = space > maxCharacters * 0.55 ? space : maxCharacters;
      lines.push(remaining.slice(0, end));
      remaining = remaining.slice(end).trimStart();
    }
    lines.push(remaining);
  }
  return lines;
}

function shapeCommands(shape: PdfRectangleOperation, pageHeight: number): string[] {
  const x = shape.x;
  const y = pageHeight - shape.y - shape.height;
  const width = shape.width;
  const height = shape.height;
  const fill = `${color(shape.color)} rg`;
  const stroke = shape.stroke ? `${color(shape.stroke)} RG ${shape.strokeWidth || 1} w` : '';
  const paint = shape.stroke ? 'B' : 'f';
  if (shape.kind === 'line') return [`${stroke} ${x} ${y + height} m ${x + width} ${y + height} l S`];
  if (shape.kind === 'ellipse') {
    const cx = x + width / 2;
    const cy = y + height / 2;
    const rx = width / 2;
    const ry = height / 2;
    const k = 0.5522848;
    const path = `${cx + rx} ${cy} m ${cx + rx} ${cy + k * ry} ${cx + k * rx} ${cy + ry} ${cx} ${cy + ry} c ${cx - k * rx} ${cy + ry} ${cx - rx} ${cy + k * ry} ${cx - rx} ${cy} c ${cx - rx} ${cy - k * ry} ${cx - k * rx} ${cy - ry} ${cx} ${cy - ry} c ${cx + k * rx} ${cy - ry} ${cx + rx} ${cy - k * ry} ${cx + rx} ${cy} c h`;
    return [`${fill} ${stroke} ${path} ${paint}`];
  }
  if (shape.kind === 'triangle') {
    const path = `${x + width / 2} ${y + height} m ${x + width} ${y} l ${x} ${y} l h`;
    return [`${fill} ${stroke} ${path} ${paint}`];
  }
  const path = `${x} ${y} ${width} ${height} re`;
  return [`${fill} ${stroke} ${path} ${paint}`];
}

function contentStream(page: SimplePdfPage): Uint8Array {
  const commands: string[] = [];
  if (page.background) commands.push(`${color(page.background)} rg 0 0 ${page.width} ${page.height} re f`);
  for (const rectangle of page.rectangles || []) commands.push(...shapeCommands(rectangle, page.height));
  for (const text of page.texts) {
    const font = text.bold ? 'F2' : 'F1';
    commands.push(`BT /${font} ${text.size} Tf ${color(text.color)} rg 1 0 0 1 ${text.x} ${page.height - text.y - text.size} Tm (${pdfString(text.text)}) Tj ET`);
  }
  return latin1(commands.join('\n'));
}

export function createSimplePdf(pages: SimplePdfPage[]): Uint8Array {
  if (pages.length === 0) throw new Error('A PDF requires at least one page.');
  const pageIds = pages.map((_, index) => 5 + index * 2);
  const contentIds = pages.map((_, index) => 6 + index * 2);
  const objects: Uint8Array[] = [
    ascii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'),
    ascii(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`),
    ascii('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n'),
    ascii('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n'),
  ];
  pages.forEach((page, index) => {
    const stream = contentStream(page);
    const pageObject = ascii(`${pageIds[index]} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.width} ${page.height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentIds[index]} 0 R >>\nendobj\n`);
    const contentObject = concat([
      ascii(`${contentIds[index]} 0 obj\n<< /Length ${stream.length} >>\nstream\n`),
      stream,
      ascii('\nendstream\nendobj\n'),
    ]);
    objects.push(pageObject, contentObject);
  });
  const header = ascii('%PDF-1.4\n');
  const offsets: number[] = [0];
  let offset = header.length;
  const bodyParts: Uint8Array[] = [header];
  for (const object of objects) {
    offsets.push(offset);
    bodyParts.push(object);
    offset += object.length;
  }
  const xrefOffset = offset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const objectOffset of offsets.slice(1)) xref += `${objectOffset.toString().padStart(10, '0')} 00000 n \n`;
  const trailer = ascii(`${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
  return concat([...bodyParts, trailer]);
}

interface LayoutLine {
  text: string;
  size: number;
  bold: boolean;
  color?: string;
  gapBefore?: number;
}

function paginateLines(lines: LayoutLine[], width = 612, height = 792): SimplePdfPage[] {
  const pages: SimplePdfPage[] = [];
  let texts: PdfTextOperation[] = [];
  let y = 72;
  const newPage = () => {
    if (texts.length > 0) pages.push({ width, height, background: '#FFFFFF', texts });
    texts = [];
    y = 72;
  };
  for (const line of lines) {
    const wrapped = wrapText(line.text, Math.max(20, Math.floor((width - 144) / (line.size * 0.52))));
    for (const text of wrapped) {
      const lineHeight = line.size * 1.45;
      y += line.gapBefore || 0;
      if (y + lineHeight > height - 72 && texts.length > 0) newPage();
      texts.push({ text, x: 72, y, size: line.size, bold: line.bold, color: line.color });
      y += lineHeight;
    }
  }
  if (texts.length > 0 || pages.length === 0) pages.push({ width, height, background: '#FFFFFF', texts });
  return pages;
}

export function createDocumentPdf(document: CreativeDocument): Uint8Array {
  const lines: LayoutLine[] = [
    { text: document.title || 'Untitled document', size: 26, bold: true, gapBefore: 0 },
    ...document.blocks.flatMap((block): LayoutLine[] => [
      {
        text: block.type === 'list' ? `- ${block.text}` : block.text,
        size: block.type === 'heading' ? 18 : 12,
        bold: block.type === 'heading',
        gapBefore: block.type === 'heading' ? 18 : 8,
      },
    ]),
  ];
  return createSimplePdf(paginateLines(lines));
}

export function createPresentationPdf(value: Presentation): Uint8Array {
  const slides = value.slides.length > 0 ? value.slides : [{ id: 'empty', title: value.title || 'Untitled presentation', body: '', layout: 'title' as const, background: '#F7F4EE', accent: '#5B4BDB' }];
  const pages: SimplePdfPage[] = slides.map((slide, index) => {
    const titleLines = wrapText(slide.title || `Slide ${index + 1}`, 42);
    const bodyLines = wrapText(slide.body, 72);
    const texts: PdfTextOperation[] = titleLines.map((text, lineIndex) => ({
      text,
      x: 60,
      y: 72 + lineIndex * 42,
      size: 32,
      bold: true,
      color: slide.accent,
    }));
    const bodyStart = 72 + titleLines.length * 42 + 36;
    bodyLines.forEach((text, lineIndex) => {
      texts.push({ text, x: 60, y: bodyStart + lineIndex * 30, size: 20, color: '#171715' });
    });
    return { width: 960, height: 540, background: slide.background, texts };
  });
  return createSimplePdf(pages);
}

export function createDesignPdf(document: DesignDocument): Uint8Array {
  const pages = document.pages.map((page): SimplePdfPage => {
    const scale = Math.min(1, 720 / Math.max(1, page.width, page.height));
    const rectangles: PdfRectangleOperation[] = [];
    const texts: PdfTextOperation[] = [];
    for (const element of page.elements) {
      if (!element.visible) continue;
      if (element.opacity !== 1 || element.rotation !== 0) throw new Error('Direct PDF export does not preserve opacity or rotation. Use Print / PDF for the complete canvas.');
      if (element.type === 'image') throw new Error('Direct PDF export does not embed raster images. Use Print / PDF for the complete canvas.');
      if (element.type === 'shape') {
        rectangles.push({
          x: element.x * scale,
          y: element.y * scale,
          width: element.width * scale,
          height: element.height * scale,
          color: element.shape === 'line' ? element.stroke : element.fill,
          kind: element.shape,
          stroke: element.strokeWidth > 0 || element.shape === 'line' ? element.stroke : undefined,
          strokeWidth: Math.max(1, element.strokeWidth * scale),
        });
        continue;
      }
      if (element.direction === 'rtl') throw new Error('Direct PDF export supports Latin-1 left-to-right text only. Use Print / PDF for RTL and Arabic.');
      const fontSize = Math.max(1, element.fontSize * scale);
      const maxCharacters = Math.max(1, Math.floor(element.width * scale / (fontSize * 0.52)));
      const lines = wrapText(element.text, maxCharacters);
      lines.forEach((line, index) => {
        const approximateWidth = Math.min(element.width * scale, line.length * fontSize * 0.52);
        const alignOffset = element.align === 'center' ? (element.width * scale - approximateWidth) / 2 : element.align === 'right' ? element.width * scale - approximateWidth : 0;
        texts.push({
          text: line,
          x: (element.x * scale) + alignOffset,
          y: element.y * scale + index * fontSize * element.lineHeight,
          size: fontSize,
          bold: element.fontWeight >= 600,
          color: element.color,
        });
      });
    }
    return {
      width: page.width * scale,
      height: page.height * scale,
      background: page.background,
      texts,
      rectangles,
    };
  });
  return createSimplePdf(pages);
}
