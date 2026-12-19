import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILT_IN_SKILLS,
  executeSkill,
  createSocialSizeDocument,
  resizeDesignDocument,
  validateSkillDefinition,
} from './skills';
import { addElementToPage, createBlankDocument, createTextElement } from './design';

function documentWithText() {
  const document = createBlankDocument('Skill test');
  return addElementToPage(
    document,
    document.pages[0].id,
    createTextElement({ text: 'Scale me', x: 100, y: 100, width: 400, height: 100, fontSize: 60 })
  );
}

describe('constrained skills engine', () => {
  it('validates definitions and rejects arbitrary operations', () => {
    assert.equal(validateSkillDefinition(BUILT_IN_SKILLS[0]).id, 'resize-artboard');
    assert.throws(() => validateSkillDefinition({ ...BUILT_IN_SKILLS[0], operation: 'execute-arbitrary-code' }), /not supported/);
    assert.throws(() => validateSkillDefinition({ ...BUILT_IN_SKILLS[0], parameters: { width: -1 } }), /width/);
  });

  it('resizes the artboard and scales editable layers', () => {
    const document = documentWithText();
    const resized = resizeDesignDocument(document, 540, 540);
    assert.equal(resized.pages[0].width, 540);
    assert.equal(resized.pages[0].height, 540);
    const text = resized.pages[0].elements[0];
    assert.equal(text.type, 'text');
    if (text.type === 'text') {
      assert.equal(text.x, 50);
      assert.equal(text.y, 50);
      assert.equal(text.fontSize, 30);
    }
  });

  it('creates a valid social size set', () => {
    const result = createSocialSizeDocument(documentWithText());
    assert.equal(result.pages.length, 3);
    assert.deepEqual(result.pages.map((page) => [page.width, page.height]), [[1080, 1080], [1080, 1920], [1600, 900]]);
    for (const page of result.pages) assert.ok(page.elements.length > 0);
    const executed = executeSkill(BUILT_IN_SKILLS[1], documentWithText());
    assert.equal(executed.document.pages.length, 3);
    assert.match(executed.summary, /3 editable social pages/);
  });
});
