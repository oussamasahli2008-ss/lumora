import test from 'node:test';
import assert from 'node:assert/strict';
import { createCreativeDocument, createDocumentBlock, createPresentation } from './creative';
import { createBlankDocument, createImageElement, createShapeElement, createTextElement } from './design';
import { createDesignPdf, createDocumentPdf, createPresentationPdf, createSimplePdf } from './pdfExport';

const decoder = new TextDecoder();

function text(data: Uint8Array): string {
  return decoder.decode(data);
}

test('PDF writer emits pages, fonts, text, and a valid trailer', () => {
  const document = createCreativeDocument();
  document.title = 'LUMORA report';
  document.blocks = [createDocumentBlock('heading', 'Overview'), createDocumentBlock('paragraph', 'A (quoted) \\ test')];
  const pdf = text(createDocumentPdf(document));
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.ok(pdf.includes('/Type /Pages'));
  assert.ok(pdf.includes('/Count 1'));
  assert.ok(pdf.includes('/BaseFont /Helvetica'));
  assert.ok(pdf.includes('LUMORA report'));
  assert.ok(pdf.includes('A \\(quoted\\) \\\\ test'));
  assert.ok(pdf.trimEnd().endsWith('%%EOF'));
});

test('document PDF paginates long content', () => {
  const document = createCreativeDocument();
  document.blocks = Array.from({ length: 100 }, (_, index) => createDocumentBlock('paragraph', `Line ${index} ${'content '.repeat(20)}`));
  const pdf = text(createDocumentPdf(document));
  const count = Number(pdf.match(/\/Count (\d+)/)?.[1] || 0);
  assert.ok(count > 1);
});

test('presentation PDF creates one landscape page per slide', () => {
  const presentation = createPresentation();
  presentation.slides = [
    { ...presentation.slides[0], title: 'First', body: 'Hello' },
    { ...presentation.slides[0], id: 'second', title: 'Second', body: 'World' },
  ];
  const pdf = text(createPresentationPdf(presentation));
  assert.ok(pdf.includes('/Count 2'));
  assert.ok(pdf.includes('/MediaBox [0 0 960 540]'));
  assert.ok(pdf.includes('First'));
  assert.ok(pdf.includes('Second'));
});

test('design PDF preserves vector shapes and Latin text', () => {
  const document = createBlankDocument('Vector design');
  document.pages[0].elements = [
    createTextElement({ text: 'Hello design', x: 20, y: 30, width: 400, height: 80 }),
    createShapeElement({ shape: 'rectangle', x: 20, y: 150, width: 200, height: 100 }),
  ];
  const pdf = text(createDesignPdf(document));
  assert.ok(pdf.includes('/Count 1'));
  assert.ok(pdf.includes('Hello design'));
  assert.ok(pdf.includes(' re B') || pdf.includes(' re f'));
});

test('design PDF refuses images and RTL instead of dropping content', () => {
  const imageDocument = createBlankDocument('Image design');
  imageDocument.pages[0].elements = [createImageElement({ src: 'data:image/png;base64,AA==' })];
  assert.throws(() => createDesignPdf(imageDocument), /raster images/);
  const rtlDocument = createBlankDocument('RTL design');
  rtlDocument.pages[0].elements = [createTextElement({ text: 'مرحبا', direction: 'rtl' })];
  assert.throws(() => createDesignPdf(rtlDocument), /RTL/);
});

test('PDF refuses unsupported scripts instead of silently losing text', () => {
  const document = createCreativeDocument();
  document.blocks = [createDocumentBlock('paragraph', 'مرحبا')];
  assert.throws(() => createDocumentPdf(document), /Latin-1.*Print \/ PDF/);
  assert.throws(() => createSimplePdf([]), /at least one page/);
});
