import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Database,
  FileText,
  FolderOpen,
  Gauge,
  GitBranch,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Mic,
  Moon,
  PanelLeftClose,
  Palette,
  Presentation,
  Pencil,
  PenTool,
  Plug,
  Puzzle,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Sun,
  Trash2,
  Video,
  Workflow,
  X,
  User,
} from 'lucide-react';
import { Conversation, groupConversationsByDate, filterConversations } from '../lib/conversations';
import { CopyDictionary, Locale } from '../lib/i18n';

export type WorkspaceView =
  | 'chat'
  | 'design'
  | 'brands'
  | 'account'
  | 'documents'
  | 'presentations'
  | 'whiteboard'
  | 'websites'
  | 'skills'
  | 'admin'
  | 'models'
  | 'prompts'
  | 'agents'
  | 'benchmark'
  | 'image'
  | 'video'
  | 'audio'
  | 'library'
  | 'support'
  | 'knowledge'
  | 'code'
  | 'github'
  | 'apihub'
  | 'workflows'
  | 'ecosystem'
  | 'usage'
  | 'settings';

interface SidebarProps {
  activeView: WorkspaceView;
  onNavigate: (view: WorkspaceView) => void;
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  locale: Locale;
  onToggleLocale: () => void;
  effectiveTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  copy: CopyDictionary;
  unreadNotifications?: number;
  onOpenNotifications?: () => void;
  isAdmin?: boolean;
  onCollapse?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function BrandMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-accent"
    >
      <path d="M12 2.5L14.35 9.65L21.5 12L14.35 14.35L12 21.5L9.65 14.35L2.5 12L9.65 9.65L12 2.5Z" fill="currentColor" />
      <circle cx="18.5" cy="5.5" r="2" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

interface NavGroupConfig {
  id: 'core' | 'studios' | 'build' | 'automation' | 'operations';
  label: string;
  items: Array<{ id: WorkspaceView; label: string; icon: React.ReactNode }>;
}

export function Sidebar({
  activeView,
  onNavigate,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onDeleteConversation,
  searchQuery,
  onSearchChange,
  locale,
  onToggleLocale,
  effectiveTheme,
  onToggleTheme,
  copy,
  isAdmin = false,
  onCollapse,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    core: true,
    studios: false,
    build: true,
    automation: false,
    operations: false,
  });

  const filtered = filterConversations(conversations, searchQuery);
  const grouped = groupConversationsByDate(filtered);

  const navGroups: NavGroupConfig[] = [
    {
      id: 'core',
      label: copy.navGroups.core,
      items: [
        { id: 'chat', label: copy.nav.chat, icon: <MessageSquare className="h-4 w-4 shrink-0" /> },
        { id: 'design', label: copy.nav.design, icon: <PenTool className="h-4 w-4 shrink-0" /> },
        { id: 'brands', label: copy.nav.brands, icon: <Palette className="h-4 w-4 shrink-0" /> },
        { id: 'documents', label: copy.nav.documents, icon: <FileText className="h-4 w-4 shrink-0" /> },
        { id: 'presentations', label: copy.nav.presentations, icon: <Presentation className="h-4 w-4 shrink-0" /> },
        { id: 'models', label: copy.nav.models, icon: <Layers className="h-4 w-4 shrink-0" /> },
        { id: 'prompts', label: copy.nav.prompts, icon: <BookOpen className="h-4 w-4 shrink-0" /> },
        { id: 'agents', label: copy.nav.agents, icon: <Bot className="h-4 w-4 shrink-0" /> },
        { id: 'benchmark', label: copy.nav.benchmark, icon: <Gauge className="h-4 w-4 shrink-0" /> },
      ],
    },
    {
      id: 'studios',
      label: copy.navGroups.studios,
      items: [
        { id: 'image', label: copy.nav.image, icon: <ImageIcon className="h-4 w-4 shrink-0" /> },
        { id: 'video', label: copy.nav.video, icon: <Video className="h-4 w-4 shrink-0" /> },
        { id: 'audio', label: copy.nav.audio, icon: <Mic className="h-4 w-4 shrink-0" /> },
        { id: 'library', label: copy.nav.library, icon: <FolderOpen className="h-4 w-4 shrink-0" /> },
      ],
    },
    {
      id: 'build',
      label: copy.navGroups.build,
      items: [
        { id: 'whiteboard', label: copy.nav.whiteboard, icon: <PenTool className="h-4 w-4 shrink-0" /> },
        { id: 'websites', label: copy.nav.websites, icon: <Globe className="h-4 w-4 shrink-0" /> },
        { id: 'skills', label: copy.nav.skills, icon: <Puzzle className="h-4 w-4 shrink-0" /> },
        { id: 'knowledge', label: copy.nav.knowledge, icon: <Database className="h-4 w-4 shrink-0" /> },
        { id: 'code', label: copy.nav.code, icon: <Code2 className="h-4 w-4 shrink-0" /> },
        { id: 'github', label: copy.nav.github, icon: <GitBranch className="h-4 w-4 shrink-0" /> },
      ],
    },
    {
      id: 'automation',
      label: copy.navGroups.automation,
      items: [
        { id: 'apihub', label: copy.nav.apihub, icon: <Plug className="h-4 w-4 shrink-0" /> },
        { id: 'workflows', label: copy.nav.workflows, icon: <Workflow className="h-4 w-4 shrink-0" /> },
        { id: 'ecosystem', label: copy.nav.ecosystem, icon: <Store className="h-4 w-4 shrink-0" /> },
      ],
    },
    {
      id: 'operations',
      label: copy.navGroups.operations,
      items: [
        ...(isAdmin ? [{ id: 'admin' as WorkspaceView, label: copy.nav.admin, icon: <ShieldCheck className="h-4 w-4 shrink-0" /> }] : []),
        { id: 'support', label: copy.nav.support, icon: <HelpCircle className="h-4 w-4 shrink-0" /> },
        { id: 'account', label: copy.nav.account, icon: <User className="h-4 w-4 shrink-0" /> },
        { id: 'usage', label: copy.nav.usage, icon: <BarChart3 className="h-4 w-4 shrink-0" /> },
        { id: 'settings', label: copy.nav.settings, icon: <Settings className="h-4 w-4 shrink-0" /> },
      ],
    },
  ];

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const startRename = (conv: Conversation) => {
    setEditingId(conv.id);
    setDraftTitle(conv.title);
  };

  const commitRename = () => {
    if (editingId && draftTitle.trim()) {
      onRenameConversation(editingId, draftTitle.trim());
    }
    setEditingId(null);
    setDraftTitle('');
  };

  const sidebarContent = (
    <aside
      aria-label={copy.brand}
      className="flex h-full w-[264px] shrink-0 flex-col border-e border-line bg-sidebar text-ink select-none"
    >
      {/* Top brand row */}
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <button
          type="button"
          onClick={() => {
            onNavigate('chat');
            onCloseMobile?.();
          }}
          className="flex items-center gap-2.5 text-start focus-visible:rounded-md"
        >
          <BrandMark />
          <span className="font-display text-[14.5px] font-semibold tracking-tight text-ink whitespace-nowrap">
            {copy.brand}
          </span>
        </button>

        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={copy.sidebar.closeMenu}
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary transition-colors hover:bg-hover hover:text-ink lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        ) : onCollapse ? (
          <button
            type="button"
            onClick={onCollapse}
            aria-label={copy.sidebar.collapse}
            title={copy.sidebar.collapse}
            className="hidden h-8 w-8 items-center justify-center rounded-md text-ink-secondary transition-colors hover:bg-hover hover:text-ink lg:flex"
          >
            <PanelLeftClose className={`h-4 w-4 ${locale === 'ar' ? 'rotate-180' : ''}`} />
          </button>
        ) : null}
      </div>

      {/* Primary New Chat button */}
      <div className="shrink-0 px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile?.();
          }}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-accent px-3 text-[13px] font-medium text-accent-ink transition-colors hover:bg-accent-hover whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>{copy.sidebar.newChat}</span>
        </button>
      </div>

      {/* Scrollable grouped navigation + conversation history */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-3">
        <nav aria-label="Workspace sections" className="space-y-2 pb-3 border-b border-line">
          {navGroups.map((group) => {
            const hasActive = group.items.some((item) => item.id === activeView);
            const isOpen = openGroups[group.id] || hasActive;
            return (
              <div key={group.id}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between rounded px-2 py-1 text-[11.5px] font-medium text-ink-muted hover:text-ink"
                >
                  <span>{group.label}</span>
                  {isOpen ? (
                    <ChevronDown className="h-3 w-3 shrink-0" />
                  ) : (
                    <ChevronRight className={`h-3 w-3 shrink-0 ${locale === 'ar' ? 'rotate-180' : ''}`} />
                  )}
                </button>
                {isOpen && (
                  <div className="mt-0.5 space-y-0.5">
                    {group.items.map((item) => {
                      const active = activeView === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onNavigate(item.id);
                            onCloseMobile?.();
                          }}
                          aria-current={active ? 'page' : undefined}
                          className={`flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-surface font-medium text-ink surface-shadow'
                              : 'font-normal text-ink-secondary hover:bg-hover hover:text-ink'
                          }`}
                        >
                          <span className={active ? 'text-accent' : 'text-ink-muted'}>
                            {item.icon}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Search & conversation list */}
        <div className="pt-3">
          <div className="relative mb-2.5">
            <Search className="pointer-events-none absolute top-1/2 start-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={copy.sidebar.searchPlaceholder}
              aria-label={copy.sidebar.searchPlaceholder}
              className="h-8 w-full rounded-md border border-line bg-surface ps-8 pe-2.5 text-[12.5px] text-ink placeholder:text-ink-muted transition-colors focus:border-accent"
            />
          </div>

          {conversations.length === 0 ? (
            <p className="px-2 py-4 text-center text-[12.5px] text-ink-muted">
              {copy.sidebar.emptyHistory}
            </p>
          ) : grouped.length === 0 ? (
            <p className="px-2 py-4 text-center text-[12.5px] text-ink-muted">
              {copy.sidebar.noMatches}
            </p>
          ) : (
            <div className="space-y-4">
              {grouped.map((group) => (
                <div key={group.key}>
                  <div className="mb-1 px-2 text-[11.5px] font-medium text-ink-muted">
                    {copy.sidebar.groups[group.key]}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((conv) => {
                      const isActive = activeView === 'chat' && activeConversationId === conv.id;
                      const isEditing = editingId === conv.id;

                      if (isEditing) {
                        return (
                          <div key={conv.id} className="flex items-center gap-1 rounded-md bg-surface p-1 border border-accent">
                            <input
                              type="text"
                              autoFocus
                              value={draftTitle}
                              onChange={(e) => setDraftTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitRename();
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                              aria-label={copy.sidebar.renameChat}
                              className="min-w-0 flex-1 bg-transparent px-1.5 py-0.5 text-[12.5px] text-ink focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={commitRename}
                              aria-label={copy.sidebar.saveName}
                              className="rounded p-1 text-accent hover:bg-accent-soft"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label={copy.sidebar.cancel}
                              className="rounded p-1 text-ink-muted hover:bg-hover"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={conv.id}
                          className={`group flex h-8 items-center gap-1 rounded-md px-2 transition-colors ${
                            isActive
                              ? 'bg-hover text-ink font-medium'
                              : 'text-ink-secondary hover:bg-hover/70 hover:text-ink'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectConversation(conv.id);
                              onCloseMobile?.();
                            }}
                            className="min-w-0 flex-1 truncate text-start text-[12.5px]"
                          >
                            <span dir="auto">{conv.title || copy.sidebar.newChat}</span>
                          </button>
                          <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex group-focus-within:flex">
                            <button
                              type="button"
                              onClick={() => startRename(conv)}
                              aria-label={`${copy.sidebar.renameChat}: ${conv.title}`}
                              className="rounded p-1 text-ink-muted hover:bg-surface hover:text-ink"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteConversation(conv.id)}
                              aria-label={`${copy.sidebar.deleteChat}: ${conv.title}`}
                              className="rounded p-1 text-ink-muted hover:bg-surface hover:text-status-err"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer utility switches */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-line px-3 py-2.5">
        <button
          type="button"
          onClick={onToggleLocale}
          className="inline-flex h-8 items-center rounded-md px-2.5 text-[12.5px] font-medium text-ink-secondary transition-colors hover:bg-hover hover:text-ink whitespace-nowrap"
        >
          {copy.sidebar.languageSwitch}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={effectiveTheme === 'dark' ? copy.sidebar.themeToLight : copy.sidebar.themeToDark}
          title={effectiveTheme === 'dark' ? copy.sidebar.themeToLight : copy.sidebar.themeToDark}
          className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink whitespace-nowrap"
        >
          {effectiveTheme === 'dark' ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          )}
          <span>{effectiveTheme === 'dark' ? copy.settings.appearance.light : copy.settings.appearance.dark}</span>
        </button>
      </div>
    </aside>
  );

  if (mobileOpen) {
    return (
      <div className="fixed inset-0 z-50 flex lg:hidden">
        <div
          className="fixed inset-0 bg-ink/25 backdrop-blur-[1px]"
          aria-hidden="true"
          onClick={onCloseMobile}
        />
        <div className="relative z-10 h-full animate-fade-settle">{sidebarContent}</div>
      </div>
    );
  }

  return sidebarContent;
}
