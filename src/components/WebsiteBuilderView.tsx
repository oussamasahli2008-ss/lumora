import { useState } from 'react';
import { Download, FileJson, Monitor, Plus, Smartphone, Tablet, Trash2 } from 'lucide-react';
import {
  WebsitePage,
  WebsiteSection,
  WebsiteSectionType,
  createWebsitePage,
  createWebsiteSection,
  moveById,
  safeWebsiteHref,
  touchCreative,
  websiteToHtml,
} from '../lib/creative';
import {
  CreativeLayout,
  CreativeViewProps,
  areaClass,
  downloadText,
  fieldClass,
  secondaryButtonClass,
  usePersistentState,
} from './creativeShared';

type Device = 'desktop' | 'tablet' | 'mobile';

export function WebsiteBuilderView(props: CreativeViewProps) {
  const [page, setPage] = usePersistentState<WebsitePage>('lumora_website_v1', createWebsitePage);
  const [selectedId, setSelectedId] = useState(() => page.sections[0]?.id ?? '');
  const [device, setDevice] = useState<Device>('desktop');
  const selectedSection = page.sections.find((section) => section.id === selectedId) ?? page.sections[0];

  const update = (updater: (current: WebsitePage) => WebsitePage) => setPage((current) => touchCreative(updater(current)));
  const updateSection = (id: string, patch: Partial<WebsiteSection>) => {
    update((current) => ({ ...current, sections: current.sections.map((section) => (section.id === id ? { ...section, ...patch } : section)) }));
  };
  const addSection = (type: WebsiteSectionType) => {
    const section = createWebsiteSection(type, page.sections.length + 1);
    update((current) => ({ ...current, sections: [...current.sections, section] }));
    setSelectedId(section.id);
  };
  const deleteSection = () => {
    if (!selectedSection || page.sections.length <= 1) return;
    update((current) => ({ ...current, sections: current.sections.filter((section) => section.id !== selectedSection.id) }));
    setSelectedId(page.sections.find((section) => section.id !== selectedSection.id)?.id ?? '');
  };
  const previewWidth = device === 'mobile' ? 'max-w-sm' : device === 'tablet' ? 'max-w-2xl' : 'max-w-5xl';

  return (
    <CreativeLayout
      {...props}
      title={props.copy.nav.websites}
      actions={
        <div className="flex items-center gap-1.5">
          <div className="flex rounded-md border border-line bg-surface p-0.5">
            {([['desktop', Monitor], ['tablet', Tablet], ['mobile', Smartphone]] as const).map(([id, Icon]) => (
              <button key={id} type="button" onClick={() => setDevice(id)} className={`rounded p-1.5 ${device === id ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:text-ink'}`} aria-label={`${id} preview`}><Icon className="h-3.5 w-3.5" /></button>
            ))}
          </div>
          <button type="button" onClick={() => downloadText(websiteToHtml(page), 'text/html', `${page.title || 'website'}.html`)} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />HTML</button>
          <button type="button" onClick={() => downloadText(JSON.stringify(page, null, 2), 'application/json', `${page.title || 'website'}.json`)} className={secondaryButtonClass}><FileJson className="h-3.5 w-3.5" />JSON</button>
        </div>
      }
    >
      <aside className="flex w-64 shrink-0 flex-col border-e border-line bg-sidebar">
        <div className="border-b border-line p-3">
          <input value={page.title} onChange={(event) => update((current) => ({ ...current, title: event.target.value }))} className={fieldClass} aria-label="Website title" />
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
          {page.sections.map((section, index) => (
            <button key={section.id} type="button" onClick={() => setSelectedId(section.id)} className={`flex w-full items-center gap-2 rounded-md p-2 text-start ${selectedSection?.id === section.id ? 'bg-accent-soft' : 'hover:bg-hover'}`}>
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface font-mono text-[10px] text-ink-muted">{index + 1}</span>
              <span className="min-w-0"><span className="block truncate text-[12px] font-medium text-ink">{section.title || 'Untitled section'}</span><span className="text-[10px] uppercase text-ink-muted">{section.type}</span></span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1 border-t border-line p-3">
          <button type="button" onClick={() => addSection('hero')} className={secondaryButtonClass}><Plus className="h-3.5 w-3.5" />Hero</button>
          <button type="button" onClick={() => addSection('features')} className={secondaryButtonClass}><Plus className="h-3.5 w-3.5" />Features</button>
          <button type="button" onClick={() => addSection('contact')} className={secondaryButtonClass}><Plus className="h-3.5 w-3.5" />Contact</button>
        </div>
      </aside>

      <main className="min-w-[520px] flex-1 overflow-y-auto bg-subtle p-4 lg:p-6">
        <div className="mx-auto max-w-6xl space-y-5">
          <div className="overflow-hidden rounded-xl border border-line bg-surface surface-shadow">
            <div className={`mx-auto transition-[max-width] ${previewWidth}`}>
              <div className="border-b border-line bg-canvas px-4 py-2 text-[11px] text-ink-muted">{page.title || 'Untitled website'} · {device} preview</div>
              {page.sections.map((section) => {
                const href = safeWebsiteHref(section.href);
                return (
                  <section key={section.id} dir="auto" className="border-b border-line p-6 last:border-b-0 lg:p-10">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: '#5b4bdb' }}>{section.type}</p>
                    <h2 className="font-display text-2xl font-bold leading-tight text-ink lg:text-4xl">{section.title || 'Untitled section'}</h2>
                    <p className="mt-3 max-w-2xl whitespace-pre-wrap text-[13px] leading-6 text-ink-secondary lg:text-[15px]">{section.body}</p>
                    {href && section.buttonLabel && <a href={href} className="mt-5 inline-flex rounded-full bg-accent px-4 py-2 text-[12px] font-medium text-accent-ink hover:bg-accent-hover">{section.buttonLabel}</a>}
                  </section>
                );
              })}
            </div>
          </div>

          {selectedSection ? (
            <section className="rounded-xl border border-line bg-surface p-4">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[13px] font-medium text-ink">Edit {selectedSection.type} section</h2>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => update((current) => ({ ...current, sections: moveById(current.sections, selectedSection.id, -1) }))} className={secondaryButtonClass}>Move up</button>
                  <button type="button" onClick={() => update((current) => ({ ...current, sections: moveById(current.sections, selectedSection.id, 1) }))} className={secondaryButtonClass}>Move down</button>
                  <button type="button" onClick={deleteSection} disabled={page.sections.length <= 1} className={secondaryButtonClass}><Trash2 className="h-3.5 w-3.5" />Delete</button>
                </div>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <label className="block space-y-1.5"><span className="text-[11px] font-medium text-ink-muted">Section type</span><select value={selectedSection.type} onChange={(event) => updateSection(selectedSection.id, { type: event.target.value as WebsiteSectionType })} className={fieldClass}><option value="hero">Hero</option><option value="features">Features</option><option value="contact">Contact</option></select></label>
                <label className="block space-y-1.5"><span className="text-[11px] font-medium text-ink-muted">Title</span><input dir="auto" value={selectedSection.title} onChange={(event) => updateSection(selectedSection.id, { title: event.target.value })} className={fieldClass} /></label>
                <label className="block space-y-1.5 lg:col-span-2"><span className="text-[11px] font-medium text-ink-muted">Body</span><textarea dir="auto" value={selectedSection.body} onChange={(event) => updateSection(selectedSection.id, { body: event.target.value })} rows={4} className={areaClass} /></label>
                <label className="block space-y-1.5"><span className="text-[11px] font-medium text-ink-muted">Button label</span><input value={selectedSection.buttonLabel} onChange={(event) => updateSection(selectedSection.id, { buttonLabel: event.target.value })} className={fieldClass} /></label>
                <label className="block space-y-1.5"><span className="text-[11px] font-medium text-ink-muted">Button URL (optional)</span><input dir="ltr" value={selectedSection.href} onChange={(event) => updateSection(selectedSection.id, { href: event.target.value })} placeholder="https://example.com or #section" className={fieldClass} />{selectedSection.href && !safeWebsiteHref(selectedSection.href) && <span className="block text-[10.5px] text-status-err">Use HTTPS, mailto:, or a #fragment link.</span>}</label>
              </div>
            </section>
          ) : <div className="rounded-xl border border-dashed border-line p-10 text-center text-[13px] text-ink-muted">Add a section to begin building your page.</div>}
        </div>
      </main>
    </CreativeLayout>
  );
}
