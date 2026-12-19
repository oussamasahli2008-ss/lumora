import { useState } from 'react';
import { ChevronDown, ChevronUp, Download, Eye, FileJson, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  CreativeDocument,
  DocumentBlockType,
  createCreativeDocument,
  createDocumentBlock,
  documentToHtml,
  documentToMarkdown,
  moveById,
  touchCreative,
} from '../lib/creative';
import {
  CreativeLayout,
  CreativeViewProps,
  areaClass,
  downloadBytes,
  downloadText,
  fieldClass,
  printHtml,
  secondaryButtonClass,
  usePersistentState,
} from './creativeShared';
import { createDocx } from '../lib/officeExport';
import { createDocumentPdf } from '../lib/pdfExport';

export function DocumentView(props: CreativeViewProps) {
  const [document, setDocument] = usePersistentState<CreativeDocument>('lumora_document_v1', createCreativeDocument);
  const [preview, setPreview] = useState(false);
  const [pdfMessage, setPdfMessage] = useState('');
  const [exportError, setExportError] = useState('');

  const update = (updater: (current: CreativeDocument) => CreativeDocument) => {
    setDocument((current) => touchCreative(updater(current)));
  };
  const updateBlock = (id: string, patch: { text?: string; type?: DocumentBlockType }) => {
    update((current) => ({
      ...current,
      blocks: current.blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)),
    }));
  };
  const addBlock = (type: DocumentBlockType) => {
    update((current) => ({ ...current, blocks: [...current.blocks, createDocumentBlock(type)] }));
  };
  const exportMarkdown = () => downloadText(documentToMarkdown(document), 'text/markdown', `${document.title || 'document'}.md`);
  const exportHtml = () => downloadText(documentToHtml(document), 'text/html', `${document.title || 'document'}.html`);
  const exportDocx = () => downloadBytes(createDocx(document), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', `${document.title || 'document'}.docx`);
  const exportPdf = () => {
    setExportError('');
    setPdfMessage('');
    try {
      downloadBytes(createDocumentPdf(document), 'application/pdf', `${document.title || 'document'}.pdf`);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'PDF export failed.';
      if (!message.includes('Latin-1')) {
        setExportError(message);
        return;
      }
      try {
        printHtml(documentToHtml(document));
        setPdfMessage('Direct PDF does not embed this script. The browser print dialog is open; choose Save as PDF to preserve Arabic and other scripts.');
      } catch (printError) {
        setExportError(printError instanceof Error ? printError.message : 'The print view could not be opened.');
      }
    }
  };

  return (
    <CreativeLayout
      {...props}
      title={props.copy.nav.documents}
      actions={
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setPreview((value) => !value)} className={secondaryButtonClass}>
            {preview ? <Pencil className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {preview ? 'Edit' : 'Preview'}
          </button>
          <button type="button" onClick={exportMarkdown} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />Markdown</button>
          <button type="button" onClick={exportHtml} className={secondaryButtonClass}><FileJson className="h-3.5 w-3.5" />HTML</button>
          <button type="button" onClick={exportDocx} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />DOCX</button>
          <button type="button" onClick={exportPdf} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />PDF</button>
        </div>
      }
    >
      <aside className="hidden w-64 shrink-0 flex-col border-e border-line bg-sidebar md:flex">
        <div className="border-b border-line p-4">
          <label className="mb-2 block text-[11px] font-medium text-ink-muted">Document title</label>
          <input value={document.title} onChange={(event) => update((current) => ({ ...current, title: event.target.value }))} className={fieldClass} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <p className="mb-2 px-1 text-[11px] font-medium text-ink-muted">Blocks ({document.blocks.length})</p>
          <div className="space-y-1">
            {document.blocks.map((block, index) => (
              <div key={block.id} className="flex items-center gap-1 rounded-md px-1 hover:bg-hover">
                <button type="button" onClick={() => { setPreview(false); window.document.getElementById(`block-${block.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }} className="min-w-0 flex-1 truncate py-2 text-start text-[12px] text-ink-secondary">
                  {index + 1}. {block.type}: {block.text || 'Empty block'}
                </button>
                <button type="button" onClick={() => update((current) => ({ ...current, blocks: moveById(current.blocks, block.id, -1) }))} className="rounded p-1 text-ink-muted hover:text-ink" aria-label="Move block up"><ChevronUp className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => update((current) => ({ ...current, blocks: moveById(current.blocks, block.id, 1) }))} className="rounded p-1 text-ink-muted hover:text-ink" aria-label="Move block down"><ChevronDown className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1 border-t border-line p-3">
          <button type="button" onClick={() => addBlock('heading')} className={secondaryButtonClass}><Plus className="h-3.5 w-3.5" />Heading</button>
          <button type="button" onClick={() => addBlock('paragraph')} className={secondaryButtonClass}><Plus className="h-3.5 w-3.5" />Text</button>
          <button type="button" onClick={() => addBlock('list')} className={secondaryButtonClass}><Plus className="h-3.5 w-3.5" />List</button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto bg-subtle p-4 lg:p-8">
        <div className="mx-auto max-w-3xl">
          {pdfMessage && <div className="mb-4 rounded-lg border border-line bg-surface p-3 text-[12px] leading-relaxed text-ink-secondary">{pdfMessage}</div>}
          {exportError && <div className="mb-4 rounded-lg border border-status-err/30 bg-status-err-soft p-3 text-[12px] text-status-err">{exportError}</div>}
          {preview ? (
            <article dir="auto" className="rounded-xl border border-line bg-surface p-8 surface-shadow lg:p-12">
              <h1 className="font-display text-3xl font-bold text-ink">{document.title || 'Untitled document'}</h1>
              <div className="mt-8 space-y-5">
                {document.blocks.map((block) => {
                  if (block.type === 'heading') return <h2 key={block.id} className="text-2xl font-semibold text-ink">{block.text}</h2>;
                  if (block.type === 'list') return <ul key={block.id} className="list-disc space-y-2 pl-6 text-[15px] leading-relaxed text-ink-secondary"><li>{block.text}</li></ul>;
                  return <p key={block.id} className="text-[15px] leading-7 text-ink-secondary">{block.text}</p>;
                })}
              </div>
            </article>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-line bg-surface p-4">
                <label className="mb-2 block text-[11px] font-medium text-ink-muted md:hidden">Document title</label>
                <input value={document.title} onChange={(event) => update((current) => ({ ...current, title: event.target.value }))} className={fieldClass} />
                <div className="mt-3 flex flex-wrap gap-2 md:hidden">
                  <button type="button" onClick={() => addBlock('heading')} className={secondaryButtonClass}>Add heading</button>
                  <button type="button" onClick={() => addBlock('paragraph')} className={secondaryButtonClass}>Add text</button>
                  <button type="button" onClick={() => addBlock('list')} className={secondaryButtonClass}>Add list</button>
                </div>
              </div>
              {document.blocks.length === 0 && <div className="rounded-xl border border-dashed border-line p-10 text-center text-[13px] text-ink-muted">Add a heading, paragraph, or list block to begin.</div>}
              {document.blocks.map((block, index) => (
                <section id={`block-${block.id}`} key={block.id} className="rounded-xl border border-line bg-surface p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <select value={block.type} onChange={(event) => updateBlock(block.id, { type: event.target.value as DocumentBlockType })} className="h-8 rounded-md border border-line bg-canvas px-2 text-[12px] text-ink">
                      <option value="heading">Heading</option>
                      <option value="paragraph">Paragraph</option>
                      <option value="list">List item</option>
                    </select>
                    <span className="text-[11px] text-ink-muted">Block {index + 1}</span>
                    <div className="ms-auto flex gap-1">
                      <button type="button" onClick={() => update((current) => ({ ...current, blocks: moveById(current.blocks, block.id, -1) }))} className="rounded p-1.5 text-ink-muted hover:bg-hover hover:text-ink" aria-label="Move block up"><ChevronUp className="h-4 w-4" /></button>
                      <button type="button" onClick={() => update((current) => ({ ...current, blocks: moveById(current.blocks, block.id, 1) }))} className="rounded p-1.5 text-ink-muted hover:bg-hover hover:text-ink" aria-label="Move block down"><ChevronDown className="h-4 w-4" /></button>
                      <button type="button" onClick={() => update((current) => ({ ...current, blocks: current.blocks.filter((candidate) => candidate.id !== block.id) }))} className="rounded p-1.5 text-ink-muted hover:bg-status-err-soft hover:text-status-err" aria-label="Delete block"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                  <textarea id={`block-${block.id}`} dir="auto" value={block.text} onChange={(event) => updateBlock(block.id, { text: event.target.value })} rows={block.type === 'paragraph' ? 5 : 2} placeholder={block.type === 'heading' ? 'Section heading' : block.type === 'list' ? 'List item' : 'Write something…'} className={areaClass} />
                </section>
              ))}
              {document.blocks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => addBlock('heading')} className={secondaryButtonClass}><Plus className="h-3.5 w-3.5" />Heading</button>
                  <button type="button" onClick={() => addBlock('paragraph')} className={secondaryButtonClass}><Plus className="h-3.5 w-3.5" />Paragraph</button>
                  <button type="button" onClick={() => addBlock('list')} className={secondaryButtonClass}><Plus className="h-3.5 w-3.5" />List item</button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </CreativeLayout>
  );
}
