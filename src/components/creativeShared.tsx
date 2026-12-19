import React, { useEffect, useState } from 'react';
import { CopyDictionary, Locale } from '../lib/i18n';
import { ViewHeader } from './ViewHeader';

export interface CreativeViewProps {
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

export function usePersistentState<T>(key: string, createInitial: () => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(key);
      if (stored) return JSON.parse(stored) as T;
    } catch {
      return createInitial();
    }
    return createInitial();
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      return;
    }
  }, [key, value]);
  return [value, setValue] as const;
}

export function downloadText(content: string, mimeType: string, filename: string) {
  downloadBytes(new TextEncoder().encode(content), mimeType, filename);
}

export function downloadBytes(content: Uint8Array, mimeType: string, filename: string) {
  const copy = new Uint8Array(content.length);
  copy.set(content);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function printHtml(html: string) {
  const frame = document.createElement('iframe');
  frame.style.position = 'fixed';
  frame.style.insetInlineEnd = '0';
  frame.style.insetBlockEnd = '0';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  document.body.appendChild(frame);
  const frameDocument = frame.contentDocument;
  if (!frameDocument) {
    frame.remove();
    throw new Error('The print view is unavailable in this browser.');
  }
  frameDocument.open();
  frameDocument.write(html);
  frameDocument.close();
  window.setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    window.setTimeout(() => frame.remove(), 60_000);
  }, 0);
}

export function CreativeLayout({
  title,
  actions,
  children,
  ...props
}: CreativeViewProps & { title: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <ViewHeader
        title={title}
        locale={props.locale}
        copy={props.copy}
        sidebarCollapsed={props.sidebarCollapsed}
        onExpandSidebar={props.onExpandSidebar}
        onOpenMobileMenu={props.onOpenMobileMenu}
        actions={actions}
      />
      <div className="flex min-h-0 flex-1 overflow-x-auto">{children}</div>
    </div>
  );
}

export const fieldClass = 'h-9 w-full rounded-md border border-line bg-canvas px-3 text-[13px] text-ink focus:border-accent';
export const areaClass = 'w-full resize-none rounded-md border border-line bg-canvas px-3 py-2 text-[13px] leading-relaxed text-ink focus:border-accent';
export const secondaryButtonClass = 'inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-line px-2.5 text-[12px] text-ink-secondary hover:bg-hover disabled:opacity-40';
export const primaryButtonClass = 'inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-accent px-2.5 text-[12px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-40';
