import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Menu,
  PanelLeftOpen,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { MODELS, ModelFocus, ModelId, filterModels, getModelById } from '../lib/models';
import {
  ModelCapability,
  PROVIDER_DIRECTORY,
  ProviderId,
  UniversalModelRecord,
  filterUniversalModels,
} from '../lib/providers';
import { CopyDictionary, Locale } from '../lib/i18n';

interface ModelsViewProps {
  defaultModelId: ModelId;
  onSetDefaultModel: (modelId: ModelId) => void;
  onStartChatWithModel: (modelId: ModelId) => void;
  universalModels: UniversalModelRecord[];
  onAddUniversalModel: (model: UniversalModelRecord) => void;
  onRemoveUniversalModel: (id: string) => void;
  onTogglePinModel: (id: string) => void;
  onMergeDiscoveredModels: (models: UniversalModelRecord[]) => void;
  providerStatus: Record<string, boolean>;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

export function ModelsView({
  defaultModelId,
  onSetDefaultModel,
  onStartChatWithModel,
  universalModels,
  onAddUniversalModel,
  onRemoveUniversalModel,
  onTogglePinModel,
  onMergeDiscoveredModels,
  providerStatus,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: ModelsViewProps) {
  const [section, setSection] = useState<'core' | 'ecosystem' | 'providers'>('core');
  const [focusFilter, setFocusFilter] = useState<ModelFocus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<ModelId>(defaultModelId);

  // Universal ecosystem state
  const [providerFilter, setProviderFilter] = useState<ProviderId | 'all'>('all');
  const [capFilter, setCapFilter] = useState<ModelCapability | 'all'>('all');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [ecoSearch, setEcoSearch] = useState('');
  const [discoverBusy, setDiscoverBusy] = useState<string | null>(null);
  const [discoverMsg, setDiscoverMsg] = useState<string | null>(null);

  // Manual registration form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newModelId, setNewModelId] = useState('');
  const [newModelName, setNewModelName] = useState('');
  const [newProviderId, setNewProviderId] = useState<ProviderId>('openrouter');
  const [newContext, setNewContext] = useState('128,000');
  const [newCaps, setNewCaps] = useState<ModelCapability[]>(['chat']);

  const filtered = filterModels(MODELS, focusFilter, searchQuery);
  const selectedModel = getModelById(
    filtered.some((m) => m.id === selectedId) ? selectedId : filtered[0]?.id ?? defaultModelId
  );

  const filteredUniversal = filterUniversalModels(universalModels, {
    providerId: providerFilter,
    capability: capFilter,
    query: ecoSearch,
    pinnedOnly,
  });

  const handleDiscover = async (providerId: ProviderId) => {
    setDiscoverBusy(providerId);
    setDiscoverMsg(null);
    try {
      const res = await fetch('/api/models/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDiscoverMsg(data.error || 'Discovery could not be completed.');
      } else {
        const list = Array.isArray(data.models) ? data.models : [];
        onMergeDiscoveredModels(list);
        setDiscoverMsg(`Discovered ${list.length} models from ${providerId}.`);
      }
    } catch {
      setDiscoverMsg('Network error while contacting discovery endpoint.');
    } finally {
      setDiscoverBusy(null);
    }
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModelId.trim()) return;
    const prov = PROVIDER_DIRECTORY.find((p) => p.id === newProviderId) ?? PROVIDER_DIRECTORY[0];
    onAddUniversalModel({
      id: newModelId.trim(),
      name: newModelName.trim() || newModelId.trim(),
      providerId: prov.id,
      providerName: prov.name,
      protocol: prov.protocol,
      contextWindow: newContext.trim() || 'Unknown',
      capabilities: newCaps.length ? newCaps : ['chat'],
      status: providerStatus[prov.id] ? 'connected' : 'needs-env',
      isCustom: true,
      notes: 'Manually registered model.',
    });
    setNewModelId('');
    setNewModelName('');
    setShowAddForm(false);
    setSection('ecosystem');
  };

  const toggleNewCap = (cap: ModelCapability) => {
    setNewCaps((prev) =>
      prev.includes(cap) ? prev.filter((c) => c !== cap) : [...prev, cap]
    );
  };

  const focusTabs: Array<{ id: ModelFocus | 'all'; label: string }> = [
    { id: 'all', label: copy.models.filters.all },
    { id: 'general', label: copy.models.filters.general },
    { id: 'reasoning', label: copy.models.filters.reasoning },
    { id: 'fast', label: copy.models.filters.fast },
  ];

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-canvas">
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line px-4 lg:px-8">
        <div className="flex items-center gap-2.5 min-w-0">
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
          <h1 className="font-display text-[15px] font-semibold text-ink whitespace-nowrap truncate">
            {copy.models.title}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Register model</span>
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 lg:px-8 lg:py-8">
        <div className="mx-auto w-full max-w-[1120px]">
          <p className="max-w-[68ch] text-[14.5px] leading-[1.6] text-ink-secondary">
            {copy.models.subtitle}
          </p>

          {/* Section switcher */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-subtle p-1">
              <button
                type="button"
                onClick={() => setSection('core')}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap ${
                  section === 'core' ? 'bg-surface text-ink surface-shadow' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Active Chat Models
              </button>
              <button
                type="button"
                onClick={() => setSection('ecosystem')}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap ${
                  section === 'ecosystem' ? 'bg-surface text-ink surface-shadow' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Universal Registry ({universalModels.length})
              </button>
              <button
                type="button"
                onClick={() => setSection('providers')}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap ${
                  section === 'providers' ? 'bg-surface text-ink surface-shadow' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Providers & Discovery ({PROVIDER_DIRECTORY.length})
              </button>
            </div>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleRegister}
              className="mt-5 grid grid-cols-1 gap-4 rounded-xl border border-line bg-surface p-5 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div>
                <label htmlFor="reg-model-id" className="block text-[12px] font-medium text-ink">
                  Model ID
                </label>
                <input
                  id="reg-model-id"
                  required
                  value={newModelId}
                  onChange={(e) => setNewModelId(e.target.value)}
                  placeholder="e.g. openai/gpt-4.1"
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink"
                />
              </div>
              <div>
                <label htmlFor="reg-model-name" className="block text-[12px] font-medium text-ink">
                  Display name
                </label>
                <input
                  id="reg-model-name"
                  value={newModelName}
                  onChange={(e) => setNewModelName(e.target.value)}
                  placeholder="GPT-4.1"
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink"
                />
              </div>
              <div>
                <label htmlFor="reg-provider" className="block text-[12px] font-medium text-ink">
                  Provider
                </label>
                <select
                  id="reg-provider"
                  value={newProviderId}
                  onChange={(e) => setNewProviderId(e.target.value as ProviderId)}
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink"
                >
                  {PROVIDER_DIRECTORY.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="reg-ctx" className="block text-[12px] font-medium text-ink">
                  Context window
                </label>
                <input
                  id="reg-ctx"
                  value={newContext}
                  onChange={(e) => setNewContext(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['chat', 'reasoning', 'coding', 'vision', 'image', 'video', 'audio-tts', 'audio-stt'] as ModelCapability[]).map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => toggleNewCap(cap)}
                      className={`rounded-md border px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap ${
                        newCaps.includes(cap)
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-line bg-subtle text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {cap}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="h-8 rounded-lg border border-line px-3 text-[12.5px] text-ink-secondary hover:bg-hover"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-8 rounded-lg bg-accent px-4 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover"
                  >
                    Save to registry
                  </button>
                </div>
              </div>
            </form>
          )}

          {discoverMsg && (
            <div className="mt-4 rounded-lg border border-line bg-subtle px-4 py-2.5 text-[13px] text-ink-secondary">
              {discoverMsg}
            </div>
          )}

          {section === 'core' && (
            <>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1 rounded-lg bg-subtle p-1 self-start">
                  {focusTabs.map((tab) => {
                    const active = focusFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFocusFilter(tab.id)}
                        className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-surface text-ink surface-shadow'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full sm:w-[260px]">
                  <Search className="pointer-events-none absolute top-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={copy.models.searchPlaceholder}
                    aria-label={copy.models.searchPlaceholder}
                    className="h-9 w-full rounded-lg border border-line bg-surface ps-9 pe-3 text-[13px] text-ink placeholder:text-ink-muted focus:border-accent"
                  />
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
                <div className="overflow-x-auto self-start rounded-lg border border-line bg-surface">
                  {filtered.length === 0 ? (
                    <div className="px-6 py-12 text-center text-[13.5px] text-ink-muted">
                      {copy.models.emptyResults}
                    </div>
                  ) : (
                    <table className="w-full border-collapse text-[13.5px]">
                      <thead>
                        <tr className="border-b border-line bg-subtle text-ink-muted">
                          <th className="px-4 py-3 text-start text-[12px] font-medium">{copy.models.columns.model}</th>
                          <th className="px-4 py-3 text-start text-[12px] font-medium">{copy.models.columns.focus}</th>
                          <th className="px-4 py-3 text-end text-[12px] font-medium">{copy.models.columns.context}</th>
                          <th className="px-4 py-3 text-start text-[12px] font-medium">{copy.models.columns.speed}</th>
                          <th className="px-4 py-3 text-start text-[12px] font-medium">{copy.models.columns.defaultLevel}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((model) => {
                          const active = model.id === selectedModel.id;
                          const isDefault = model.id === defaultModelId;
                          return (
                            <tr
                              key={model.id}
                              onClick={() => setSelectedId(model.id)}
                              className={`cursor-pointer border-b border-line last:border-b-0 transition-colors ${
                                active ? 'bg-accent-soft/65' : 'hover:bg-hover/60'
                              }`}
                            >
                              <td className="px-4 py-3.5 align-top">
                                <button
                                  type="button"
                                  onClick={() => setSelectedId(model.id)}
                                  className="text-start focus-visible:outline-none"
                                >
                                  <div className="flex items-center gap-2 font-medium text-ink">
                                    <span>{locale === 'ar' ? model.nameAr : model.name}</span>
                                    {isDefault && (
                                      <span className="text-[11.5px] font-normal text-accent">
                                        · {copy.models.detail.currentDefault}
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-0.5 font-mono text-[11.5px] text-ink-muted">
                                    {model.id}
                                  </div>
                                </button>
                              </td>
                              <td className="px-4 py-3.5 text-ink-secondary whitespace-nowrap">
                                {copy.models.focusLabels[model.focus]}
                              </td>
                              <td className="px-4 py-3.5 text-end font-mono text-[12.5px] text-ink-secondary tabular-nums whitespace-nowrap">
                                {model.contextWindow}
                              </td>
                              <td className="px-4 py-3.5 text-ink-secondary whitespace-nowrap">
                                {locale === 'ar' ? model.latencyLabelAr : model.latencyLabelEn}
                              </td>
                              <td className="px-4 py-3.5 text-ink-secondary whitespace-nowrap">
                                {copy.chat.thinkingLevels[model.defaultThinkingLevel].label}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>

                {filtered.length > 0 && (
                  <section
                    aria-label={selectedModel.name}
                    className="flex flex-col gap-5 border-t border-line pt-6 xl:border-s xl:border-t-0 xl:ps-7 xl:pt-0"
                  >
                    <div>
                      <h2 className="font-display text-[19px] font-semibold text-ink">
                        {locale === 'ar' ? selectedModel.nameAr : selectedModel.name}
                      </h2>
                      <p className="mt-0.5 font-mono text-[12px] text-ink-muted">
                        {selectedModel.id} · {selectedModel.provider}
                      </p>
                      <p className="mt-3 text-[13.5px] leading-[1.6] text-ink-secondary">
                        {locale === 'ar' ? selectedModel.summaryAr : selectedModel.summaryEn}
                      </p>
                    </div>

                    <div className="border-t border-line pt-4">
                      <h3 className="text-[12px] font-medium text-ink-muted">{copy.models.detail.bestFor}</h3>
                      <ul className="mt-2.5 space-y-1.5 text-[13.5px] text-ink">
                        {(locale === 'ar' ? selectedModel.bestForAr : selectedModel.bestForEn).map((item) => (
                          <li key={item} className="flex items-center gap-2">
                            <span className="h-1 w-1 rounded-full bg-ink-muted" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="border-t border-line pt-4">
                      <h3 className="text-[12px] font-medium text-ink-muted">{copy.models.detail.capabilities}</h3>
                      <dl className="mt-2.5 space-y-2 text-[13px]">
                        <div className="flex items-center justify-between">
                          <dt className="text-ink-secondary">{copy.models.detail.images}</dt>
                          <dd className="text-ink">{copy.models.detail.supported}</dd>
                        </div>
                        <div className="flex items-center justify-between">
                          <dt className="text-ink-secondary">{copy.models.detail.systemInstructions}</dt>
                          <dd className="text-ink">{copy.models.detail.supported}</dd>
                        </div>
                        <div className="flex items-start justify-between gap-4">
                          <dt className="text-ink-secondary shrink-0">{copy.models.detail.supportedLevels}</dt>
                          <dd className="text-end text-ink">
                            {selectedModel.supportedThinkingLevels
                              .map((lvl) => copy.chat.thinkingLevels[lvl].label)
                              .join(' · ')}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="flex flex-col gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => onStartChatWithModel(selectedModel.id)}
                        className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink transition-colors hover:bg-accent-hover whitespace-nowrap"
                      >
                        <span>{copy.models.detail.useInNewChat}</span>
                        <ArrowRight className={`h-3.5 w-3.5 ${locale === 'ar' ? 'rotate-180' : ''}`} />
                      </button>

                      {selectedModel.id === defaultModelId ? (
                        <div className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-subtle text-[13px] font-medium text-ink-secondary">
                          <Check className="h-3.5 w-3.5 text-status-ok" />
                          <span>{copy.models.detail.currentDefault}</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSetDefaultModel(selectedModel.id)}
                          className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-line bg-surface px-4 text-[13px] font-medium text-ink transition-colors hover:bg-hover whitespace-nowrap"
                        >
                          {copy.models.detail.setAsDefault}
                        </button>
                      )}
                    </div>
                  </section>
                )}
              </div>
            </>
          )}

          {section === 'ecosystem' && (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="search"
                  value={ecoSearch}
                  onChange={(e) => setEcoSearch(e.target.value)}
                  placeholder="Search model ID, provider, capability…"
                  className="h-9 min-w-[220px] flex-1 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink"
                />
                <select
                  value={providerFilter}
                  onChange={(e) => setProviderFilter(e.target.value as ProviderId | 'all')}
                  aria-label="Filter by provider"
                  className="h-9 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink"
                >
                  <option value="all">All providers</option>
                  {PROVIDER_DIRECTORY.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={capFilter}
                  onChange={(e) => setCapFilter(e.target.value as ModelCapability | 'all')}
                  aria-label="Filter by capability"
                  className="h-9 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink"
                >
                  <option value="all">All capabilities</option>
                  {(['chat', 'reasoning', 'coding', 'vision', 'image', 'video', 'audio-tts', 'audio-stt', 'tool-calling', 'structured-output'] as ModelCapability[]).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setPinnedOnly((prev) => !prev)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium whitespace-nowrap ${
                    pinnedOnly
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface text-ink-secondary hover:bg-hover'
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                  <span>Pinned</span>
                </button>
              </div>

              <div className="overflow-x-auto rounded-lg border border-line bg-surface">
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-line bg-subtle text-ink-muted">
                      <th className="px-4 py-2.5 text-start text-[12px] font-medium">Model</th>
                      <th className="px-4 py-2.5 text-start text-[12px] font-medium">Provider</th>
                      <th className="px-4 py-2.5 text-start text-[12px] font-medium">Capabilities</th>
                      <th className="px-4 py-2.5 text-end text-[12px] font-medium">Context</th>
                      <th className="px-4 py-2.5 text-start text-[12px] font-medium">Availability</th>
                      <th className="px-4 py-2.5 text-end text-[12px] font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUniversal.map((m) => {
                      const serverReady = m.providerId === 'google' ? providerStatus.google : providerStatus[m.providerId];
                      return (
                        <tr key={`${m.providerId}:${m.id}`} className="border-b border-line last:border-b-0 hover:bg-hover/40">
                          <td className="px-4 py-3">
                            <div className="font-medium text-ink">{m.name}</div>
                            <div className="font-mono text-[11.5px] text-ink-muted">{m.id}</div>
                          </td>
                          <td className="px-4 py-3 text-ink-secondary whitespace-nowrap">{m.providerName}</td>
                          <td className="px-4 py-3 text-[12px] text-ink-secondary">
                            {m.capabilities.join(' · ')}
                          </td>
                          <td className="px-4 py-3 text-end font-mono text-[12px] text-ink-secondary tabular-nums whitespace-nowrap">
                            {m.contextWindow}
                          </td>
                          <td className="px-4 py-3 text-[12px] whitespace-nowrap">
                            {serverReady ? (
                              <span className="text-status-ok font-medium">Configured</span>
                            ) : (
                              <span className="text-ink-muted">Key required</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-end whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onTogglePinModel(m.id)}
                                aria-label={`Pin ${m.name}`}
                                className={`rounded p-1.5 hover:bg-hover ${m.isPinned ? 'text-accent' : 'text-ink-muted'}`}
                              >
                                <Pin className="h-3.5 w-3.5" />
                              </button>
                              {m.isCustom && (
                                <button
                                  type="button"
                                  onClick={() => onRemoveUniversalModel(m.id)}
                                  aria-label={`Remove ${m.name}`}
                                  className="rounded p-1.5 text-ink-muted hover:bg-hover hover:text-status-err"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-[12px] text-ink-muted">
                Pricing and availability shown for external providers are only verified once their matching server environment key is configured.
              </p>
            </div>
          )}

          {section === 'providers' && (
            <div className="mt-6 overflow-x-auto rounded-lg border border-line bg-surface">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-line bg-subtle text-ink-muted">
                    <th className="px-4 py-2.5 text-start text-[12px] font-medium">Provider</th>
                    <th className="px-4 py-2.5 text-start text-[12px] font-medium">Protocol</th>
                    <th className="px-4 py-2.5 text-start text-[12px] font-medium">Server env key</th>
                    <th className="px-4 py-2.5 text-start text-[12px] font-medium">Status</th>
                    <th className="px-4 py-2.5 text-end text-[12px] font-medium">Discovery</th>
                  </tr>
                </thead>
                <tbody>
                  {PROVIDER_DIRECTORY.map((p) => {
                    const ready = Boolean(providerStatus[p.id]);
                    return (
                      <tr key={p.id} className="border-b border-line last:border-b-0">
                        <td className="px-4 py-3">
                          <div className="font-medium text-ink">{p.name}</div>
                          <div className="text-[12px] text-ink-muted">{p.docsHint}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px] text-ink-secondary whitespace-nowrap">
                          {p.protocol}
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px] text-ink-secondary whitespace-nowrap">
                          {p.envKeyName}
                        </td>
                        <td className="px-4 py-3 text-[12px] whitespace-nowrap">
                          {ready ? (
                            <span className="text-status-ok font-medium">Configured on server</span>
                          ) : (
                            <span className="text-ink-muted">Not configured</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end whitespace-nowrap">
                          {p.supportsDiscovery && p.baseUrl ? (
                            <button
                              type="button"
                              disabled={discoverBusy === p.id}
                              onClick={() => handleDiscover(p.id)}
                              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-[12px] font-medium text-ink hover:bg-hover disabled:opacity-50"
                            >
                              <RefreshCw className={`h-3 w-3 ${discoverBusy === p.id ? 'animate-spin' : ''}`} />
                              <span>Discover</span>
                            </button>
                          ) : (
                            <span className="text-[12px] text-ink-muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
