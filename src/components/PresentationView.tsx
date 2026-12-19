import { useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Download, FileJson, Play, Plus, Trash2, X } from 'lucide-react';
import {
  Presentation,
  Slide,
  SlideLayout,
  createPresentation,
  createSlide,
  moveById,
  presentationToHtml,
  touchCreative,
} from '../lib/creative';
import { createId } from '../lib/conversations';
import {
  CreativeLayout,
  CreativeViewProps,
  areaClass,
  downloadBytes,
  downloadText,
  fieldClass,
  primaryButtonClass,
  printHtml,
  secondaryButtonClass,
  usePersistentState,
} from './creativeShared';
import { createPptx } from '../lib/officeExport';
import { createPresentationPdf } from '../lib/pdfExport';

function SlideCanvas({ slide }: { slide: Slide }) {
  return (
    <div dir="auto" className="flex aspect-video w-full flex-col justify-center overflow-hidden rounded-xl p-[7%]" style={{ background: slide.background }}>
      <div className="mb-[4%] h-1.5 w-16 rounded-full" style={{ background: slide.accent }} />
      <h2 className="font-display text-[clamp(1.5rem,4vw,3.5rem)] font-bold leading-tight" style={{ color: slide.accent }}>{slide.title || 'Untitled slide'}</h2>
      <p className="mt-[4%] max-w-3xl whitespace-pre-wrap text-[clamp(0.8rem,1.5vw,1.25rem)] leading-relaxed text-ink-secondary">{slide.body}</p>
    </div>
  );
}

export function PresentationView(props: CreativeViewProps) {
  const [presentation, setPresentation] = usePersistentState<Presentation>('lumora_presentation_v1', createPresentation);
  const [pdfMessage, setPdfMessage] = useState('');
  const [exportError, setExportError] = useState('');
  const [selectedSlideId, setSelectedSlideId] = useState(() => presentation.slides[0]?.id ?? '');
  const [presenting, setPresenting] = useState(false);
  const selectedSlide = presentation.slides.find((slide) => slide.id === selectedSlideId) ?? presentation.slides[0];
  const selectedIndex = selectedSlide ? presentation.slides.findIndex((slide) => slide.id === selectedSlide.id) : -1;

  const update = (updater: (current: Presentation) => Presentation) => setPresentation((current) => touchCreative(updater(current)));
  const updateSlide = (id: string, patch: Partial<Slide>) => {
    update((current) => ({ ...current, slides: current.slides.map((slide) => (slide.id === id ? { ...slide, ...patch } : slide)) }));
  };
  const addSlide = () => {
    const slide = createSlide(presentation.slides.length + 1);
    update((current) => ({ ...current, slides: [...current.slides, slide] }));
    setSelectedSlideId(slide.id);
  };
  const duplicateSlide = () => {
    if (!selectedSlide) return;
    const copy: Slide = { ...selectedSlide, id: createId('slide'), title: `${selectedSlide.title} copy` };
    update((current) => {
      const index = current.slides.findIndex((slide) => slide.id === selectedSlide.id);
      const slides = [...current.slides];
      slides.splice(index + 1, 0, copy);
      return { ...current, slides };
    });
    setSelectedSlideId(copy.id);
  };
  const deleteSlide = () => {
    if (!selectedSlide || presentation.slides.length <= 1) return;
    update((current) => ({ ...current, slides: current.slides.filter((slide) => slide.id !== selectedSlide.id) }));
    setSelectedSlideId(presentation.slides.find((slide) => slide.id !== selectedSlide.id)?.id ?? '');
  };
  const goTo = (index: number) => {
    const slide = presentation.slides[(index + presentation.slides.length) % presentation.slides.length];
    if (slide) setSelectedSlideId(slide.id);
  };

  const exportHtml = () => downloadText(presentationToHtml(presentation), 'text/html', `${presentation.title || 'presentation'}.html`);
  const exportJson = () => downloadText(JSON.stringify(presentation, null, 2), 'application/json', `${presentation.title || 'presentation'}.json`);
  const exportPptx = () => downloadBytes(createPptx(presentation), 'application/vnd.openxmlformats-officedocument.presentationml.presentation', `${presentation.title || 'presentation'}.pptx`);
  const exportPdf = () => {
    setExportError('');
    setPdfMessage('');
    try {
      downloadBytes(createPresentationPdf(presentation), 'application/pdf', `${presentation.title || 'presentation'}.pdf`);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'PDF export failed.';
      if (!message.includes('Latin-1')) {
        setExportError(message);
        return;
      }
      try {
        printHtml(presentationToHtml(presentation));
        setPdfMessage('Direct PDF does not embed this script. The browser print dialog is open; choose Save as PDF to preserve Arabic and other scripts.');
      } catch (printError) {
        setExportError(printError instanceof Error ? printError.message : 'The print view could not be opened.');
      }
    }
  };

  return (
    <CreativeLayout
      {...props}
      title={props.copy.nav.presentations}
      actions={
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={addSlide} className={secondaryButtonClass}><Plus className="h-3.5 w-3.5" />Add slide</button>
          <button type="button" onClick={() => setPresenting(true)} disabled={!selectedSlide} className={primaryButtonClass}><Play className="h-3.5 w-3.5" />Present</button>
          <button type="button" onClick={exportHtml} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />HTML</button>
          <button type="button" onClick={exportJson} className={secondaryButtonClass}><FileJson className="h-3.5 w-3.5" />JSON</button>
          <button type="button" onClick={exportPptx} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />PPTX</button>
          <button type="button" onClick={exportPdf} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />PDF</button>
        </div>
      }
    >
      <aside className="hidden w-60 shrink-0 flex-col border-e border-line bg-sidebar md:flex">
        <div className="border-b border-line p-3">
          <input value={presentation.title} onChange={(event) => update((current) => ({ ...current, title: event.target.value }))} className={fieldClass} aria-label="Presentation title" />
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
          {presentation.slides.map((slide, index) => (
            <button key={slide.id} type="button" onClick={() => setSelectedSlideId(slide.id)} className={`w-full rounded-lg border p-2 text-start ${selectedSlide?.id === slide.id ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:bg-hover'}`}>
              <div className="mb-2 flex aspect-video items-center justify-center rounded" style={{ background: slide.background }}><span className="h-1 w-8 rounded-full" style={{ background: slide.accent }} /></div>
              <div className="flex items-center justify-between gap-2"><span className="truncate text-[12px] font-medium text-ink">{index + 1}. {slide.title || 'Untitled slide'}</span><span className="text-[10px] text-ink-muted">{slide.layout}</span></div>
            </button>
          ))}
          <button type="button" onClick={addSlide} className={`${secondaryButtonClass} w-full`}><Plus className="h-3.5 w-3.5" />Add slide</button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto bg-subtle p-4 lg:p-8">
        {pdfMessage && <div className="mx-auto mb-4 max-w-5xl rounded-lg border border-line bg-surface p-3 text-[12px] leading-relaxed text-ink-secondary">{pdfMessage}</div>}
        {exportError && <div className="mx-auto mb-4 max-w-5xl rounded-lg border border-status-err/30 bg-status-err-soft p-3 text-[12px] text-status-err">{exportError}</div>}
        {selectedSlide ? (
          <div className="mx-auto max-w-5xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input value={presentation.title} onChange={(event) => update((current) => ({ ...current, title: event.target.value }))} className={`${fieldClass} max-w-sm md:hidden`} aria-label="Presentation title" />
              <div className="flex gap-1.5">
                <button type="button" onClick={duplicateSlide} className={secondaryButtonClass}><Copy className="h-3.5 w-3.5" />Duplicate</button>
                <button type="button" onClick={deleteSlide} disabled={presentation.slides.length <= 1} className={secondaryButtonClass}><Trash2 className="h-3.5 w-3.5" />Delete</button>
              </div>
            </div>
            <SlideCanvas slide={selectedSlide} />
            <section className="grid gap-4 rounded-xl border border-line bg-surface p-4 lg:grid-cols-[minmax(0,1fr)_240px]">
              <div className="space-y-3">
                <label className="block space-y-1.5"><span className="text-[11px] font-medium text-ink-muted">Slide title</span><input value={selectedSlide.title} onChange={(event) => updateSlide(selectedSlide.id, { title: event.target.value })} className={fieldClass} /></label>
                <label className="block space-y-1.5"><span className="text-[11px] font-medium text-ink-muted">Content</span><textarea dir="auto" value={selectedSlide.body} onChange={(event) => updateSlide(selectedSlide.id, { body: event.target.value })} rows={5} className={areaClass} /></label>
              </div>
              <div className="space-y-3">
                <label className="block space-y-1.5"><span className="text-[11px] font-medium text-ink-muted">Layout</span><select value={selectedSlide.layout} onChange={(event) => updateSlide(selectedSlide.id, { layout: event.target.value as SlideLayout })} className={fieldClass}><option value="title">Title</option><option value="content">Content</option><option value="quote">Quote</option></select></label>
                <label className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">Background<input type="color" value={selectedSlide.background} onChange={(event) => updateSlide(selectedSlide.id, { background: event.target.value })} className="h-8 w-10 rounded border border-line bg-canvas p-0.5" /></label>
                <label className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">Accent<input type="color" value={selectedSlide.accent} onChange={(event) => updateSlide(selectedSlide.id, { accent: event.target.value })} className="h-8 w-10 rounded border border-line bg-canvas p-0.5" /></label>
                <div className="grid grid-cols-2 gap-1">
                  <button type="button" onClick={() => update((current) => ({ ...current, slides: moveById(current.slides, selectedSlide.id, -1) }))} className={secondaryButtonClass}><ChevronLeft className="h-3.5 w-3.5" />Earlier</button>
                  <button type="button" onClick={() => update((current) => ({ ...current, slides: moveById(current.slides, selectedSlide.id, 1) }))} className={secondaryButtonClass}>Later<ChevronRight className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            </section>
          </div>
        ) : <div className="p-10 text-center text-[13px] text-ink-muted">Add a slide to begin.</div>}
      </main>

      {presenting && selectedSlide && (
        <div className="fixed inset-0 z-50 flex flex-col bg-ink p-4 text-canvas">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12px] opacity-70">{selectedIndex + 1} / {presentation.slides.length}</span>
            <button type="button" onClick={() => setPresenting(false)} className="rounded-md p-2 hover:bg-white/10" aria-label="Close presenter mode"><X className="h-5 w-5" /></button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center py-4"><div className="max-h-full w-full max-w-6xl overflow-auto rounded-xl"><SlideCanvas slide={selectedSlide} /></div></div>
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => goTo(selectedIndex - 1)} className="inline-flex h-9 items-center gap-2 rounded-md border border-white/20 px-4 text-[12px] hover:bg-white/10"><ChevronLeft className="h-4 w-4" />Previous</button>
            <button type="button" onClick={() => goTo(selectedIndex + 1)} className="inline-flex h-9 items-center gap-2 rounded-md border border-white/20 px-4 text-[12px] hover:bg-white/10">Next<ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      )}
    </CreativeLayout>
  );
}
