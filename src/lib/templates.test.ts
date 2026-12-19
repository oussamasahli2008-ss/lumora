import test from 'node:test';
import assert from 'node:assert/strict';
import { DESIGN_TEMPLATES, createTemplateDocument, validateDesignDocument } from './design';

test('every LUMORA template creates a valid editable document at its advertised dimensions', () => {
  assert.ok(DESIGN_TEMPLATES.length >= 12);
  for (const template of DESIGN_TEMPLATES) {
    const document = validateDesignDocument(createTemplateDocument(template.id));
    assert.equal(document.pages[0].width, template.width, template.id);
    assert.equal(document.pages[0].height, template.height, template.id);
    if (template.id === 'blank') {
      assert.equal(document.pages[0].elements.length, 0);
    } else {
      assert.ok(document.pages[0].elements.length >= 5, template.id);
      assert.ok(document.pages[0].elements.some((element) => element.type === 'text'), template.id);
      assert.ok(document.pages[0].elements.some((element) => element.type === 'shape'), template.id);
    }
  }
});

test('generic templates preserve editable line breaks and unique document IDs', () => {
  const first = createTemplateDocument('instagram-story');
  const second = createTemplateDocument('instagram-story');
  assert.notEqual(first.id, second.id);
  const headline = first.pages[0].elements.find((element) => element.name === 'Headline');
  assert.equal(headline?.type, 'text');
  if (headline?.type === 'text') assert.ok(headline.text.includes('\n'));
});
