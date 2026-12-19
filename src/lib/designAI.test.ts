import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DESIGN_FORMAT_DIMENSIONS,
  DesignGenerationPlan,
  createGeneratedDesignDocument,
  parseDesignGenerationPlan,
} from './designAI';
import { validateDesignDocument } from './design';

const validPlan: DesignGenerationPlan = {
  name: 'Luxury perfume launch',
  format: 'portrait',
  layout: 'bold',
  direction: 'rtl',
  headline: 'أبدع الفخامة.',
  body: 'حملة editable للعلامة.',
  cta: 'ابدأ الآن',
  colors: {
    background: '#171715',
    surface: '#173f3b',
    accent: '#d7ff6f',
    text: '#f7f4ee',
  },
};

describe('AI design planning', () => {
  it('parses fenced JSON and applies safe defaults', () => {
    const plan = parseDesignGenerationPlan(`\`\`\`json\n${JSON.stringify(validPlan)}\n\`\`\``);
    assert.equal(plan.name, validPlan.name);
    assert.equal(plan.format, 'portrait');
    assert.equal(plan.direction, 'rtl');
    assert.equal(plan.colors.accent, '#d7ff6f');

    const withDefaults = parseDesignGenerationPlan({
      ...validPlan,
      format: undefined,
      layout: undefined,
      direction: undefined,
      body: undefined,
      cta: undefined,
    });
    assert.equal(withDefaults.format, 'square');
    assert.equal(withDefaults.layout, 'bold');
    assert.equal(withDefaults.direction, 'auto');
    assert.equal(withDefaults.body, '');
    assert.equal(withDefaults.cta, 'Create');
  });

  it('rejects malformed JSON, invalid options, and unsafe colors', () => {
    assert.throws(() => parseDesignGenerationPlan('not json'), /JSON object/);
    assert.throws(() => parseDesignGenerationPlan({ ...validPlan, format: 'huge' }), /Invalid design plan option/);
    assert.throws(
      () => parseDesignGenerationPlan({ ...validPlan, colors: { ...validPlan.colors, accent: 'javascript:alert(1)' } }),
      /hex color/
    );
    assert.throws(() => parseDesignGenerationPlan({ ...validPlan, headline: '' }), /Headline/);
  });

  it('renders validated editable documents for every layout and format', () => {
    for (const layout of ['bold', 'editorial', 'minimal'] as const) {
      for (const format of Object.keys(DESIGN_FORMAT_DIMENSIONS) as Array<keyof typeof DESIGN_FORMAT_DIMENSIONS>) {
        const document = createGeneratedDesignDocument({ ...validPlan, layout, format, direction: 'ltr' });
        assert.doesNotThrow(() => validateDesignDocument(document));
        assert.equal(document.pages[0].width, DESIGN_FORMAT_DIMENSIONS[format].width);
        assert.equal(document.pages[0].height, DESIGN_FORMAT_DIMENSIONS[format].height);
        assert.ok(document.pages[0].elements.some((element) => element.type === 'text'));
        assert.ok(document.pages[0].elements.some((element) => element.type === 'shape'));
      }
    }
  });

  it('preserves RTL text direction in generated layers', () => {
    const document = createGeneratedDesignDocument(validPlan);
    const headline = document.pages[0].elements.find((element) => element.name === 'Headline');
    assert.equal(headline?.type, 'text');
    if (headline?.type === 'text') {
      assert.equal(headline.direction, 'rtl');
      assert.equal(headline.align, 'right');
      assert.equal(headline.fontFamily, 'IBM Plex Sans Arabic');
    }
  });
});
