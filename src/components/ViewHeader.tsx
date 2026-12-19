import React from 'react';
import { Menu, PanelLeftOpen } from 'lucide-react';
import { CopyDictionary, Locale } from '../lib/i18n';

interface ViewHeaderProps {
  title: string;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
  actions?: React.ReactNode;
}

export function ViewHeader({
  title,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
  actions,
}: ViewHeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-canvas px-4 lg:px-8">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label={copy.sidebar.openMenu}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-secondary hover:bg-hover hover:text-ink lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        {sidebarCollapsed && (
          <button
            type="button"
            onClick={onExpandSidebar}
            aria-label={copy.sidebar.expand}
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-secondary hover:bg-hover hover:text-ink lg:flex"
          >
            <PanelLeftOpen className={`h-4 w-4 ${locale === 'ar' ? 'rotate-180' : ''}`} />
          </button>
        )}
        <h1 className="font-display truncate text-[15px] font-semibold text-ink whitespace-nowrap">
          {title}
        </h1>
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  );
}
