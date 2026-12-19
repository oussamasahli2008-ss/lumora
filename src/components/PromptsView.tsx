import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Menu,
  PanelLeftOpen,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { SavedPrompt } from '../lib/conversations';
import { MODELS, ModelId } from '../lib/models';
import { CopyDictionary, Locale } from '../lib/i18n';

interface PromptsViewProps {
  prompts: SavedPrompt[];
  onCreatePrompt: () => SavedPrompt;
  onSavePrompt: (updated: SavedPrompt) => void;
  onDuplicatePrompt: (id: string) => SavedPrompt | null;
  onDeletePrompt: (id: string) => void;
  onUsePromptInChat: (prompt: SavedPrompt) => void;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

type CategoryFilter = 'all' | SavedPrompt['category'];

export function PromptsView({
  prompts,
  onCreatePrompt,
  onSavePrompt,
  onDuplicatePrompt,
  onDeletePrompt,
  onUsePromptInChat,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: PromptsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(prompts[0]?.id ?? null);
  const [draft, setDraft] = useState<SavedPrompt | null>(prompts[0] ?? null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const filtered = prompts.filter((p) => {
    const matchesCat = categoryFilter === 'all' || p.category === categoryFilter;
    if (!matchesCat) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.systemInstruction.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    const match = prompts.find((p) => p.id === selectedId);
    if (match) {
      setDraft(match);
    } else if (prompts.length > 0) {
      setSelectedId(prompts[0].id);
      setDraft(prompts[0]);
    } else {
      setSelectedId(null);
      setDraft(null);
    }
    setConfirmDelete(false);
  }, [selectedId, prompts]);

  const handleCreate = () => {
    const created = onCreatePrompt();
    setSelectedId(created.id);
    setDraft(created);
    setCategoryFilter('all');
    setSearchQuery('');
  };

  const handleSave = () => {
    if (!draft) return;
    onSavePrompt({ ...draft, updatedAt: Date.now() });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const handleDuplicate = () => {
    if (!draft) return;
    const dup = onDuplicatePrompt(draft.id);
    if (dup) {
      setSelectedId(dup.id);
      setDraft(dup);
    }
  };

  const handleDelete = () => {
    if (!draft) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    onDeletePrompt(draft.id);
    setConfirmDelete(false);
  };

  const categoryTabs: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'all', label: copy.prompts.categories.all },
    { id: 'writing', label: copy.prompts.categories.writing },
    { id: 'engineering', label: copy.prompts.categories.engineering },
    { id: 'analysis', label: copy.prompts.categories.analysis },
    { id: 'localization', label: copy.prompts.categories.localization },
  ];

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-canvas">
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line px-4 lg:px-6">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={copy.sidebar.openMenu}
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary hover:bg-hover hover:text-ink lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={onExpandSidebar}
              aria-label={copy.sidebar.expand}
              className="hidden h-8 w-8 items-center justify-center rounded-md text-ink-secondary hover:bg-hover hover:text-ink lg:flex"
            >
              <PanelLeftOpen className={`h-4 w-4 ${locale === 'ar' ? 'rotate-180' : ''}`} />
            </button>
          )}
          <h1 className="font-display text-[15px] font-semibold text-ink">{copy.prompts.title}</h1>
        </div>

        <button
          type="button"
          onClick={handleCreate}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[12.5px] font-medium text-accent-ink transition-colors hover:bg-accent-hover whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{copy.prompts.newPrompt}</span>
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* List pane */}
        <div className="flex w-full shrink-0 flex-col border-b border-line bg-subtle/40 md:w-[310px] md:border-b-0 md:border-e">
          <div className="space-y-2.5 border-b border-line p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 start-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={copy.prompts.searchPlaceholder}
                aria-label={copy.prompts.searchPlaceholder}
                className="h-8 w-full rounded-md border border-line bg-surface ps-8 pe-2.5 text-[12.5px] text-ink placeholder:text-ink-muted focus:border-accent"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {categoryTabs.map((tab) => {
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`rounded px-2 py-1 text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-accent-soft text-accent'
                        : 'text-ink-secondary hover:bg-hover hover:text-ink'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="max-h-[240px] flex-1 overflow-y-auto md:max-h-none">
            {filtered.length === 0 ? (
              <p className="px-4 py-8 text-center text-[13px] text-ink-muted">
                {copy.prompts.noMatches}
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {filtered.map((item) => {
                  const active = item.id === selectedId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(item.id);
                          setConfirmDelete(false);
                        }}
                        className={`block w-full px-4 py-3 text-start transition-colors ${
                          active ? 'bg-surface' : 'hover:bg-hover/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            dir="auto"
                            className={`truncate text-[13.5px] ${
                              active ? 'font-semibold text-ink' : 'font-medium text-ink-secondary'
                            }`}
                          >
                            {item.title || copy.prompts.untitledPrompt}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-ink-muted">
                          <span>{copy.prompts.categories[item.category]}</span>
                        </div>
                        {item.description && (
                          <p
                            dir="auto"
                            className="mt-1 line-clamp-1 text-[12px] text-ink-secondary"
                          >
                            {item.description}
                          </p>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Editor pane */}
        <div className="flex-1 overflow-y-auto px-4 py-6 lg:px-10 lg:py-8">
          {!draft ? (
            <div className="flex h-full items-center justify-center text-[14px] text-ink-muted">
              {copy.prompts.editor.emptySelection}
            </div>
          ) : (
            <div className="mx-auto max-w-[660px] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <p className="text-[13px] text-ink-secondary">{copy.prompts.subtitle}</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDuplicate}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-[12.5px] font-medium text-ink-secondary transition-colors hover:bg-hover hover:text-ink whitespace-nowrap"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copy.prompts.editor.duplicate}</span>
                  </button>
                  {confirmDelete ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleDelete}
                        className="inline-flex h-8 items-center rounded-md bg-status-err px-2.5 text-[12.5px] font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap"
                      >
                        {copy.prompts.editor.confirmDelete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="inline-flex h-8 items-center rounded-md border border-line px-2.5 text-[12.5px] text-ink-secondary hover:bg-hover whitespace-nowrap"
                      >
                        {copy.prompts.editor.cancel}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleDelete}
                      aria-label={copy.prompts.editor.delete}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-[12.5px] text-ink-secondary transition-colors hover:border-status-err/40 hover:text-status-err whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{copy.prompts.editor.delete}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="prompt-title"
                    className="block text-[12.5px] font-medium text-ink"
                  >
                    {copy.prompts.editor.titleLabel}
                  </label>
                  <input
                    id="prompt-title"
                    type="text"
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    dir="auto"
                    className="mt-1.5 h-9 w-full rounded-lg border border-line bg-surface px-3 text-[13.5px] text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="prompt-category"
                    className="block text-[12.5px] font-medium text-ink"
                  >
                    {copy.prompts.editor.categoryLabel}
                  </label>
                  <div className="relative mt-1.5">
                    <select
                      id="prompt-category"
                      value={draft.category}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          category: e.target.value as SavedPrompt['category'],
                        })
                      }
                      className="h-9 w-full appearance-none rounded-lg border border-line bg-surface ps-3 pe-9 text-[13.5px] text-ink focus:border-accent focus:outline-none"
                    >
                      <option value="writing">{copy.prompts.categories.writing}</option>
                      <option value="engineering">{copy.prompts.categories.engineering}</option>
                      <option value="analysis">{copy.prompts.categories.analysis}</option>
                      <option value="localization">{copy.prompts.categories.localization}</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 end-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="prompt-model"
                    className="block text-[12.5px] font-medium text-ink"
                  >
                    {copy.prompts.editor.modelLabel}
                  </label>
                  <div className="relative mt-1.5">
                    <select
                      id="prompt-model"
                      value={draft.recommendedModel}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          recommendedModel: e.target.value as ModelId,
                        })
                      }
                      className="h-9 w-full appearance-none rounded-lg border border-line bg-surface ps-3 pe-9 text-[13.5px] text-ink focus:border-accent focus:outline-none"
                    >
                      {MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {locale === 'ar' ? m.nameAr : m.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 end-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="prompt-description"
                  className="block text-[12.5px] font-medium text-ink"
                >
                  {copy.prompts.editor.descriptionLabel}
                </label>
                <input
                  id="prompt-description"
                  type="text"
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  dir="auto"
                  className="mt-1.5 h-9 w-full rounded-lg border border-line bg-surface px-3 text-[13.5px] text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="prompt-system"
                  className="block text-[12.5px] font-medium text-ink"
                >
                  {copy.prompts.editor.systemLabel}
                </label>
                <textarea
                  id="prompt-system"
                  value={draft.systemInstruction}
                  onChange={(e) => setDraft({ ...draft, systemInstruction: e.target.value })}
                  rows={6}
                  dir="auto"
                  className="mt-1.5 w-full resize-y rounded-lg border border-line bg-surface p-3 text-[13.5px] leading-[1.6] text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="prompt-starter"
                  className="block text-[12.5px] font-medium text-ink"
                >
                  {copy.prompts.editor.starterLabel}
                </label>
                <textarea
                  id="prompt-starter"
                  value={draft.starterMessage}
                  onChange={(e) => setDraft({ ...draft, starterMessage: e.target.value })}
                  rows={3}
                  dir="auto"
                  className="mt-1.5 w-full resize-y rounded-lg border border-line bg-surface p-3 text-[13.5px] leading-[1.6] text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-4 text-[13px] font-medium text-ink transition-colors hover:bg-hover whitespace-nowrap"
                >
                  {savedNotice ? (
                    <>
                      <Check className="h-4 w-4 text-status-ok" />
                      <span>{copy.prompts.editor.saved}</span>
                    </>
                  ) : (
                    <span>{copy.prompts.editor.save}</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onUsePromptInChat(draft)}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink transition-colors hover:bg-accent-hover whitespace-nowrap"
                >
                  <span>{copy.prompts.editor.useInChat}</span>
                  <ArrowRight className={`h-3.5 w-3.5 ${locale === 'ar' ? 'rotate-180' : ''}`} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
