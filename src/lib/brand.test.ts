import test from 'node:test';
import assert from 'node:assert/strict';
import { applyBrandKit, createBrandKit, normalizeBrandKit } from './brand';
import { createBlankDocument, createImageElement, createShapeElement, createTextElement } from './design';

test('brand kits normalize colors and reject unsafe logo sources', () => {
  const kit = createBrandKit({ name: 'Acme', primaryColor: 'not-a-color', logoDataUrl: 'https://example.com/logo.png' });
  assert.equal(kit.name, 'Acme');
  assert.match(kit.primaryColor, /^#[\da-f]{6}$/i);
  assert.equal(kit.logoDataUrl, '');
  assert.equal(normalizeBrandKit({ name: '' }), null);
});

test('applying a brand kit updates editable pages and inserts a logo once', () => {
  const document = createBlankDocument('Branded document');
  document.pages[0].elements = [createTextElement({ text: 'Hello', color: '#000000' }), createShapeElement({ fill: '#000000' })];
  document.pages.push({ ...document.pages[0], id: 'page-2', elements: [] });
  const kit = createBrandKit({
    name: 'Acme',
    primaryColor: '#112233',
    secondaryColor: '#445566',
    backgroundColor: '#FEFEFE',
    textColor: '#101010',
    fontFamily: 'Arial',
    logoDataUrl: 'data:image/png;base64,AA==',
  });
  const branded = applyBrandKit(document, kit);
  assert.equal(branded.pages[0].background, '#FEFEFE');
  assert.equal(branded.pages[0].elements[0].type, 'image');
  const text = branded.pages[0].elements.find((element) => element.type === 'text');
  assert.equal(text?.type === 'text' ? text.fontFamily : '', 'Arial');
  assert.equal(text?.type === 'text' ? text.color : '', '#101010');
  const shape = branded.pages[0].elements.find((element) => element.type === 'shape');
  assert.equal(shape?.type === 'shape' ? shape.fill : '', '#112233');
  assert.equal(branded.pages[1].elements.some((element) => element.name === 'Brand logo'), false);
});
