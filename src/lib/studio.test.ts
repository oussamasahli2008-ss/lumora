import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODELS,
  filterModels,
  getModelById,
  isValidModelId,
  resolveThinkingLevel,
} from './models';
import {
  detectTextDirection,
  parseMarkdownBlocks,
  sanitizeUrl,
  tokenizeInlineMarkdown,
} from './markdown';
import {
  buildExportPayload,
  createEmptyConversation,
  deriveConversationTitle,
  filterConversations,
  groupConversationsByDate,
} from './conversations';

test('model catalog validates IDs and resolves thinking levels safely', () => {
  assert.equal(isValidModelId('gemini-helium'), true);
  assert.equal(isValidModelId('unknown-model'), false);
  assert.equal(getModelById('missing').id, 'gemini-helium');

  // gemini-4-hydrogen does not support 'minimal'
  assert.equal(resolveThinkingLevel('gemini-4-hydrogen', 'minimal'), 'high');
  assert.equal(resolveThinkingLevel('gemini-4-hydrogen', 'medium'), 'medium');
  assert.equal(resolveThinkingLevel('gemini-3.5-flash-lite', 'high'), 'minimal');
  assert.equal(resolveThinkingLevel('gemini-helium', 'low'), 'low');
});

test('filterModels filters by focus and search query across English and Arabic', () => {
  assert.equal(filterModels(MODELS, 'all', '').length, 3);
  assert.equal(filterModels(MODELS, 'reasoning', '').length, 1);
  assert.equal(filterModels(MODELS, 'all', 'ترجمة').length, 1);
  assert.equal(filterModels(MODELS, 'fast', 'quick').length, 1);
});

test('parseMarkdownBlocks parses headings, code blocks, lists, and tables', () => {
  const sample = `### Summary

Intro with **bold** text.

\`\`\`ts
const x = 1;
\`\`\`

| Key | Value |
| --- | --- |
| A | 10 |
| B | 20 |

- First
- Second`;

  const blocks = parseMarkdownBlocks(sample);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'code');
  if (blocks[2].type === 'code') {
    assert.equal(blocks[2].language, 'ts');
    assert.equal(blocks[2].code, 'const x = 1;');
  }
  assert.equal(blocks[3].type, 'table');
  if (blocks[3].type === 'table') {
    assert.deepEqual(blocks[3].data.headers, ['Key', 'Value']);
    assert.equal(blocks[3].data.rows.length, 2);
  }
  assert.equal(blocks[4].type, 'ul');
});

test('inline tokenizer and URL sanitizer strip unsafe links', () => {
  assert.equal(sanitizeUrl('https://example.com/docs'), 'https://example.com/docs');
  assert.equal(sanitizeUrl('javascript:alert(1)'), null);

  const tokens = tokenizeInlineMarkdown('Use `code` and [safe](https://example.com) and [bad](javascript:alert(1))');
  assert.equal(tokens.some((t) => t.type === 'code' && t.value === 'code'), true);
  assert.equal(tokens.some((t) => t.type === 'link' && t.href === 'https://example.com/'), true);
  assert.equal(tokens.some((t) => t.type === 'link' && t.label === 'bad'), false);
});

test('detectTextDirection detects Arabic vs English paragraphs', () => {
  assert.equal(detectTextDirection('هذه مراجعة لنظام التصميم'), 'rtl');
  assert.equal(detectTextDirection('This is a clean API review'), 'ltr');
  assert.equal(detectTextDirection('استخدم React مع TypeScript لبناء الواجهة'), 'rtl');
});

test('conversation helpers derive titles, group by date, filter, and export cleanly', () => {
  const shortTitle = deriveConversationTitle('Compare two schemas');
  assert.equal(shortTitle, 'Compare two schemas');

  const longTitle = deriveConversationTitle(
    'This is a long prompt describing how our team handles bilingual customer notifications across multiple regions'
  );
  assert.equal(longTitle.endsWith('…'), true);
  assert.ok(longTitle.length <= 56);

  const fixedNow = new Date(2026, 11, 19, 15, 0, 0).getTime();
  const cToday = { ...createEmptyConversation({ title: 'Today note' }), updatedAt: fixedNow - 1000 };
  const cYesterday = {
    ...createEmptyConversation({ title: 'Yesterday note' }),
    updatedAt: fixedNow - 24 * 60 * 60 * 1000,
  };
  const cEarlier = {
    ...createEmptyConversation({ title: 'Older note' }),
    updatedAt: fixedNow - 14 * 24 * 60 * 60 * 1000,
  };

  const groups = groupConversationsByDate([cEarlier, cToday, cYesterday], fixedNow);
  assert.deepEqual(
    groups.map((g) => g.key),
    ['today', 'yesterday', 'earlier']
  );

  assert.equal(filterConversations([cToday, cYesterday], 'yesterday').length, 1);

  const json = buildExportPayload([cToday], []);
  const parsed = JSON.parse(json);
  assert.equal(parsed.application, 'LUMORA');
  assert.equal(parsed.conversations.length, 1);
});
