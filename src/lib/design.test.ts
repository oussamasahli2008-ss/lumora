import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DESIGN_DOCUMENT_VERSION,
  addElementToPage,
  addPage,
  createImageElement,
  createShapeElement,
  createTemplateDocument,
  createTextElement,
  documentToSvg,
  duplicateElementInPage,
  duplicatePage,
  moveElementLayer,
  parseDesignDocument,
  removeElementFromPage,
  removePage,
  serializeDesignDocument,
  updateElementInPage,
  validateDesignDocument,
} from './design';

describe('LUMORA design document model', () => {
  it('creates editable versioned templates with pages and layers', () => {
    const document = createTemplateDocument('social-post');
    assert.equal(document.version, DESIGN_DOCUMENT_VERSION);
    assert.equal(document.pages.length, 1);
    assert.ok(document.pages[0].elements.length >= 5);
    assert.ok(document.pages[0].elements.some((element) => element.type === 'text'));
    assert.ok(document.pages[0].elements.some((element) => element.type === 'shape'));

    const arabic = createTemplateDocument('arabic-poster');
    const headline = arabic.pages[0].elements.find((element) => element.name === 'Arabic headline');
    assert.equal(headline?.type, 'text');
    if (headline?.type === 'text') assert.equal(headline.direction, 'rtl');
  });

  it('updates, duplicates, reorders, and removes layers immutably', () => {
    const original = createTemplateDocument('blank');
    const page = original.pages[0];
    const text = createTextElement({ id: 'text_test', text: 'Hello', x: 10, y: 20 });
    const shape = createShapeElement({ id: 'shape_test', shape: 'rectangle' });
    const withText = addElementToPage(original, page.id, text);
    const withBoth = addElementToPage(withText, page.id, shape);

    assert.equal(original.pages[0].elements.length, 0);
    assert.equal(withBoth.pages[0].elements.length, 2);

    const updated = updateElementInPage(withBoth, page.id, text.id, { x: 42, text: 'Updated' });
    const textLayer = updated.pages[0].elements.find((element) => element.id === text.id);
    assert.equal(textLayer?.type, 'text');
    if (textLayer?.type === 'text') {
      assert.equal(textLayer.x, 42);
      assert.equal(textLayer.text, 'Updated');
    }

    const duplicated = duplicateElementInPage(updated, page.id, text.id);
    assert.equal(duplicated.pages[0].elements.length, 3);
    assert.notEqual(duplicated.pages[0].elements[1].id, text.id);

    const reordered = moveElementLayer(duplicated, page.id, text.id, 'front');
    assert.equal(reordered.pages[0].elements.at(-1)?.id, text.id);

    const removed = removeElementFromPage(reordered, page.id, shape.id);
    assert.equal(removed.pages[0].elements.some((element) => element.id === shape.id), false);
  });

  it('supports page duplication, addition, and safe removal', () => {
    const original = createTemplateDocument('presentation');
    const duplicated = duplicatePage(original, original.pages[0].id);
    assert.equal(duplicated.pages.length, 2);
    assert.notEqual(duplicated.pages[0].id, duplicated.pages[1].id);
    assert.notEqual(duplicated.pages[0].elements[0].id, duplicated.pages[1].elements[0].id);

    const withPage = addPage(duplicated);
    assert.equal(withPage.pages.length, 3);
    const removed = removePage(withPage, withPage.pages[1].id);
    assert.equal(removed.pages.length, 2);
    const onlyOne = removePage(removed, removed.pages[0].id);
    const stillOne = removePage(onlyOne, onlyOne.pages[0].id);
    assert.equal(stillOne.pages.length, 1);
  });

  it('round-trips JSON and rejects malformed or unsafe documents', () => {
    const document = createTemplateDocument('social-post');
    const restored = parseDesignDocument(serializeDesignDocument(document));
    assert.deepEqual(restored, document);
    assert.throws(() => parseDesignDocument('{not json'), /valid JSON/);
    assert.throws(() => validateDesignDocument({ ...document, version: 99 }), /Unsupported/);

    const blank = createTemplateDocument('blank');
    const unsafe = addElementToPage(
      blank,
      blank.pages[0].id,
      createImageElement({ src: 'javascript:alert(1)' })
    );
    assert.throws(() => serializeDesignDocument(unsafe), /safe URL/);
  });

  it('exports escaped, standalone SVG for the current page', () => {
    const document = createTemplateDocument('blank');
    const page = document.pages[0];
    const withText = addElementToPage(
      document,
      page.id,
      createTextElement({ text: 'Hello <LUMORA> & friends', color: '#171715' })
    );
    const svg = documentToSvg(withText, page.id);
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(svg.includes('Hello &lt;LUMORA&gt; &amp; friends'));
    assert.ok(svg.includes('<text'));
    assert.ok(!svg.includes('<LUMORA>'));
  });
});
