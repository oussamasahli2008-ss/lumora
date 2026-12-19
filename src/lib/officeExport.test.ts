import test from 'node:test';
import assert from 'node:assert/strict';
import { createCreativeDocument, createDocumentBlock, createPresentation, Presentation } from './creative';
import { createDocx, createPptx, crc32, escapeXml, zipStore } from './officeExport';

const decoder = new TextDecoder();

function includesBytes(data: Uint8Array, value: string): boolean {
  return decoder.decode(data).includes(value);
}

test('ZIP writer emits a valid local header and standard CRC32', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const archive = zipStore([{ name: 'hello.txt', data: new TextEncoder().encode('hello') }]);
  assert.equal(archive[0], 0x50);
  assert.equal(archive[1], 0x4b);
  assert.equal(archive[2], 0x03);
  assert.equal(archive[3], 0x04);
  assert.ok(includesBytes(archive, 'hello.txt'));
  assert.ok(includesBytes(archive, 'hello'));
});

test('DOCX contains editable Word XML with escaped multilingual text', () => {
  const document = createCreativeDocument();
  document.title = 'تقرير & خطة';
  document.blocks = [createDocumentBlock('heading', 'مرحبا <LUMORA>'), createDocumentBlock('paragraph', 'سطر & نص')];
  const archive = createDocx(document);
  assert.ok(includesBytes(archive, 'word/document.xml'));
  assert.ok(includesBytes(archive, 'مرحبا &lt;LUMORA&gt;'));
  assert.ok(includesBytes(archive, 'سطر &amp; نص'));
  assert.ok(includesBytes(archive, 'word/styles.xml'));
  assert.equal(escapeXml('<&>'), '&lt;&amp;&gt;');
});

test('PPTX contains presentation relationships and one XML part per slide', () => {
  const presentation = createPresentation();
  presentation.title = 'Launch deck';
  presentation.slides = [
    { ...presentation.slides[0], title: 'First slide', body: 'Hello\nWorld' },
    { ...presentation.slides[0], id: 'slide-2', title: 'Second slide', body: 'Arabic: مرحبا' },
  ];
  const archive = createPptx(presentation);
  assert.ok(includesBytes(archive, 'ppt/presentation.xml'));
  assert.ok(includesBytes(archive, 'ppt/slides/slide1.xml'));
  assert.ok(includesBytes(archive, 'ppt/slides/slide2.xml'));
  assert.ok(includesBytes(archive, 'First slide'));
  assert.ok(includesBytes(archive, 'Arabic: مرحبا'));
  assert.ok(includesBytes(archive, 'ppt/theme/theme1.xml'));
});

test('PPTX handles an empty presentation without losing a slide', () => {
  const presentation: Presentation = { id: 'empty', title: 'Empty', slides: [], updatedAt: Date.now() };
  const archive = createPptx(presentation);
  assert.ok(includesBytes(archive, 'Untitled presentation'));
  assert.ok(includesBytes(archive, 'ppt/slides/slide1.xml'));
});
