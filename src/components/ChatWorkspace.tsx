import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Bell,
  Check,
  Copy,
  Database,
  FileText,
  Menu,
  PanelLeftOpen,
  Paperclip,
  RotateCcw,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import { Attachment, Conversation, createId, formatFileSize } from '../lib/conversations';
import { ModelId, ThinkingLevel, getModelById } from '../lib/models';
import { CopyDictionary, Locale, ReadingSize } from '../lib/i18n';
import { STARTER_PROMPTS } from '../lib/seedData';
import { detectTextDirection } from '../lib/markdown';
import { AgentProfile } from '../lib/agents';
import { MarkdownRenderer } from './MarkdownRenderer';
import { ModelSelector } from './ModelSelector';

interface ChatWorkspaceProps {
  conversation: Conversation;
  onUpdateModel: (modelId: ModelId) => void;
  onUpdateThinkingLevel: (level: ThinkingLevel) => void;
  onUpdateSystemInstruction: (instruction: string) => void;
  onSendMessage: (text: string, attachments: Attachment[]) => void;
  onRetryLast: () => void;
  onStopStreaming: () => void;
  isStreaming: boolean;
  serverConfigured: boolean | null;
  enterToSend: boolean;
  readingSize: ReadingSize;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
  pendingStarter?: string;
  onClearPendingStarter?: () => void;
  agents?: AgentProfile[];
  knowledgeEnabled?: boolean;
  onToggleKnowledge?: () => void;
  memoryCount?: number;
  unreadNotifications?: number;
  onOpenNotifications?: () => void;
}

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

export function ChatWorkspace({
  conversation,
  onUpdateModel,
  onUpdateThinkingLevel,
  onUpdateSystemInstruction,
  onSendMessage,
  onRetryLast,
  onStopStreaming,
  isStreaming,
  serverConfigured,
  enterToSend,
  readingSize,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
  pendingStarter,
  onClearPendingStarter,
  knowledgeEnabled = false,
  onToggleKnowledge,
  memoryCount = 0,
  unreadNotifications = 0,
  onOpenNotifications,
}: ChatWorkspaceProps) {
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const prevConvIdRef = useRef<string>(conversation.id);
  const prevMsgCountRef = useRef<number>(conversation.messages.length);

  useEffect(() => {
    if (pendingStarter) {
      setDraft(pendingStarter);
      onClearPendingStarter?.();
      window.setTimeout(() => textareaRef.current?.focus(), 0);
    }
  }, [pendingStarter, onClearPendingStarter]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [draft]);

  useEffect(() => {
    const switchedConversation = prevConvIdRef.current !== conversation.id;
    const messageAppended = conversation.messages.length > prevMsgCountRef.current;

    if (switchedConversation) {
      if (mainScrollRef.current) {
        mainScrollRef.current.scrollTop = 0;
      }
    } else if (messageAppended || isStreaming) {
      scrollEndRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth', block: 'end' });
    }

    prevConvIdRef.current = conversation.id;
    prevMsgCountRef.current = conversation.messages.length;
  }, [conversation.id, conversation.messages.length, isStreaming]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setAttachmentError(null);
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const added: Attachment[] = [];
    for (const file of files) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setAttachmentError(copy.chat.fileLimitError);
        continue;
      }

      if (file.type.startsWith('image/')) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = String(reader.result || '');
            resolve(result.includes(',') ? result.split(',')[1] : result);
          };
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        added.push({
          id: createId('att'),
          name: file.name,
          mimeType: file.type,
          kind: 'image',
          data: base64,
          size: file.size,
        });
      } else if (
        file.type.startsWith('text/') ||
        /\.(md|txt|json|csv|ts|tsx|js|jsx|py|html|css|sql|yaml|yml)$/i.test(file.name)
      ) {
        const text = await file.text();
        added.push({
          id: createId('att'),
          name: file.name,
          mimeType: file.type || 'text/plain',
          kind: 'text',
          data: text,
          size: file.size,
        });
      } else {
        setAttachmentError(copy.chat.fileLimitError);
      }
    }

    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added].slice(0, 4));
    }
  };

  const handleSubmit = () => {
    if (isStreaming) return;
    if (!draft.trim() && attachments.length === 0) return;
    onSendMessage(draft.trim(), attachments);
    setDraft('');
    setAttachments([]);
    setAttachmentError(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter') {
      if (enterToSend && !e.shiftKey && !e.nativeEvent.isComposing) {
        e.preventDefault();
        handleSubmit();
      } else if (!enterToSend && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        handleSubmit();
      }
    }
  };

  const handleCopyMessage = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(id);
      window.setTimeout(() => setCopiedMessageId(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const totalCharacters = conversation.messages.reduce((sum, m) => sum + m.content.length, 0);
  const currentModel = getModelById(conversation.modelId);
  const starterList = STARTER_PROMPTS[locale] ?? STARTER_PROMPTS.en;
  const isEmpty = conversation.messages.length === 0;

  return (
    <div className="flex h-full min-w-0 flex-1 bg-canvas">
      {/* Main conversation column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact workspace header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-canvas px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label={copy.sidebar.openMenu}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-secondary transition-colors hover:bg-hover hover:text-ink lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            {sidebarCollapsed && (
              <button
                type="button"
                onClick={onExpandSidebar}
                aria-label={copy.sidebar.expand}
                title={copy.sidebar.expand}
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-secondary transition-colors hover:bg-hover hover:text-ink lg:flex"
              >
                <PanelLeftOpen className={`h-4 w-4 ${locale === 'ar' ? 'rotate-180' : ''}`} />
              </button>
            )}

            <ModelSelector
              selectedModelId={conversation.modelId}
              selectedThinkingLevel={conversation.thinkingLevel}
              onSelectModel={onUpdateModel}
              onSelectThinkingLevel={onUpdateThinkingLevel}
              locale={locale}
              copy={copy}
              placement="bottom"
            />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {onToggleKnowledge && (
              <button
                type="button"
                onClick={onToggleKnowledge}
                aria-pressed={knowledgeEnabled}
                title={
                  locale === 'ar'
                    ? 'إرفاق الذكريات المفعّلة ومقتطفات الملفات المفهرسة'
                    : locale === 'fr'
                      ? 'Joindre les mémoires actives et les extraits indexés'
                      : 'Attach enabled memories & relevant indexed folder snippets'
                }
                className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                  knowledgeEnabled
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-surface text-ink-secondary hover:bg-hover hover:text-ink'
                }`}
              >
                <Database className="h-3.5 w-3.5" />
                <span className="hidden md:inline">
                  {locale === 'ar'
                    ? `الذاكرة ${knowledgeEnabled ? `(${memoryCount})` : 'متوقفة'}`
                    : locale === 'fr'
                      ? `Mémoire ${knowledgeEnabled ? `(${memoryCount})` : 'Off'}`
                      : `Memory ${knowledgeEnabled ? `(${memoryCount})` : 'Off'}`}
                </span>
              </button>
            )}

            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label={
                  locale === 'ar'
                    ? 'فتح المهام والتنبيهات'
                    : locale === 'fr'
                      ? 'Ouvrir les tâches et notifications'
                      : 'Open tasks and notifications'
                }
                className="inline-flex h-8 items-center gap-1 rounded-md border border-line bg-surface px-2.5 text-[12px] font-medium text-ink-secondary transition-colors hover:bg-hover hover:text-ink whitespace-nowrap"
              >
                <Bell className="h-3.5 w-3.5" />
                {unreadNotifications > 0 && (
                  <span className="tabular-nums text-accent">{unreadNotifications}</span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setInspectorOpen((prev) => !prev)}
              aria-expanded={inspectorOpen}
              aria-label={inspectorOpen ? copy.chat.inspectorClose : copy.chat.inspectorOpen}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                inspectorOpen
                  ? 'border-line-strong bg-hover text-ink'
                  : 'border-line bg-surface text-ink-secondary hover:bg-hover hover:text-ink'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{copy.chat.inspectorOpen}</span>
            </button>
          </div>
        </header>

        {/* Scrollable reading canvas */}
        <main ref={mainScrollRef} className="flex-1 overflow-y-auto px-4 lg:px-8">
          <div className="mx-auto flex min-h-full w-full max-w-[740px] flex-col py-8">
            {serverConfigured === false && (
              <div className="mb-6 flex items-start gap-3 rounded-lg border border-line bg-subtle px-4 py-3 text-[13px] text-ink-secondary">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-warn" />
                <div className="min-w-0">
                  <p className="font-medium text-ink">{copy.chat.keyNoticeTitle}</p>
                  <p className="mt-0.5 leading-[1.5]">{copy.chat.keyNoticeBody}</p>
                </div>
              </div>
            )}

            {isEmpty ? (
              <div className="my-auto py-10 animate-fade-settle">
                <h1 className="font-display text-[26px] font-semibold tracking-tight text-ink sm:text-[28px] text-balance">
                  {copy.chat.emptyTitle}
                </h1>
                <p className="mt-2 max-w-[56ch] text-[15px] leading-[1.6] text-ink-secondary">
                  {copy.chat.emptySubtitle}
                </p>

                <div className="mt-8 border-t border-line pt-5">
                  <p className="mb-3 text-[12px] font-medium text-ink-muted">
                    {copy.chat.starterHeading}
                  </p>
                  <div className="grid grid-cols-1 gap-y-1 sm:grid-cols-2 sm:gap-x-6">
                    {starterList.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => {
                          setDraft(starter);
                          textareaRef.current?.focus();
                        }}
                        className="group flex items-center justify-between border-b border-line py-3 text-start text-[13.5px] text-ink-secondary transition-colors hover:text-ink"
                      >
                        <span className="pe-3">{starter}</span>
                        <ArrowUp
                          className={`h-3.5 w-3.5 shrink-0 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100 ${
                            locale === 'ar' ? '-rotate-45' : 'rotate-45'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-8 pb-6">
                {conversation.messages.map((msg, idx) => {
                  const isLast = idx === conversation.messages.length - 1;
                  if (msg.role === 'user') {
                    const dir = detectTextDirection(msg.content);
                    return (
                      <article
                        key={msg.id}
                        aria-label={copy.chat.userLabel}
                        className="ms-auto max-w-[85%] rounded-xl border border-line bg-subtle px-4 py-3 text-ink sm:max-w-[78%]"
                      >
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mb-2.5 flex flex-wrap gap-2">
                            {msg.attachments.map((att) => (
                              <div
                                key={att.id}
                                className="flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] text-ink-secondary"
                              >
                                {att.kind === 'image' ? (
                                  <img
                                    src={`data:${att.mimeType};base64,${att.data}`}
                                    alt={att.name}
                                    className="h-8 w-8 rounded object-cover"
                                  />
                                ) : (
                                  <FileText className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                                )}
                                <span className="max-w-[160px] truncate">{att.name}</span>
                                <span className="text-ink-muted tabular-nums">
                                  {formatFileSize(att.size)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        <p
                          dir={dir}
                          className={`whitespace-pre-wrap leading-[1.65] text-ink ${
                            readingSize === 'compact' ? 'text-[14px]' : 'text-[15px]'
                          }`}
                        >
                          {msg.content}
                        </p>
                      </article>
                    );
                  }

                  const msgModel = getModelById(msg.modelId ?? conversation.modelId);
                  const isEmptyStreaming = isStreaming && isLast && !msg.content && !msg.error;

                  return (
                    <article
                      key={msg.id}
                      aria-label={msgModel.name}
                      className="group space-y-2"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-[12px] text-ink-muted">
                          <span className="font-medium text-ink-secondary">
                            {locale === 'ar' ? msgModel.nameAr : msgModel.name}
                          </span>
                          {msg.thinkingLevel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{copy.chat.thinkingLevels[msg.thinkingLevel].label}</span>
                            </>
                          )}
                        </div>
                        {msg.content && !isStreaming && (
                          <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg.id, msg.content)}
                              className="inline-flex h-7 items-center gap-1 rounded px-2 text-[12px] text-ink-muted transition-colors hover:bg-hover hover:text-ink"
                              aria-label={copy.chat.copy}
                            >
                              {copiedMessageId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-status-ok" />
                                  <span>{copy.chat.copied}</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>{copy.chat.copy}</span>
                                </>
                              )}
                            </button>
                            {isLast && (
                              <button
                                type="button"
                                onClick={onRetryLast}
                                className="inline-flex h-7 items-center gap-1 rounded px-2 text-[12px] text-ink-muted transition-colors hover:bg-hover hover:text-ink"
                                aria-label={copy.chat.regenerate}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>{copy.chat.regenerate}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {isEmptyStreaming ? (
                        <p className="py-1 text-[14px] text-ink-muted">{copy.chat.working}</p>
                      ) : msg.content ? (
                        <MarkdownRenderer
                          content={msg.content}
                          copyLabel={copy.chat.copy}
                          copiedLabel={copy.chat.copied}
                          compact={readingSize === 'compact'}
                        />
                      ) : null}

                      {msg.error && (
                        <div className="mt-2 flex flex-col gap-2.5 rounded-lg border border-status-err/30 bg-status-err-soft px-4 py-3 text-[13.5px] text-status-err sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-start gap-2.5">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{msg.error}</span>
                          </div>
                          {isLast && (
                            <button
                              type="button"
                              onClick={onRetryLast}
                              className="inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded-md border border-status-err/40 bg-surface px-3 text-[12.5px] font-medium text-ink transition-colors hover:bg-hover sm:self-center whitespace-nowrap"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>{copy.chat.retry}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
                <div ref={scrollEndRef} />
              </div>
            )}
          </div>
        </main>

        {/* Bottom composer */}
        <footer className="shrink-0 bg-canvas px-4 pb-4 pt-2 lg:px-8">
          <div className="mx-auto w-full max-w-[740px]">
            {attachmentError && (
              <p className="mb-2 text-[12.5px] text-status-err">{attachmentError}</p>
            )}

            <div className="rounded-xl border border-line bg-surface surface-shadow transition-colors focus-within:border-line-strong">
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2 border-b border-line px-3.5 py-2.5">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center gap-2 rounded-md border border-line bg-subtle ps-2 pe-1 py-1 text-[12px] text-ink-secondary"
                    >
                      {att.kind === 'image' ? (
                        <img
                          src={`data:${att.mimeType};base64,${att.data}`}
                          alt={att.name}
                          className="h-6 w-6 rounded object-cover"
                        />
                      ) : (
                        <FileText className="h-3.5 w-3.5 text-ink-muted" />
                      )}
                      <span className="max-w-[140px] truncate">{att.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                        }
                        aria-label={`${copy.chat.removeAttachment}: ${att.name}`}
                        className="rounded p-0.5 text-ink-muted hover:bg-hover hover:text-ink"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <textarea
                ref={textareaRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={copy.chat.composerPlaceholder}
                aria-label={copy.chat.composerPlaceholder}
                rows={1}
                dir={draft.trim() ? detectTextDirection(draft) : locale === 'ar' ? 'rtl' : 'ltr'}
                className="block max-h-[220px] min-h-[54px] w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[14.5px] leading-[1.55] text-ink placeholder:text-ink-muted focus:outline-none"
              />

              <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
                <div className="flex items-center gap-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,.txt,.md,.json,.csv,.ts,.tsx,.js,.jsx,.py,.html,.css,.sql,.yaml,.yml"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label={copy.chat.attach}
                    title={copy.chat.attach}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>

                  <span className="hidden ps-2 text-[12px] text-ink-muted sm:inline">
                    {locale === 'ar' ? currentModel.nameAr : currentModel.name}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {copy.chat.thinkingLevels[conversation.thinkingLevel].label}
                  </span>
                </div>

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={onStopStreaming}
                    aria-label={copy.chat.stop}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-ink px-3 text-[12.5px] font-medium text-canvas transition-opacity hover:opacity-90 whitespace-nowrap"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>{copy.chat.stop}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={!draft.trim() && attachments.length === 0}
                    aria-label={copy.chat.send}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[12.5px] font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-hover disabled:text-ink-muted whitespace-nowrap"
                  >
                    <span>{copy.chat.send}</span>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <p className="mt-2 text-center text-[11.5px] text-ink-muted">{copy.chat.enterHint}</p>
          </div>
        </footer>
      </div>

      {/* Collapsible inline-end Session Inspector */}
      {inspectorOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-ink/25 backdrop-blur-[1px] lg:hidden"
            aria-hidden="true"
            onClick={() => setInspectorOpen(false)}
          />
          <aside
            aria-label={copy.chat.inspectorTitle}
            className="fixed inset-y-0 end-0 z-50 flex h-full w-[300px] max-w-[88vw] shrink-0 flex-col border-s border-line bg-sidebar lg:static lg:z-auto lg:max-w-none animate-fade-settle"
          >
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <h2 className="text-[13.5px] font-semibold text-ink">{copy.chat.inspectorTitle}</h2>
              <button
                type="button"
                onClick={() => setInspectorOpen(false)}
                aria-label={copy.chat.inspectorClose}
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-hover hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-4">
              <div>
                <label
                  htmlFor="session-system-instruction"
                  className="block text-[12.5px] font-medium text-ink"
                >
                  {copy.chat.systemInstructionLabel}
                </label>
                <p className="mt-1 text-[12px] leading-[1.5] text-ink-muted">
                  {copy.chat.systemInstructionHint}
                </p>
                <textarea
                  id="session-system-instruction"
                  value={conversation.systemInstruction}
                  onChange={(e) => onUpdateSystemInstruction(e.target.value)}
                  placeholder={copy.chat.systemInstructionPlaceholder}
                  rows={7}
                  dir="auto"
                  className="mt-2.5 w-full resize-y rounded-lg border border-line bg-surface p-3 text-[13px] leading-[1.55] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
              </div>

              <div className="border-t border-line pt-4">
                <div className="mb-2.5 text-[12.5px] font-medium text-ink">
                  {copy.chat.thinkingLabel}
                </div>
                <div className="space-y-1">
                  {currentModel.supportedThinkingLevels.map((level) => {
                    const active = conversation.thinkingLevel === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => onUpdateThinkingLevel(level)}
                        className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-start text-[12.5px] transition-colors ${
                          active
                            ? 'bg-surface font-medium text-ink surface-shadow'
                            : 'text-ink-secondary hover:bg-hover hover:text-ink'
                        }`}
                      >
                        <span>{copy.chat.thinkingLevels[level].label}</span>
                        <span className="text-[11.5px] text-ink-muted">
                          {copy.chat.thinkingLevels[level].hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-line pt-4">
                <div className="mb-2.5 text-[12.5px] font-medium text-ink">
                  {copy.chat.sessionDetails}
                </div>
                <dl className="space-y-2 text-[12.5px]">
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-muted">{copy.chat.messagesCount}</dt>
                    <dd className="font-mono text-ink tabular-nums">
                      {conversation.messages.length}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-muted">{copy.chat.charactersCount}</dt>
                    <dd className="font-mono text-ink tabular-nums">
                      {totalCharacters.toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US')}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-muted">{copy.chat.modelLabel}</dt>
                    <dd className="font-mono text-[11.5px] text-ink">{currentModel.id}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
