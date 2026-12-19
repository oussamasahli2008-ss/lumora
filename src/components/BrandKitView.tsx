import React, { useEffect, useRef, useState } from 'react';
import { Check, Download, Plus, Trash2, Upload } from 'lucide-react';
import {
  ACTIVE_BRAND_KIT_STORAGE_KEY,
  BrandKit,
  DEFAULT_BRAND_KIT,
  createBrandKit,
  loadBrandKits,
  normalizeBrandKit,
  saveBrandKits,
  setActiveBrandKit,
} from '../lib/brand';
import { CreativeLayout, CreativeViewProps, downloadText, fieldClass, primaryButtonClass, secondaryButtonClass } from './creativeShared';

interface BrandKitViewProps extends CreativeViewProps {
  onOpenDesign: () => void;
}

export function BrandKitView({ onOpenDesign, ...props }: BrandKitViewProps) {
  const [kits, setKits] = useState<BrandKit[]>(loadBrandKits);
  const [activeId, setActiveId] = useState(() => window.localStorage.getItem(ACTIVE_BRAND_KIT_STORAGE_KEY) || loadBrandKits()[0]?.id || DEFAULT_BRAND_KIT.id);
  const [selectedId, setSelectedId] = useState(activeId);
  const [draft, setDraft] = useState<BrandKit>(() => loadBrandKits().find((kit) => kit.id === activeId) || loadBrandKits()[0] || DEFAULT_BRAND_KIT);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const logoInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveBrandKits(kits);
  }, [kits]);
  useEffect(() => {
    setActiveBrandKit(activeId);
  }, [activeId]);
  useEffect(() => {
    const selected = kits.find((kit) => kit.id === selectedId) || kits[0];
    if (selected) setDraft(selected);
  }, [selectedId, kits]);

  const selected = kits.find((kit) => kit.id === selectedId) || kits[0] || draft;
  const updateDraft = (patch: Partial<BrandKit>) => setDraft((current) => ({ ...current, ...patch, updatedAt: Date.now() }));

  const save = () => {
    const normalized = normalizeBrandKit(draft);
    if (!normalized) {
      setError('Brand name is required.');
      return;
    }
    setError('');
    setKits((current) => current.some((kit) => kit.id === normalized.id) ? current.map((kit) => kit.id === normalized.id ? normalized : kit) : [normalized, ...current]);
    setSelectedId(normalized.id);
    setActiveId(normalized.id);
    setDraft(normalized);
    setNotice('Brand kit saved. It is now available in Design Studio page settings.');
  };

  const add = () => {
    const kit = createBrandKit({ name: `Brand ${kits.length + 1}` });
    setKits((current) => [kit, ...current]);
    setSelectedId(kit.id);
    setActiveId(kit.id);
    setDraft(kit);
    setNotice('New brand kit created. Edit its colors, typography, and logo, then save.');
  };

  const remove = () => {
    if (kits.length <= 1) {
      setError('Keep at least one brand kit.');
      return;
    }
    const next = kits.filter((kit) => kit.id !== selectedId);
    setKits(next);
    const nextActive = activeId === selectedId ? next[0].id : activeId;
    setActiveId(nextActive);
    setSelectedId(nextActive);
    setNotice('Brand kit deleted.');
  };

  const uploadLogo = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setError('Logo images must be smaller than 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => updateDraft({ logoDataUrl: String(reader.result || '') });
    reader.onerror = () => setError('The logo could not be read.');
    reader.readAsDataURL(file);
  };

  const importKit = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const parsed = normalizeBrandKit(JSON.parse(await file.text()));
      if (!parsed) throw new Error('This file is not a valid LUMORA brand kit.');
      setKits((current) => [parsed, ...current.filter((kit) => kit.id !== parsed.id)]);
      setSelectedId(parsed.id);
      setDraft(parsed);
      setNotice('Brand kit imported.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not import this brand kit.');
    }
  };

  return (
    <CreativeLayout
      {...props}
      title="Brand kits"
      actions={<div className="flex flex-wrap gap-1.5"><button type="button" onClick={add} className={secondaryButtonClass}><Plus className="h-3.5 w-3.5" />New brand</button><input ref={importInputRef} type="file" accept="application/json,.json" className="hidden" onChange={importKit} /><button type="button" onClick={() => importInputRef.current?.click()} className={secondaryButtonClass}><Upload className="h-3.5 w-3.5" />Import</button><button type="button" onClick={() => downloadText(JSON.stringify(selected, null, 2), 'application/json', `${selected.name.replace(/[^a-z0-9]+/gi, '-') || 'brand'}.json`)} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />Export</button></div>}
    >
      <main className="min-w-0 flex-1 overflow-y-auto bg-subtle p-4 lg:p-8">
        <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="space-y-3">
            <div className="rounded-xl border border-line bg-surface p-3"><h2 className="px-1 text-[12px] font-semibold text-ink">Your brands ({kits.length})</h2><p className="mt-1 px-1 text-[11px] leading-relaxed text-ink-muted">The active brand is offered in Design Studio page settings.</p></div>
            {kits.map((kit) => <button key={kit.id} type="button" onClick={() => setSelectedId(kit.id)} className={`w-full rounded-xl border p-3 text-start ${selectedId === kit.id ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:bg-hover'}`}><div className="flex items-center justify-between gap-2"><span className="truncate text-[12.5px] font-medium text-ink">{kit.name}</span>{activeId === kit.id && <Check className="h-3.5 w-3.5 shrink-0 text-accent" />}</div><div className="mt-2 flex gap-1"><span className="h-4 w-4 rounded-full border border-line" style={{ background: kit.primaryColor }} /><span className="h-4 w-4 rounded-full border border-line" style={{ background: kit.secondaryColor }} /><span className="h-4 w-4 rounded-full border border-line" style={{ background: kit.backgroundColor }} /></div></button>)}
            <button type="button" onClick={() => { setActiveId(selectedId); setNotice('Active brand kit updated.'); }} className={`${primaryButtonClass} w-full`}>Make active</button>
            <button type="button" onClick={onOpenDesign} className={`${secondaryButtonClass} w-full`}>Open Design Studio</button>
          </aside>

          <section className="space-y-5 rounded-xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-[16px] font-semibold text-ink">Edit {selected.name}</h2><p className="mt-1 text-[11.5px] text-ink-muted">Colors, typography, and logo are stored locally and applied to editable layers.</p></div><button type="button" onClick={remove} className={`${secondaryButtonClass} hover:text-status-err`}><Trash2 className="h-3.5 w-3.5" />Delete</button></div>
            {error && <div className="rounded-md bg-status-err-soft p-3 text-[12px] text-status-err">{error}</div>}
            {notice && <div className="rounded-md bg-accent-soft p-3 text-[12px] text-accent">{notice}</div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5"><span className="text-[11.5px] text-ink-secondary">Brand name</span><input value={draft.name} onChange={(event) => updateDraft({ name: event.target.value })} maxLength={80} className={fieldClass} /></label>
              <label className="block space-y-1.5"><span className="text-[11.5px] text-ink-secondary">Font family</span><input value={draft.fontFamily} onChange={(event) => updateDraft({ fontFamily: event.target.value })} maxLength={80} className={fieldClass} /></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {([['primaryColor', 'Primary'], ['secondaryColor', 'Secondary'], ['backgroundColor', 'Background'], ['textColor', 'Text']] as const).map(([key, label]) => <label key={key} className="flex items-center justify-between gap-2 rounded-lg border border-line p-3 text-[11.5px] text-ink-secondary"><span>{label}</span><input type="color" value={draft[key]} onChange={(event) => updateDraft({ [key]: event.target.value })} className="h-8 w-10 rounded border border-line bg-canvas p-0.5" /></label>)}
            </div>
            <div className="rounded-lg border border-line bg-canvas p-4">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[12px] font-medium text-ink">Logo</p><p className="mt-1 text-[11px] text-ink-muted">PNG, JPEG, WebP, or GIF up to 6 MB. A Brand logo layer is added on the first page when applied.</p></div><input ref={logoInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={uploadLogo} /><button type="button" onClick={() => logoInputRef.current?.click()} className={secondaryButtonClass}><Upload className="h-3.5 w-3.5" />{draft.logoDataUrl ? 'Replace logo' : 'Upload logo'}</button></div>
              {draft.logoDataUrl && <div className="mt-4 flex items-center gap-3"><img src={draft.logoDataUrl} alt="Brand logo preview" className="h-20 w-20 rounded-lg border border-line bg-surface object-contain" /><button type="button" onClick={() => updateDraft({ logoDataUrl: '' })} className="text-[11.5px] text-status-err hover:underline">Remove logo</button></div>}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-line pt-4"><button type="button" onClick={save} className={primaryButtonClass}><Check className="h-3.5 w-3.5" />Save brand kit</button><button type="button" onClick={() => setDraft(selected)} className={secondaryButtonClass}>Discard changes</button></div>
          </section>
        </div>
      </main>
    </CreativeLayout>
  );
}
