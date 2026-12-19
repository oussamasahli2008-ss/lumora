import { useState } from 'react';
import { Archive, Check, ChevronDown, Download, Menu, PanelLeftOpen, RotateCcw, Trash2, Users } from 'lucide-react';
import { MODELS, ModelId, ThinkingLevel, getModelById } from '../lib/models';
import { CopyDictionary, Locale, ReadingSize, ThemePreference } from '../lib/i18n';
import { WorkspaceSnapshot } from '../lib/usage';

export interface WorkspaceProfile {
  name: string;
  organization: string;
  role: 'Owner' | 'Admin' | 'Builder' | 'Reviewer';
  currency: 'USD' | 'EUR' | 'MAD' | 'SAR';
}

interface SettingsViewProps {
  theme: ThemePreference;
  onChangeTheme: (t: ThemePreference) => void;
  readingSize: ReadingSize;
  onChangeReadingSize: (s: ReadingSize) => void;
  locale: Locale;
  onChangeLocale: (l: Locale) => void;
  defaultModelId: ModelId;
  onChangeDefaultModel: (m: ModelId) => void;
  defaultThinkingLevel: ThinkingLevel;
  onChangeDefaultThinking: (lvl: ThinkingLevel) => void;
  enterToSend: boolean;
  onChangeEnterToSend: (v: boolean) => void;
  onExportData: () => void;
  onClearHistory: () => void;
  onRestoreSamples: () => void;
  snapshots: WorkspaceSnapshot[];
  onCreateSnapshot: (label: string) => void;
  onRestoreSnapshot: (id: string) => void;
  onDeleteSnapshot: (id: string) => void;
  profile: WorkspaceProfile;
  onChangeProfile: (next: WorkspaceProfile) => void;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

export function SettingsView({
  theme,
  onChangeTheme,
  readingSize,
  onChangeReadingSize,
  locale,
  onChangeLocale,
  defaultModelId,
  onChangeDefaultModel,
  defaultThinkingLevel,
  onChangeDefaultThinking,
  enterToSend,
  onChangeEnterToSend,
  onExportData,
  onClearHistory,
  onRestoreSamples,
  snapshots,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  profile,
  onChangeProfile,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [exportedNotice, setExportedNotice] = useState(false);
  const [clearedNotice, setClearedNotice] = useState(false);
  const [restoredNotice, setRestoredNotice] = useState(false);
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [snapshotSaved, setSnapshotSaved] = useState(false);

  const defaultModel = getModelById(defaultModelId);

  const handleExport = () => {
    onExportData();
    setExportedNotice(true);
    window.setTimeout(() => setExportedNotice(false), 2000);
  };

  const handleClear = () => {
    onClearHistory();
    setConfirmClear(false);
    setClearedNotice(true);
    window.setTimeout(() => setClearedNotice(false), 2500);
  };

  const handleRestore = () => {
    onRestoreSamples();
    setRestoredNotice(true);
    window.setTimeout(() => setRestoredNotice(false), 2500);
  };

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-canvas">
      <header className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4 lg:px-8">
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
        <h1 className="font-display text-[15px] font-semibold text-ink">{copy.settings.title}</h1>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-[820px] space-y-10 pb-10">
          <p className="text-[14.5px] leading-[1.6] text-ink-secondary">{copy.settings.subtitle}</p>

          {/* Appearance */}
          <section className="grid grid-cols-1 gap-4 border-t border-line pt-6 md:grid-cols-[200px_1fr] md:gap-8">
            <h2 className="font-display text-[14px] font-semibold text-ink">
              {copy.settings.sections.appearance}
            </h2>
            <div className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-[360px]">
                  <p className="text-[13.5px] font-medium text-ink">
                    {copy.settings.appearance.themeLabel}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">
                    {copy.settings.appearance.themeHint}
                  </p>
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-subtle p-1 self-start sm:self-center">
                  {(
                    [
                      ['light', copy.settings.appearance.light],
                      ['dark', copy.settings.appearance.dark],
                      ['system', copy.settings.appearance.system],
                    ] as Array<[ThemePreference, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeTheme(val)}
                      className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                        theme === val
                          ? 'bg-surface text-ink surface-shadow'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-[360px]">
                  <p className="text-[13.5px] font-medium text-ink">
                    {copy.settings.appearance.readingSizeLabel}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">
                    {copy.settings.appearance.readingSizeHint}
                  </p>
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-subtle p-1 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => onChangeReadingSize('comfortable')}
                    className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                      readingSize === 'comfortable'
                        ? 'bg-surface text-ink surface-shadow'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {copy.settings.appearance.comfortable}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeReadingSize('compact')}
                    className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                      readingSize === 'compact'
                        ? 'bg-surface text-ink surface-shadow'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {copy.settings.appearance.compact}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Language */}
          <section className="grid grid-cols-1 gap-4 border-t border-line pt-6 md:grid-cols-[200px_1fr] md:gap-8">
            <h2 className="font-display text-[14px] font-semibold text-ink">
              {copy.settings.sections.language}
            </h2>
            <div className="space-y-2">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-[360px]">
                  <p className="text-[13.5px] font-medium text-ink">
                    {copy.settings.language.displayLanguage}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">
                    {copy.settings.language.displayLanguageHint}
                  </p>
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-subtle p-1 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => onChangeLocale('en')}
                    className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                      locale === 'en'
                        ? 'bg-surface text-ink surface-shadow'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {copy.settings.language.english}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLocale('ar')}
                    className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                      locale === 'ar'
                        ? 'bg-surface text-ink surface-shadow'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {copy.settings.language.arabic}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLocale('fr')}
                    className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                      locale === 'fr'
                        ? 'bg-surface text-ink surface-shadow'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {copy.settings.language.french}
                  </button>
                </div>
              </div>
              <p className="text-[12px] text-ink-muted">{copy.settings.language.rtlNote}</p>
            </div>
          </section>

          {/* Defaults */}
          <section className="grid grid-cols-1 gap-4 border-t border-line pt-6 md:grid-cols-[200px_1fr] md:gap-8">
            <h2 className="font-display text-[14px] font-semibold text-ink">
              {copy.settings.sections.defaults}
            </h2>
            <div className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-[360px]">
                  <label
                    htmlFor="default-model-select"
                    className="block text-[13.5px] font-medium text-ink"
                  >
                    {copy.settings.defaults.defaultModel}
                  </label>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">
                    {copy.settings.defaults.defaultModelHint}
                  </p>
                </div>
                <div className="relative min-w-[220px]">
                  <select
                    id="default-model-select"
                    value={defaultModelId}
                    onChange={(e) => onChangeDefaultModel(e.target.value as ModelId)}
                    className="h-9 w-full appearance-none rounded-lg border border-line bg-surface ps-3 pe-9 text-[13px] text-ink focus:border-accent focus:outline-none"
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

              <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-[360px]">
                  <label
                    htmlFor="default-thinking-select"
                    className="block text-[13.5px] font-medium text-ink"
                  >
                    {copy.settings.defaults.defaultThinking}
                  </label>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">
                    {copy.settings.defaults.defaultThinkingHint}
                  </p>
                </div>
                <div className="relative min-w-[220px]">
                  <select
                    id="default-thinking-select"
                    value={defaultThinkingLevel}
                    onChange={(e) => onChangeDefaultThinking(e.target.value as ThinkingLevel)}
                    className="h-9 w-full appearance-none rounded-lg border border-line bg-surface ps-3 pe-9 text-[13px] text-ink focus:border-accent focus:outline-none"
                  >
                    {defaultModel.supportedThinkingLevels.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {copy.chat.thinkingLevels[lvl].label} — {copy.chat.thinkingLevels[lvl].hint}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 end-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-[360px]">
                  <p className="text-[13.5px] font-medium text-ink">
                    {copy.settings.defaults.enterToSend}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">
                    {copy.settings.defaults.enterToSendHint}
                  </p>
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-subtle p-1 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => onChangeEnterToSend(true)}
                    className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                      enterToSend
                        ? 'bg-surface text-ink surface-shadow'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {copy.settings.defaults.on}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeEnterToSend(false)}
                    className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                      !enterToSend
                        ? 'bg-surface text-ink surface-shadow'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {copy.settings.defaults.off}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Local Data */}
          <section className="grid grid-cols-1 gap-4 border-t border-line pt-6 md:grid-cols-[200px_1fr] md:gap-8">
            <h2 className="font-display text-[14px] font-semibold text-ink">
              {copy.settings.sections.data}
            </h2>
            <div className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-[360px]">
                  <p className="text-[13.5px] font-medium text-ink">
                    {copy.settings.data.exportTitle}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">
                    {copy.settings.data.exportHint}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex h-9 items-center gap-2 self-start rounded-lg border border-line-strong bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-hover sm:self-center whitespace-nowrap"
                >
                  {exportedNotice ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-status-ok" />
                      <span>{copy.settings.data.exported}</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.settings.data.exportAction}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-[360px]">
                  <p className="text-[13.5px] font-medium text-ink">
                    {copy.settings.data.resetSamplesTitle}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">
                    {copy.settings.data.resetSamplesHint}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRestore}
                  className="inline-flex h-9 items-center gap-2 self-start rounded-lg border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-hover sm:self-center whitespace-nowrap"
                >
                  {restoredNotice ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-status-ok" />
                      <span>{copy.settings.data.samplesRestored}</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{copy.settings.data.resetSamplesAction}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="border-t border-line pt-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-[360px]">
                    <p className="text-[13.5px] font-medium text-ink">
                      {copy.settings.data.clearTitle}
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-ink-muted">
                      {copy.settings.data.clearHint}
                    </p>
                  </div>
                  {!confirmClear && (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="inline-flex h-9 items-center gap-2 self-start rounded-lg border border-line bg-surface px-3.5 text-[13px] font-medium text-status-err transition-colors hover:bg-status-err-soft sm:self-center whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{copy.settings.data.clearAction}</span>
                    </button>
                  )}
                </div>

                {confirmClear && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-err/30 bg-status-err-soft px-4 py-3 text-[13px]">
                    <span className="text-status-err">{copy.settings.data.clearConfirmText}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleClear}
                        className="inline-flex h-8 items-center rounded-md bg-status-err px-3 text-[12.5px] font-medium text-white hover:opacity-90 whitespace-nowrap"
                      >
                        {copy.settings.data.clearConfirmButton}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="inline-flex h-8 items-center rounded-md border border-line bg-surface px-3 text-[12.5px] text-ink hover:bg-hover whitespace-nowrap"
                      >
                        {copy.settings.data.cancel}
                      </button>
                    </div>
                  </div>
                )}

                {clearedNotice && (
                  <p className="mt-2 text-[12.5px] text-status-ok">
                    {copy.settings.data.clearedNotice}
                  </p>
                )}
              </div>

              <p className="border-t border-line pt-4 text-[12px] text-ink-muted">
                {copy.settings.data.storageNote}
              </p>
            </div>
          </section>

          {/* Team & Workspace Profile Foundation */}
          <section className="grid grid-cols-1 gap-4 border-t border-line pt-6 md:grid-cols-[200px_1fr] md:gap-8">
            <h2 className="flex items-center gap-2 font-display text-[14px] font-semibold text-ink">
              <Users className="h-4 w-4 text-ink-muted" />
              <span>Workspace & Team</span>
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-name" className="block text-[12.5px] font-medium text-ink">
                  Operator name
                </label>
                <input
                  id="profile-name"
                  value={profile.name}
                  onChange={(e) => onChangeProfile({ ...profile, name: e.target.value })}
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-3 text-[13px] text-ink"
                />
              </div>
              <div>
                <label htmlFor="profile-org" className="block text-[12.5px] font-medium text-ink">
                  Organization / Workspace
                </label>
                <input
                  id="profile-org"
                  value={profile.organization}
                  onChange={(e) => onChangeProfile({ ...profile, organization: e.target.value })}
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-3 text-[13px] text-ink"
                />
              </div>
              <div>
                <label htmlFor="profile-role" className="block text-[12.5px] font-medium text-ink">
                  Role
                </label>
                <select
                  id="profile-role"
                  value={profile.role}
                  onChange={(e) =>
                    onChangeProfile({ ...profile, role: e.target.value as WorkspaceProfile['role'] })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-3 text-[13px] text-ink"
                >
                  <option value="Owner">Owner</option>
                  <option value="Admin">Admin</option>
                  <option value="Builder">Builder</option>
                  <option value="Reviewer">Reviewer</option>
                </select>
              </div>
              <div>
                <label htmlFor="profile-currency" className="block text-[12.5px] font-medium text-ink">
                  Display currency
                </label>
                <select
                  id="profile-currency"
                  value={profile.currency}
                  onChange={(e) =>
                    onChangeProfile({
                      ...profile,
                      currency: e.target.value as WorkspaceProfile['currency'],
                    })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-3 text-[13px] text-ink"
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="MAD">MAD (DH)</option>
                  <option value="SAR">SAR (﷼)</option>
                </select>
              </div>
            </div>
          </section>

          {/* Versioned Backup Snapshots */}
          <section className="grid grid-cols-1 gap-4 border-t border-line pt-6 md:grid-cols-[200px_1fr] md:gap-8">
            <h2 className="flex items-center gap-2 font-display text-[14px] font-semibold text-ink">
              <Archive className="h-4 w-4 text-ink-muted" />
              <span>Version Snapshots</span>
            </h2>
            <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={snapshotLabel}
                  onChange={(e) => setSnapshotLabel(e.target.value)}
                  placeholder="Snapshot label (e.g. Before prompt restructure)"
                  className="h-9 flex-1 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink"
                />
                <button
                  type="button"
                  onClick={() => {
                    onCreateSnapshot(
                      snapshotLabel.trim() || `Snapshot ${new Date().toLocaleString()}`
                    );
                    setSnapshotLabel('');
                    setSnapshotSaved(true);
                    window.setTimeout(() => setSnapshotSaved(false), 1800);
                  }}
                  className="h-9 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover whitespace-nowrap"
                >
                  {snapshotSaved ? 'Saved' : 'Save snapshot'}
                </button>
              </div>

              {snapshots.length === 0 ? (
                <p className="text-[12.5px] text-ink-muted">
                  No snapshots saved yet. Snapshots capture conversations, prompts, agents, memories, API definitions, and workflows without secrets.
                </p>
              ) : (
                <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                  {snapshots.map((snap) => (
                    <div
                      key={snap.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[12.5px]"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-ink">{snap.label}</div>
                        <div className="text-ink-muted tabular-nums">
                          {new Date(snap.createdAt).toLocaleString()} · {snap.counts.conversations} chats · {snap.counts.prompts} prompts · {snap.counts.workflows} workflows
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRestoreSnapshot(snap.id)}
                          className="h-7 rounded-md border border-line bg-subtle px-2.5 text-[12px] font-medium text-ink hover:bg-hover"
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSnapshot(snap.id)}
                          aria-label={`Delete snapshot ${snap.label}`}
                          className="h-7 rounded-md border border-line px-2 text-ink-muted hover:text-status-err"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
