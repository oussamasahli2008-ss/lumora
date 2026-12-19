import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCreativeDocument,
  createDocumentBlock,
  createPresentation,
  createWebsitePage,
  createWhiteboard,
  documentToHtml,
  documentToMarkdown,
  moveById,
  presentationToHtml,
  safeWebsiteHref,
  websiteToHtml,
  whiteboardToSvg,
} from './creative';

describe('creative workspace models and exporters', () => {
  it('creates editable documents and moves blocks without losing content', () => {
    const document = createCreativeDocument();
    const first = document.blocks[0];
    const second = document.blocks[1];
    const moved = moveById(document.blocks, first.id, 1);
    assert.deepEqual(moved.map((block) => block.id), [second.id, first.id]);
    assert.equal(moveById(document.blocks, first.id, -1), document.blocks);
    assert.equal(documentToMarkdown(document).includes('# Untitled document'), true);
    assert.equal(documentToHtml(document).includes('<h1>Untitled document</h1>'), true);
  });

  it('escapes document and presentation HTML content', () => {
    const document = createCreativeDocument();
    document.blocks = [createDocumentBlock('paragraph', '<script>alert(1)</script>')];
    assert.equal(documentToHtml(document).includes('<script>alert(1)</script>'), false);
    assert.equal(documentToHtml(document).includes('&lt;script&gt;'), true);

    const presentation = createPresentation();
    presentation.slides[0].title = '<Unsafe>';
    const html = presentationToHtml(presentation);
    assert.equal(html.includes('<Unsafe>'), false);
    assert.equal(html.includes('&lt;Unsafe&gt;'), true);
  });

  it('only exports safe website links', () => {
    assert.equal(safeWebsiteHref('https://example.com'), 'https://example.com');
    assert.equal(safeWebsiteHref('#features'), '#features');
    assert.equal(safeWebsiteHref('mailto:hello@example.com'), 'mailto:hello@example.com');
    assert.equal(safeWebsiteHref('javascript:alert(1)'), null);

    const page = createWebsitePage();
    page.sections[0].href = 'javascript:alert(1)';
    page.sections[0].buttonLabel = 'Unsafe action';
    const html = websiteToHtml(page);
    assert.equal(html.includes('Unsafe action'), false);
    assert.equal(html.includes('javascript:'), false);
  });

  it('exports whiteboard notes as escaped multiline SVG', () => {
    const board = createWhiteboard();
    board.notes.push({ id: 'note-1', text: 'First <line>\nSecond & line', x: 20, y: 30, color: '#d7ff6f' });
    const svg = whiteboardToSvg(board);
    assert.ok(svg.includes('First &lt;line&gt;'));
    assert.ok(svg.includes('Second &amp; line'));
    assert.ok(svg.includes('y="34"'));
    assert.ok(svg.includes('y="58"'));
    assert.ok(!svg.includes('<line>'));
  });
});
