import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { MODELS, ModelId, ThinkingLevel, getModelById } from '../lib/models';
import { CopyDictionary, Locale } from '../lib/i18n';

interface ModelSelectorProps {
  selectedModelId: ModelId;
  selectedThinkingLevel: ThinkingLevel;
  onSelectModel: (modelId: ModelId) => void;
  onSelectThinkingLevel: (level: ThinkingLevel) => void;
  locale: Locale;
  copy: CopyDictionary;
  placement?: 'bottom' | 'top';
}

export function ModelSelector({
  selectedModelId,
  selectedThinkingLevel,
  onSelectModel,
  onSelectThinkingLevel,
  locale,
  copy,
  placement = 'bottom',
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const currentModel = getModelById(selectedModelId);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const popoverPosition =
    placement === 'top'
      ? 'bottom-full mb-2 start-0'
      : 'top-full mt-1.5 start-0';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="inline-flex h-8 items-center gap-2 rounded-md border border-transparent px-2.5 text-[13px] font-medium text-ink transition-colors hover:border-line hover:bg-hover whitespace-nowrap shrink-0"
      >
        <span>{locale === 'ar' ? currentModel.nameAr : currentModel.name}</span>
        <span className="text-ink-muted font-normal" aria-hidden="true">
          ·
        </span>
        <span className="text-[12.5px] font-normal text-ink-secondary">
          {copy.chat.thinkingLevels[selectedThinkingLevel].label}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={copy.chat.modelLabel}
          className={`popover-shadow absolute ${popoverPosition} z-40 w-[308px] rounded-xl border border-line bg-surface p-1.5 animate-fade-settle`}
        >
          <div className="px-2.5 pb-1.5 pt-1 text-[11.5px] font-medium text-ink-muted">
            {copy.chat.modelLabel}
          </div>
          <div role="listbox" aria-label={copy.chat.modelLabel} className="space-y-0.5">
            {MODELS.map((model) => {
              const active = model.id === selectedModelId;
              return (
                <button
                  key={model.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onSelectModel(model.id);
                  }}
                  className={`flex w-full items-start justify-between gap-3 rounded-lg px-2.5 py-2 text-start transition-colors ${
                    active ? 'bg-accent-soft text-ink' : 'hover:bg-hover text-ink'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[13px] font-medium">
                      <span className="truncate">
                        {locale === 'ar' ? model.nameAr : model.name}
                      </span>
                      <span className="text-[11.5px] font-normal text-ink-muted">
                        {locale === 'ar' ? model.latencyLabelAr : model.latencyLabelEn}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] leading-[1.45] text-ink-secondary line-clamp-2">
                      {locale === 'ar' ? model.summaryAr : model.summaryEn}
                    </p>
                  </div>
                  {active && <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />}
                </button>
              );
            })}
          </div>

          <div className="my-2 border-t border-line" />

          <div className="px-2.5 pb-1.5 text-[11.5px] font-medium text-ink-muted">
            {copy.chat.thinkingLabel}
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-subtle p-1">
            {currentModel.supportedThinkingLevels.map((level) => {
              const active = level === selectedThinkingLevel;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => {
                    onSelectThinkingLevel(level);
                  }}
                  title={copy.chat.thinkingLevels[level].hint}
                  className={`flex-1 rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-surface text-ink surface-shadow'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {copy.chat.thinkingLevels[level].label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
