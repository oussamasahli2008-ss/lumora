import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  Cloud,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Image as ImageIcon,
  Layers,
  Lock,
  Loader2,
  Minus,
  Plus,
  Redo2,
  Sparkles,
  Square,
  Trash2,
  Type,
  Users,
  Undo2,
  Upload,
} from 'lucide-react';
import type { AccountProject, AccountProjectSummary, AccountUser } from '../lib/account';
import { CopyDictionary, Locale } from '../lib/i18n';
import {
  DESIGN_TEMPLATES,
  DesignDocument,
  DesignElement,
  DesignElementPatch,
  DesignPage,
  DesignShapeKind,
  DesignTemplateInfo,
  addElementToPage,
  addPage,
  createBlankDocument,
  createDesignId,
  createImageElement,
  createPage,
  createShapeElement,
  createTemplateDocument,
  createTextElement,
  documentToSvg,
  duplicateElementInPage,
  duplicatePage,
  moveElementLayer,
  parseDesignDocument,
  removeElementFromPage,
  removePage,
  serializeDesignDocument,
  updateDocumentName,
  updateElementInPage,
  updatePage,
  validateDesignDocument,
} from '../lib/design';
import { ViewHeader } from './ViewHeader';
import { downloadBytes, printHtml } from './creativeShared';
import { createDesignPdf } from '../lib/pdfExport';
import { applyBrandKit, loadActiveBrandKit } from '../lib/brand';

const STORAGE_KEY = 'lumora_design_document_v1';
const MAX_HISTORY = 60;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface DesignStudioViewProps {
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
  onRecordUsage: (entry: {
    category: 'design';
    modelId: string;
    inputText: string;
    outputText: string;
    durationMs: number;
    ok: boolean;
    error?: string;
  }) => void;
  accountUser: AccountUser | null;
  accountCsrfToken: string;
  onOpenAccount: () => void;
}

interface EditorState {
  document: DesignDocument;
  past: DesignDocument[];
  future: DesignDocument[];
}

type EditorAction =
  | { type: 'commit'; updater: (document: DesignDocument) => DesignDocument }
  | { type: 'replace'; document: DesignDocument }
  | { type: 'undo' }
  | { type: 'redo' };

interface DragState {
  elementId: string;
  pageId: string;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
}

function createInitialEditorState(): EditorState {
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) return { document: parseDesignDocument(stored), past: [], future: [] };
    } catch {
      return { document: createTemplateDocument('social-post'), past: [], future: [] };
    }
  }
  return { document: createTemplateDocument('social-post'), past: [], future: [] };
}

function editorReducer(state: EditorState, action: EditorAction): EditorState {
  if (action.type === 'commit') {
    const next = action.updater(state.document);
    if (next === state.document) return state;
    return {
      document: next,
      past: [...state.past, state.document].slice(-MAX_HISTORY),
      future: [],
    };
  }
  if (action.type === 'replace') {
    return {
      document: action.document,
      past: [...state.past, state.document].slice(-MAX_HISTORY),
      future: [],
    };
  }
  if (action.type === 'undo') {
    const previous = state.past[state.past.length - 1];
    if (!previous) return state;
    return {
      document: previous,
      past: state.past.slice(0, -1),
      future: [state.document, ...state.future].slice(0, MAX_HISTORY),
    };
  }
  const next = state.future[0];
  if (!next) return state;
  return {
    document: next,
    past: [...state.past, state.document].slice(-MAX_HISTORY),
    future: state.future.slice(1),
  };
}

function downloadText(content: string, mimeType: string, filename: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

async function downloadSvgAsPng(svg: string, filename: string, width: number, height: number) {
  const svgUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('The SVG could not be rendered.'));
      image.src = svgUrl;
    });
    const canvas = window.document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas rendering is unavailable.');
    context.drawImage(image, 0, 0, width, height);
    const png = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed.'))), 'image/png');
    });
    const pngUrl = URL.createObjectURL(png);
    const anchor = window.document.createElement('a');
    anchor.href = pngUrl;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(pngUrl), 0);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-medium text-ink-muted">{label}</span>
      <input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) {
            const bounded = Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min ?? Number.NEGATIVE_INFINITY, next));
            onChange(bounded);
          }
        }}
        className="h-8 w-full rounded-md border border-line bg-canvas px-2 text-[12px] text-ink focus:border-accent"
      />
    </label>
  );
}

function TextField({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-medium text-ink-muted">{label}</span>
      {multiline ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={4}
          className="w-full resize-none rounded-md border border-line bg-canvas px-2 py-2 text-[12px] leading-relaxed text-ink focus:border-accent"
        />
      ) : (
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-8 w-full rounded-md border border-line bg-canvas px-2 text-[12px] text-ink focus:border-accent"
        />
      )}
    </label>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-medium text-ink-muted">{label}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-[10px] text-ink-muted">{value}</span>
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'}
          onChange={(event) => onChange(event.target.value)}
          className="h-7 w-8 cursor-pointer rounded border border-line bg-canvas p-0.5"
          aria-label={label}
        />
      </span>
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-medium text-ink-muted">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 w-full rounded-md border border-line bg-canvas px-2 text-[12px] text-ink focus:border-accent"
      >
        {children}
      </select>
    </label>
  );
}

function CanvasElement({
  element,
  selected,
  drag,
  onSelect,
  onDragStart,
}: {
  element: DesignElement;
  selected: boolean;
  drag?: DragState;
  onSelect: (id: string) => void;
  onDragStart: (event: React.PointerEvent, element: DesignElement) => void;
}) {
  if (!element.visible) return null;
  const dragging = drag?.elementId === element.id;
  const x = dragging ? drag.x : element.x;
  const y = dragging ? drag.y : element.y;
  const base: React.CSSProperties = {
    position: 'absolute',
    left: x,
    top: y,
    width: element.width,
    height: element.height,
    opacity: element.opacity,
    transform: `rotate(${element.rotation}deg)`,
    outline: selected ? '2px solid #8b5cf6' : undefined,
    outlineOffset: 4,
    cursor: element.locked ? 'not-allowed' : 'move',
  };
  const pointerProps = {
    onPointerDown: (event: React.PointerEvent) => {
      onSelect(element.id);
      if (!element.locked) onDragStart(event, element);
    },
  };

  if (element.type === 'text') {
    return (
      <div
        {...pointerProps}
        dir={element.direction}
        style={{
          ...base,
          color: element.color,
          fontFamily: element.fontFamily,
          fontSize: element.fontSize,
          fontWeight: element.fontWeight,
          letterSpacing: element.letterSpacing,
          lineHeight: element.lineHeight,
          textAlign: element.align,
          whiteSpace: 'pre-wrap',
          overflowWrap: 'break-word',
        }}
      >
        {element.text}
      </div>
    );
  }

  if (element.type === 'image') {
    return (
      <img
        {...pointerProps}
        src={element.src}
        alt={element.alt}
        draggable={false}
        style={{ ...base, objectFit: element.fit }}
      />
    );
  }

  if (element.shape === 'line') {
    return (
      <div {...pointerProps} style={base}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: '50%',
            height: Math.max(element.strokeWidth, 1),
            background: element.stroke,
          }}
        />
      </div>
    );
  }

  return (
    <div
      {...pointerProps}
      style={{
        ...base,
        background: element.fill,
        border: element.strokeWidth > 0 ? `${element.strokeWidth}px solid ${element.stroke}` : undefined,
        borderRadius: element.shape === 'ellipse' ? '50%' : element.shape === 'rectangle' ? element.radius : 0,
        clipPath: element.shape === 'triangle' ? 'polygon(50% 0, 100% 100%, 0 100%)' : undefined,
      }}
    />
  );
}

function TemplateCard({
  template,
  onApply,
}: {
  template: DesignTemplateInfo;
  onApply: (id: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onApply(template.id)}
      className="group w-full rounded-lg border border-line bg-surface p-3 text-start transition-colors hover:border-accent hover:bg-hover"
    >
      <div className="mb-3 flex h-20 items-center justify-center overflow-hidden rounded-md" style={{ background: template.accent }}>
        <div className="flex h-12 w-16 flex-col gap-1.5 rounded-sm bg-white/80 p-2 shadow-sm">
          <div className="h-1.5 w-8 rounded-full bg-ink/70" />
          <div className="h-1 w-11 rounded-full bg-ink/25" />
          <div className="h-1 w-9 rounded-full bg-ink/25" />
        </div>
      </div>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[12.5px] font-medium text-ink">{template.name}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">{template.description}</p>
        </div>
        <span className="shrink-0 font-mono text-[10px] text-ink-muted">
          {template.width}×{template.height}
        </span>
      </div>
    </button>
  );
}

export function DesignStudioView({
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
  onRecordUsage,
  accountUser,
  accountCsrfToken,
  onOpenAccount,
}: DesignStudioViewProps) {
  const [state, dispatch] = useReducer(editorReducer, undefined, createInitialEditorState);
  const [activePageId, setActivePageId] = useState(() => state.document.pages[0].id);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<'templates' | 'elements' | 'layers' | 'ai'>('elements');
  const [aiBrief, setAiBrief] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [zoom, setZoom] = useState(0.65);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [remoteProjectId, setRemoteProjectId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'loading' | 'saved' | 'error'>('idle');
  const [liveStatus, setLiveStatus] = useState<'off' | 'connecting' | 'live' | 'error'>('off');
  const [collaborators, setCollaborators] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const imageInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  const document = state.document;
  const documentRef = useRef(document);
  documentRef.current = document;
  const socketRef = useRef<WebSocket | null>(null);
  const lastRemoteTimestampRef = useRef(0);
  const activePage =
    document.pages.find((page) => page.id === activePageId) ?? document.pages[0];
  const selectedElement =
    activePage.elements.find((element) => element.id === selectedElementId) ?? null;
  const canUndo = state.past.length > 0;
  const canRedo = state.future.length > 0;

  const commit = useCallback((updater: (current: DesignDocument) => DesignDocument) => {
    dispatch({ type: 'commit', updater });
  }, []);

  useEffect(() => {
    setSaveStatus('saving');
    const write = () => {
      try {
        window.localStorage.setItem(STORAGE_KEY, serializeDesignDocument(document));
        return true;
      } catch {
        return false;
      }
    };
    const timer = window.setTimeout(() => {
      if (write()) {
        setSaveStatus('saved');
      } else {
        setSaveStatus('error');
        setNotice('Local storage is unavailable. Export JSON to keep a backup.');
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      write();
    };
  }, [document]);

  useEffect(() => {
    if (!document.pages.some((page) => page.id === activePageId)) {
      setActivePageId(document.pages[0].id);
    }
  }, [document.pages, activePageId]);

  useEffect(() => {
    setRemoteProjectId(null);
    setSyncStatus('idle');
  }, [accountUser?.id]);

  useEffect(() => {
    return () => socketRef.current?.close();
  }, []);

  useEffect(() => {
    socketRef.current?.close();
    socketRef.current = null;
    setLiveStatus('off');
    setCollaborators([]);
  }, [remoteProjectId, accountUser?.id]);

  useEffect(() => {
    const socket = socketRef.current;
    if (liveStatus !== 'live' || !socket || socket.readyState !== WebSocket.OPEN) return;
    if (document.updatedAt === lastRemoteTimestampRef.current) return;
    socket.send(JSON.stringify({ type: 'document:update', document }));
  }, [document, liveStatus]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.matches('input, textarea, select, [contenteditable="true"]')) return;
      const modifier = event.metaKey || event.ctrlKey;
      if (modifier && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        dispatch({ type: event.shiftKey ? 'redo' : 'undo' });
        return;
      }
      if (modifier && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        dispatch({ type: 'redo' });
        return;
      }
      if (modifier && event.key.toLowerCase() === 'd' && selectedElement) {
        event.preventDefault();
        commit((current) =>
          duplicateElementInPage(current, activePage.id, selectedElement.id)
        );
        return;
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedElement) {
        event.preventDefault();
        if (selectedElement.locked) return;
        commit((current) => removeElementFromPage(current, activePage.id, selectedElement.id));
        setSelectedElementId(null);
        return;
      }
      if (event.key === 'Escape') setSelectedElementId(null);
      if (selectedElement && event.key.startsWith('Arrow')) {
        event.preventDefault();
        if (selectedElement.locked) return;
        const distance = event.shiftKey ? 10 : 1;
        const patch: DesignElementPatch =
          event.key === 'ArrowLeft'
            ? { x: selectedElement.x - distance }
            : event.key === 'ArrowRight'
              ? { x: selectedElement.x + distance }
              : event.key === 'ArrowUp'
                ? { y: selectedElement.y - distance }
                : { y: selectedElement.y + distance };
        commit((current) =>
          updateElementInPage(current, activePage.id, selectedElement.id, patch)
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePage.id, commit, selectedElement]);

  useEffect(() => {
    return () => dragCleanupRef.current?.();
  }, []);

  const beginDrag = useCallback(
    (event: React.PointerEvent, element: DesignElement) => {
      event.preventDefault();
      dragCleanupRef.current?.();
      const initial: DragState = {
        elementId: element.id,
        pageId: activePage.id,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startX: element.x,
        startY: element.y,
        x: element.x,
        y: element.y,
      };
      dragRef.current = initial;
      setDrag(initial);

      const handleMove = (moveEvent: PointerEvent) => {
        const current = dragRef.current;
        if (!current) return;
        const next: DragState = {
          ...current,
          x: Math.round(current.startX + (moveEvent.clientX - current.startClientX) / zoom),
          y: Math.round(current.startY + (moveEvent.clientY - current.startClientY) / zoom),
        };
        dragRef.current = next;
        setDrag(next);
      };
      const cleanup = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        window.removeEventListener('pointercancel', handleUp);
        dragCleanupRef.current = null;
      };
      const handleUp = () => {
        const current = dragRef.current;
        cleanup();
        dragRef.current = null;
        setDrag(null);
        if (current && (current.x !== element.x || current.y !== element.y)) {
          commit((currentDocument) =>
            updateElementInPage(currentDocument, current.pageId, current.elementId, {
              x: current.x,
              y: current.y,
            })
          );
        }
      };
      dragCleanupRef.current = cleanup;
      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
      window.addEventListener('pointercancel', handleUp);
    },
    [activePage.id, commit, zoom]
  );

  const updateSelected = useCallback(
    (patch: DesignElementPatch) => {
      if (!selectedElement) return;
      if (selectedElement.locked && !('locked' in patch)) return;
      commit((current) =>
        updateElementInPage(current, activePage.id, selectedElement.id, patch)
      );
    },
    [activePage.id, commit, selectedElement]
  );

  const addElement = useCallback(
    (element: DesignElement) => {
      commit((current) => addElementToPage(current, activePage.id, element));
      setSelectedElementId(element.id);
    },
    [activePage.id, commit]
  );

  const applyTemplate = useCallback(
    (templateId: string) => {
      const next = templateId === 'blank' ? createBlankDocument() : createTemplateDocument(templateId);
      dispatch({ type: 'replace', document: next });
      setActivePageId(next.pages[0].id);
      setSelectedElementId(null);
      setNotice(`Applied ${DESIGN_TEMPLATES.find((template) => template.id === templateId)?.name ?? 'template'}.`);
    },
    []
  );

  const handleGenerateDesign = useCallback(async () => {
    const prompt = aiBrief.trim();
    if (!prompt || isGenerating) return;
    const started = Date.now();
    setIsGenerating(true);
    setNotice('');
    let outputText = '';
    let errorMessage: string | undefined;
    try {
      const response = await fetch('/api/design/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        document?: unknown;
      };
      if (!response.ok) throw new Error(data.error || `Design generation failed (${response.status}).`);
      const next = validateDesignDocument(data.document);
      outputText = JSON.stringify(next).slice(0, 12000);
      dispatch({ type: 'replace', document: next });
      setActivePageId(next.pages[0].id);
      setSelectedElementId(null);
      setNotice('AI design created as editable layers. You can keep refining the brief or edit any layer.');
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Could not reach the design generation server.';
      outputText = errorMessage;
      setNotice(errorMessage);
    } finally {
      onRecordUsage({
        category: 'design',
        modelId: 'gemini-helium',
        inputText: prompt,
        outputText,
        durationMs: Date.now() - started,
        ok: !errorMessage,
        error: errorMessage,
      });
      setIsGenerating(false);
    }
  }, [aiBrief, isGenerating, onRecordUsage]);

  const handleImageUpload = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      if (!/^image\/(?:png|jpe?g|webp|gif)$/i.test(file.type)) {
        setNotice('Choose a PNG, JPEG, WebP, or GIF image.');
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setNotice('Images must be smaller than 5 MB.');
        return;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        addElement(
          createImageElement({
            name: file.name,
            src: dataUrl,
            alt: file.name,
            width: 480,
            height: 480,
          })
        );
        setNotice('Image added as an editable layer.');
      } catch {
        setNotice('Could not read the selected image.');
      }
    },
    [addElement]
  );

  const handleImport = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        const next = parseDesignDocument(await file.text());
        dispatch({ type: 'replace', document: next });
        setActivePageId(next.pages[0].id);
        setSelectedElementId(null);
        setNotice('Design document imported.');
      } catch (error) {
        setNotice(error instanceof Error ? error.message : 'Could not import this design.');
      }
    },
    []
  );

  const exportJson = useCallback(() => {
    downloadText(
      serializeDesignDocument(document),
      'application/json',
      `${document.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'lumora-design'}.json`
    );
    setNotice('Editable JSON exported.');
  }, [document]);

  const exportSvg = useCallback(() => {
    downloadText(documentToSvg(document, activePage.id), 'image/svg+xml', `${activePage.name.replace(/[^a-z0-9]+/gi, '-') || 'lumora-page'}.svg`);
    setNotice('Current page exported as SVG.');
  }, [activePage.id, activePage.name, document]);

  const exportPng = useCallback(async () => {
    if (isExportingPng) return;
    setIsExportingPng(true);
    try {
      await downloadSvgAsPng(
        documentToSvg(document, activePage.id),
        `${activePage.name.replace(/[^a-z0-9]+/gi, '-') || 'lumora-page'}.png`,
        activePage.width,
        activePage.height
      );
      setNotice('Current page exported as PNG.');
    } catch {
      setNotice('PNG export was blocked by an external image or canvas restriction. Use SVG export or an embedded raster image.');
    } finally {
      setIsExportingPng(false);
    }
  }, [activePage.height, activePage.id, activePage.name, activePage.width, document, isExportingPng]);

  const exportPdf = useCallback(() => {
    const filename = `${activePage.name.replace(/[^a-z0-9]+/gi, '-') || 'lumora-design'}.pdf`;
    try {
      downloadBytes(createDesignPdf(document), 'application/pdf', filename);
      setNotice('Editable design pages exported as PDF where the direct vector format supports the content.');
      return;
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'PDF export failed.';
      if (!message.startsWith('Direct PDF export')) {
        setNotice(message);
        return;
      }
    }
    try {
      const printable = `<!doctype html><html><head><meta charset="utf-8"><title>LUMORA design</title><style>@page{size:${activePage.width}px ${activePage.height}px;margin:0}body{margin:0}section{page-break-after:always}svg{display:block;max-width:100%;height:auto}</style></head><body>${document.pages.map((page) => `<section>${documentToSvg(document, page.id)}</section>`).join('')}</body></html>`;
      printHtml(printable);
      setNotice('The browser print dialog is open. Choose Save as PDF to preserve images, RTL text, opacity, and rotation.');
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : 'The print view could not be opened.');
    }
  }, [activePage.name, activePage.width, activePage.height, document]);

  const addNewPage = useCallback(() => {
    const page = createPage({ name: `Page ${document.pages.length + 1}` });
    commit((current) => addPage(current, page));
    setActivePageId(page.id);
    setSelectedElementId(null);
  }, [commit, document.pages.length]);

  const duplicateCurrentPage = useCallback(() => {
    commit((current) => duplicatePage(current, activePage.id));
    setSelectedElementId(null);
  }, [activePage.id, commit]);

  const deleteCurrentPage = useCallback(() => {
    if (document.pages.length <= 1) return;
    const nextPage = document.pages.find((page) => page.id !== activePage.id);
    commit((current) => removePage(current, activePage.id));
    setActivePageId(nextPage?.id ?? document.pages[0].id);
    setSelectedElementId(null);
  }, [activePage.id, commit, document.pages]);

  const applyRemoteDocument = useCallback((value: unknown, message: string) => {
    try {
      const next = validateDesignDocument(value);
      lastRemoteTimestampRef.current = next.updatedAt;
      dispatch({ type: 'replace', document: next });
      setActivePageId(next.pages[0].id);
      setSelectedElementId(null);
      setNotice(message);
    } catch {
      setNotice('Received an invalid document from the collaboration room.');
    }
  }, []);

  const disconnectLive = useCallback(() => {
    socketRef.current?.close();
    socketRef.current = null;
    setLiveStatus('off');
    setCollaborators([]);
  }, []);

  const connectLive = useCallback(() => {
    if (!accountUser) {
      onOpenAccount();
      return;
    }
    if (!remoteProjectId) {
      setNotice('Save the project to your account before starting a live session.');
      return;
    }
    if (liveStatus === 'live' || liveStatus === 'connecting') {
      disconnectLive();
      return;
    }
    socketRef.current?.close();
    setLiveStatus('connecting');
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const socket = new WebSocket(`${protocol}://${window.location.host}/api/collaboration?projectId=${encodeURIComponent(remoteProjectId)}`);
    socketRef.current = socket;
    lastRemoteTimestampRef.current = documentRef.current.updatedAt;
    socket.onopen = () => {
      if (socketRef.current !== socket) return;
      setLiveStatus('live');
      socket.send(JSON.stringify({ type: 'presence:update', name: accountUser.name }));
    };
    socket.onmessage = (event) => {
      if (socketRef.current !== socket) return;
      let data: { type?: string; document?: unknown; users?: Array<{ name?: string }>; error?: string };
      try {
        data = JSON.parse(String(event.data)) as typeof data;
      } catch {
        setNotice('Received an invalid collaboration message.');
        return;
      }
      if (data.type === 'presence:list') {
        setCollaborators((data.users || []).map((user) => user.name || '').filter(Boolean));
        return;
      }
      if (data.type === 'error') {
        setNotice(data.error || 'Collaboration error.');
        return;
      }
      if (!data.document) return;
      if (data.type === 'document:conflict') {
        applyRemoteDocument(data.document, 'Remote changes were newer. Loaded the latest document.');
        return;
      }
      try {
        const incoming = validateDesignDocument(data.document);
        if (incoming.updatedAt > documentRef.current.updatedAt) {
          applyRemoteDocument(incoming, 'Updated from the live collaboration room.');
        } else if (incoming.updatedAt < documentRef.current.updatedAt && socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'document:update', document: documentRef.current }));
        }
      } catch {
        setNotice('Received an invalid document from the collaboration room.');
      }
    };
    socket.onerror = () => {
      if (socketRef.current === socket) setLiveStatus('error');
    };
    socket.onclose = () => {
      if (socketRef.current !== socket) return;
      socketRef.current = null;
      setLiveStatus('off');
      setCollaborators([]);
    };
  }, [accountUser, applyRemoteDocument, disconnectLive, liveStatus, onOpenAccount, remoteProjectId]);

  const saveRemote = useCallback(async () => {
    if (!accountUser) {
      onOpenAccount();
      return;
    }
    setSyncStatus('saving');
    try {
      const response = await fetch(remoteProjectId ? `/api/projects/${remoteProjectId}` : '/api/projects', {
        method: remoteProjectId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': accountCsrfToken },
        body: JSON.stringify({ name: document.name, document }),
      });
      const data = (await response.json().catch(() => ({}))) as Partial<AccountProject> & { error?: string };
      if (!response.ok || !data.id || !data.document) {
        throw new Error(data.error || `Could not save the project (${response.status}).`);
      }
      validateDesignDocument(data.document);
      setRemoteProjectId(data.id);
      setSyncStatus('saved');
      setNotice('Project saved to your account.');
    } catch (error) {
      setSyncStatus('error');
      setNotice(error instanceof Error ? error.message : 'Could not save to your account.');
    }
  }, [accountCsrfToken, accountUser, document, onOpenAccount, remoteProjectId]);

  const loadRemote = useCallback(async () => {
    if (!accountUser) {
      onOpenAccount();
      return;
    }
    setSyncStatus('loading');
    try {
      const listResponse = await fetch('/api/projects');
      const listData = (await listResponse.json().catch(() => ({}))) as {
        projects?: AccountProjectSummary[];
        error?: string;
      };
      if (!listResponse.ok) throw new Error(listData.error || 'Could not load account projects.');
      const latest = listData.projects?.[0];
      if (!latest) {
        setSyncStatus('idle');
        setNotice('No saved account projects yet. Use Save account first.');
        return;
      }
      const response = await fetch(`/api/projects/${latest.id}`);
      const data = (await response.json().catch(() => ({}))) as Partial<AccountProject> & { error?: string };
      if (!response.ok || !data.document) throw new Error(data.error || 'Could not open the latest project.');
      const next = validateDesignDocument(data.document);
      dispatch({ type: 'replace', document: next });
      setRemoteProjectId(data.id || latest.id);
      setActivePageId(next.pages[0].id);
      setSelectedElementId(null);
      setSyncStatus('saved');
      setNotice(`Opened ${data.name || latest.name} from your account.`);
    } catch (error) {
      setSyncStatus('error');
      setNotice(error instanceof Error ? error.message : 'Could not open your account project.');
    }
  }, [accountUser, onOpenAccount]);

  const layerItems = useMemo(
    () => [...activePage.elements].reverse(),
    [activePage.elements]
  );

  const propertiesPanel = selectedElement ? (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[12px] font-medium text-ink">{selectedElement.name}</p>
          <p className="mt-0.5 text-[10.5px] uppercase tracking-wide text-ink-muted">
            {selectedElement.type} layer
          </p>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => updateSelected({ locked: !selectedElement.locked })}
            className="rounded-md border border-line p-1.5 text-ink-secondary hover:bg-hover"
            aria-label={selectedElement.locked ? 'Unlock layer' : 'Lock layer'}
          >
            <Lock className={`h-3.5 w-3.5 ${selectedElement.locked ? 'text-accent' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => updateSelected({ visible: !selectedElement.visible })}
            className="rounded-md border border-line p-1.5 text-ink-secondary hover:bg-hover"
            aria-label={selectedElement.visible ? 'Hide layer' : 'Show layer'}
          >
            {selectedElement.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <TextField label="Layer name" value={selectedElement.name} onChange={(name) => updateSelected({ name })} />
      <div className="grid grid-cols-2 gap-2">
        <NumberField label="X" value={selectedElement.x} onChange={(x) => updateSelected({ x })} />
        <NumberField label="Y" value={selectedElement.y} onChange={(y) => updateSelected({ y })} />
        <NumberField label="Width" value={selectedElement.width} min={1} onChange={(width) => updateSelected({ width })} />
        <NumberField label="Height" value={selectedElement.height} min={1} onChange={(height) => updateSelected({ height })} />
        <NumberField label="Rotation" value={selectedElement.rotation} onChange={(rotation) => updateSelected({ rotation })} />
        <NumberField label="Opacity" value={Math.round(selectedElement.opacity * 100)} min={0} max={100} onChange={(opacity) => updateSelected({ opacity: opacity / 100 })} />
      </div>

      {selectedElement.type === 'text' && (
        <>
          <TextField label="Content" value={selectedElement.text} onChange={(text) => updateSelected({ text })} multiline />
          <SelectField label="Font" value={selectedElement.fontFamily} onChange={(fontFamily) => updateSelected({ fontFamily })}>
            <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
            <option value="DM Sans">DM Sans</option>
            <option value="IBM Plex Sans Arabic">IBM Plex Sans Arabic</option>
            <option value="JetBrains Mono">JetBrains Mono</option>
          </SelectField>
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="Font size" value={selectedElement.fontSize} min={1} onChange={(fontSize) => updateSelected({ fontSize })} />
            <NumberField label="Weight" value={selectedElement.fontWeight} min={100} max={900} step={100} onChange={(fontWeight) => updateSelected({ fontWeight })} />
            <NumberField label="Line height" value={selectedElement.lineHeight} min={0.5} max={3} step={0.05} onChange={(lineHeight) => updateSelected({ lineHeight })} />
            <NumberField label="Letter spacing" value={selectedElement.letterSpacing} onChange={(letterSpacing) => updateSelected({ letterSpacing })} />
          </div>
          <ColorField label="Text color" value={selectedElement.color} onChange={(color) => updateSelected({ color })} />
          <SelectField label="Direction" value={selectedElement.direction} onChange={(direction) => updateSelected({ direction: direction as DesignElementPatch['direction'] })}>
            <option value="auto">Automatic</option>
            <option value="ltr">Left to right</option>
            <option value="rtl">Right to left</option>
          </SelectField>
          <div className="flex gap-1">
            {(['left', 'center', 'right'] as const).map((align) => (
              <button
                key={align}
                type="button"
                onClick={() => updateSelected({ align })}
                className={`h-8 flex-1 rounded-md border text-[11px] capitalize ${selectedElement.align === align ? 'border-accent bg-accent-soft text-accent' : 'border-line text-ink-secondary hover:bg-hover'}`}
              >
                {align}
              </button>
            ))}
          </div>
        </>
      )}

      {selectedElement.type === 'shape' && (
        <>
          <SelectField label="Shape" value={selectedElement.shape} onChange={(shape) => updateSelected({ shape: shape as DesignShapeKind })}>
            <option value="rectangle">Rectangle</option>
            <option value="ellipse">Ellipse</option>
            <option value="triangle">Triangle</option>
            <option value="line">Line</option>
          </SelectField>
          <ColorField label="Fill" value={selectedElement.fill} onChange={(fill) => updateSelected({ fill })} />
          <ColorField label="Stroke" value={selectedElement.stroke} onChange={(stroke) => updateSelected({ stroke })} />
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="Stroke width" value={selectedElement.strokeWidth} min={0} onChange={(strokeWidth) => updateSelected({ strokeWidth })} />
            <NumberField label="Corner radius" value={selectedElement.radius} min={0} onChange={(radius) => updateSelected({ radius })} />
          </div>
        </>
      )}

      {selectedElement.type === 'image' && (
        <>
          <TextField label="Alt text" value={selectedElement.alt} onChange={(alt) => updateSelected({ alt })} />
          <SelectField label="Fit" value={selectedElement.fit} onChange={(fit) => updateSelected({ fit: fit as DesignElementPatch['fit'] })}>
            <option value="cover">Cover</option>
            <option value="contain">Contain</option>
          </SelectField>
          <p className="break-all rounded-md bg-subtle p-2 font-mono text-[10px] leading-relaxed text-ink-muted">
            {selectedElement.src.startsWith('data:') ? 'Embedded image data' : selectedElement.src}
          </p>
        </>
      )}

      <div className="grid grid-cols-4 gap-1">
        <button type="button" onClick={() => commit((current) => moveElementLayer(current, activePage.id, selectedElement.id, 'back'))} className="rounded-md border border-line p-2 text-ink-secondary hover:bg-hover" aria-label="Send to back"><ChevronsDown className="mx-auto h-3.5 w-3.5" /></button>
        <button type="button" onClick={() => commit((current) => moveElementLayer(current, activePage.id, selectedElement.id, 'backward'))} className="rounded-md border border-line p-2 text-ink-secondary hover:bg-hover" aria-label="Send backward"><ChevronRight className="mx-auto h-3.5 w-3.5 rotate-90" /></button>
        <button type="button" onClick={() => commit((current) => moveElementLayer(current, activePage.id, selectedElement.id, 'forward'))} className="rounded-md border border-line p-2 text-ink-secondary hover:bg-hover" aria-label="Bring forward"><ChevronLeft className="mx-auto h-3.5 w-3.5 -rotate-90" /></button>
        <button type="button" onClick={() => commit((current) => moveElementLayer(current, activePage.id, selectedElement.id, 'front'))} className="rounded-md border border-line p-2 text-ink-secondary hover:bg-hover" aria-label="Bring to front"><ChevronsUp className="mx-auto h-3.5 w-3.5" /></button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => commit((current) => duplicateElementInPage(current, activePage.id, selectedElement.id))} className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-line text-[11.5px] text-ink-secondary hover:bg-hover"><Copy className="h-3.5 w-3.5" />Duplicate</button>
        <button type="button" onClick={() => { if (!selectedElement.locked) { commit((current) => removeElementFromPage(current, activePage.id, selectedElement.id)); setSelectedElementId(null); } }} disabled={selectedElement.locked} className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-status-err/30 text-[11.5px] text-status-err hover:bg-status-err-soft disabled:opacity-40"><Trash2 className="h-3.5 w-3.5" />Delete</button>
      </div>
    </div>
  ) : (
    <div className="space-y-4">
      <div>
        <p className="text-[12px] font-medium text-ink">Page settings</p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">Select a layer to edit its properties, or adjust this artboard.</p>
      </div>
      <TextField label="Page name" value={activePage.name} onChange={(name) => commit((current) => updatePage(current, activePage.id, { name }))} />
      <div className="grid grid-cols-2 gap-2">
        <NumberField label="Width" value={activePage.width} min={1} onChange={(width) => commit((current) => updatePage(current, activePage.id, { width }))} />
        <NumberField label="Height" value={activePage.height} min={1} onChange={(height) => commit((current) => updatePage(current, activePage.id, { height }))} />
      </div>
      <ColorField label="Background" value={activePage.background} onChange={(background) => commit((current) => updatePage(current, activePage.id, { background }))} />
      <button type="button" onClick={() => { const kit = loadActiveBrandKit(); if (!kit) { setNotice('Create and activate a brand kit first.'); return; } commit((current) => applyBrandKit(current, kit)); setNotice(`Applied ${kit.name} to the editable document.`); }} className="inline-flex h-9 w-full items-center justify-center rounded-md bg-accent px-3 text-[11.5px] font-medium text-accent-ink hover:bg-accent-hover">Apply active brand kit</button>
      <div className="rounded-lg border border-line bg-subtle p-3 text-[11px] leading-relaxed text-ink-muted">
        {activePage.elements.length} editable layer{activePage.elements.length === 1 ? '' : 's'} on this page. Changes are saved in this browser automatically.
      </div>
    </div>
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <ViewHeader
        title={copy.nav.design}
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
        actions={
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <input ref={importInputRef} type="file" accept="application/json,.json" onChange={handleImport} className="hidden" />
            <button type="button" onClick={() => importInputRef.current?.click()} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-[12px] text-ink-secondary hover:bg-hover"><Upload className="h-3.5 w-3.5" />Import</button>
            <button type="button" onClick={exportJson} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-[12px] text-ink-secondary hover:bg-hover"><FileJson className="h-3.5 w-3.5" />JSON</button>
            <button type="button" onClick={exportPng} disabled={isExportingPng} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-[12px] text-ink-secondary hover:bg-hover disabled:opacity-50"><ImageIcon className="h-3.5 w-3.5" />{isExportingPng ? 'Rendering…' : 'PNG'}</button>
            <button type="button" onClick={exportPdf} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-[12px] text-ink-secondary hover:bg-hover"><Download className="h-3.5 w-3.5" />PDF</button>
            <button type="button" onClick={exportSvg} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-2.5 text-[12px] font-medium text-accent-ink hover:bg-accent-hover"><Download className="h-3.5 w-3.5" />Export SVG</button>
          </div>
        }
      />

      <div className="flex h-12 shrink-0 items-center gap-2 overflow-x-auto border-b border-line bg-surface px-3">
        <input
          value={document.name}
          onChange={(event) => commit((current) => updateDocumentName(current, event.target.value))}
          aria-label="Design name"
          className="h-8 min-w-40 max-w-64 flex-1 rounded-md border border-transparent bg-transparent px-2 text-[13px] font-medium text-ink hover:border-line focus:border-accent focus:bg-canvas"
        />
        <span className="shrink-0 text-[10.5px] text-ink-muted">{saveStatus === 'saved' ? 'Saved locally' : saveStatus === 'saving' ? 'Saving…' : 'Not saved'}</span>
        <button type="button" onClick={saveRemote} disabled={syncStatus === 'saving'} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line px-2 text-[11px] text-ink-secondary hover:bg-hover disabled:opacity-50">
          <Cloud className="h-3.5 w-3.5" />
          {syncStatus === 'saving' ? 'Saving…' : accountUser ? 'Save account' : 'Sign in to sync'}
        </button>
        <button type="button" onClick={loadRemote} disabled={syncStatus === 'loading'} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line px-2 text-[11px] text-ink-secondary hover:bg-hover disabled:opacity-50">
          <Download className="h-3.5 w-3.5" />
          {syncStatus === 'loading' ? 'Opening…' : 'Open latest'}
        </button>
        <button type="button" onClick={connectLive} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line px-2 text-[11px] text-ink-secondary hover:bg-hover">
          <Users className="h-3.5 w-3.5" />
          {liveStatus === 'live' ? 'Leave live' : liveStatus === 'connecting' ? 'Connecting…' : 'Collaborate'}
        </button>
        {collaborators.length > 0 && <span className="max-w-40 truncate text-[10.5px] text-ink-muted" title={collaborators.join(', ')}>{collaborators.join(', ')}</span>}
        <div className="mx-1 h-5 w-px shrink-0 bg-line" />
        <button type="button" onClick={() => dispatch({ type: 'undo' })} disabled={!canUndo} className="rounded-md p-1.5 text-ink-secondary hover:bg-hover disabled:opacity-30" aria-label="Undo"><Undo2 className="h-4 w-4" /></button>
        <button type="button" onClick={() => dispatch({ type: 'redo' })} disabled={!canRedo} className="rounded-md p-1.5 text-ink-secondary hover:bg-hover disabled:opacity-30" aria-label="Redo"><Redo2 className="h-4 w-4" /></button>
        <div className="mx-1 h-5 w-px shrink-0 bg-line" />
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => setZoom((value) => Math.max(0.2, Number((value - 0.1).toFixed(2))))} className="rounded-md p-1.5 text-ink-secondary hover:bg-hover" aria-label="Zoom out"><Minus className="h-3.5 w-3.5" /></button>
          <span className="w-12 text-center font-mono text-[11px] text-ink-muted">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((value) => Math.min(1.5, Number((value + 0.1).toFixed(2))))} className="rounded-md p-1.5 text-ink-secondary hover:bg-hover" aria-label="Zoom in"><Plus className="h-3.5 w-3.5" /></button>
        </div>
        <div className="mx-1 h-5 w-px shrink-0 bg-line" />
        <select value={activePage.id} onChange={(event) => { setActivePageId(event.target.value); setSelectedElementId(null); }} className="h-8 shrink-0 rounded-md border border-line bg-canvas px-2 text-[11.5px] text-ink">
          {document.pages.map((page, index) => <option key={page.id} value={page.id}>{index + 1}. {page.name}</option>)}
        </select>
      </div>

      {notice && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-accent-soft px-4 py-2 text-[11.5px] text-accent">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-accent hover:underline">Dismiss</button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-x-auto">
        <aside className="flex w-60 shrink-0 flex-col border-e border-line bg-sidebar">
          <div className="flex shrink-0 gap-1 border-b border-line p-2">
            {([['elements', 'Elements'], ['layers', 'Layers'], ['templates', 'Templates'], ['ai', 'AI']] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setLeftTab(id)} className={`h-7 flex-1 rounded-md text-[11px] font-medium ${leftTab === id ? 'bg-surface text-ink surface-shadow' : 'text-ink-muted hover:text-ink'}`}>{label}</button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {leftTab === 'ai' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-[12px] font-medium text-ink">
                  <Sparkles className="h-4 w-4 text-accent" />
                  AI design brief
                </div>
                <p className="text-[11px] leading-relaxed text-ink-muted">
                  Describe a campaign, poster, or presentation. LUMORA will request a constrained design plan and turn it into editable layers.
                </p>
                <textarea
                  value={aiBrief}
                  onChange={(event) => setAiBrief(event.target.value)}
                  rows={7}
                  placeholder="Create a luxury perfume advertisement for Instagram. Use black and gold, cinematic lighting, elegant Arabic typography, and premium editorial styling."
                  className="w-full resize-none rounded-md border border-line bg-canvas px-3 py-2 text-[12px] leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent"
                />
                <button
                  type="button"
                  onClick={handleGenerateDesign}
                  disabled={!aiBrief.trim() || isGenerating}
                  className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-accent px-3 text-[12px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50"
                >
                  {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {isGenerating ? 'Generating editable design…' : 'Generate editable design'}
                </button>
                <p className="text-[10.5px] leading-relaxed text-ink-muted">
                  Requires GEMINI_API_KEY on the server. This creates an editable layout, not a generated image or a fake preview.
                </p>
              </div>
            )}
            {leftTab === 'templates' && (
              <div className="space-y-3">
                <p className="text-[11px] leading-relaxed text-ink-muted">Editable starting points. Applying a template creates a new document state you can undo.</p>
                {DESIGN_TEMPLATES.map((template) => <TemplateCard key={template.id} template={template} onApply={applyTemplate} />)}
              </div>
            )}
            {leftTab === 'elements' && (
              <div className="space-y-2">
                <p className="mb-3 text-[11px] leading-relaxed text-ink-muted">Add real layers to the current artboard.</p>
                <button type="button" onClick={() => addElement(createTextElement({ text: 'Select this layer to edit its content', x: 100, y: 100 }))} className="flex h-9 w-full items-center gap-2 rounded-md border border-line bg-surface px-3 text-[12px] text-ink hover:bg-hover"><Type className="h-4 w-4 text-accent" />Add text</button>
                <button type="button" onClick={() => addElement(createShapeElement({ shape: 'rectangle' }))} className="flex h-9 w-full items-center gap-2 rounded-md border border-line bg-surface px-3 text-[12px] text-ink hover:bg-hover"><Square className="h-4 w-4 text-accent" />Add rectangle</button>
                <button type="button" onClick={() => addElement(createShapeElement({ shape: 'ellipse', fill: '#d7ff6f' }))} className="flex h-9 w-full items-center gap-2 rounded-md border border-line bg-surface px-3 text-[12px] text-ink hover:bg-hover"><span className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-accent" />Add ellipse</button>
                <button type="button" onClick={() => addElement(createShapeElement({ shape: 'triangle', fill: '#8bd3ff' }))} className="flex h-9 w-full items-center gap-2 rounded-md border border-line bg-surface px-3 text-[12px] text-ink hover:bg-hover"><span className="text-accent">▲</span>Add triangle</button>
                <input ref={imageInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleImageUpload} className="hidden" />
                <button type="button" onClick={() => imageInputRef.current?.click()} className="flex h-9 w-full items-center gap-2 rounded-md border border-line bg-surface px-3 text-[12px] text-ink hover:bg-hover"><ImageIcon className="h-4 w-4 text-accent" />Upload image</button>
                <div className="mt-5 border-t border-line pt-4">
                  <p className="mb-2 text-[11px] font-medium text-ink">Pages</p>
                  <div className="space-y-1">
                    {document.pages.map((page, index) => (
                      <button key={page.id} type="button" onClick={() => { setActivePageId(page.id); setSelectedElementId(null); }} className={`flex h-8 w-full items-center justify-between rounded-md px-2 text-[11.5px] ${page.id === activePage.id ? 'bg-surface text-ink surface-shadow' : 'text-ink-secondary hover:bg-hover'}`}><span>{index + 1}. {page.name}</span><span className="font-mono text-[9.5px] text-ink-muted">{page.width}×{page.height}</span></button>
                    ))}
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1">
                    <button type="button" onClick={addNewPage} className="rounded-md border border-line p-2 text-ink-secondary hover:bg-hover" aria-label="Add page"><Plus className="mx-auto h-3.5 w-3.5" /></button>
                    <button type="button" onClick={duplicateCurrentPage} className="rounded-md border border-line p-2 text-ink-secondary hover:bg-hover" aria-label="Duplicate page"><Copy className="mx-auto h-3.5 w-3.5" /></button>
                    <button type="button" onClick={deleteCurrentPage} disabled={document.pages.length <= 1} className="rounded-md border border-line p-2 text-ink-secondary hover:bg-hover disabled:opacity-30" aria-label="Delete page"><Trash2 className="mx-auto h-3.5 w-3.5" /></button>
                  </div>
                </div>
              </div>
            )}
            {leftTab === 'layers' && (
              <div className="space-y-1">
                <p className="mb-3 text-[11px] leading-relaxed text-ink-muted">Top layers render first in this list. Select a layer to edit it.</p>
                {layerItems.length === 0 ? <p className="rounded-md border border-dashed border-line p-4 text-center text-[11px] text-ink-muted">No layers yet. Add text, a shape, or an image.</p> : layerItems.map((element) => (
                  <div key={element.id} className={`flex h-9 items-center gap-1 rounded-md px-1.5 ${element.id === selectedElementId ? 'bg-accent-soft' : 'hover:bg-hover'}`}>
                    <button type="button" onClick={() => setSelectedElementId(element.id)} className="flex min-w-0 flex-1 items-center gap-2 text-start">
                      {element.type === 'text' ? <Type className="h-3.5 w-3.5 shrink-0 text-ink-muted" /> : element.type === 'image' ? <ImageIcon className="h-3.5 w-3.5 shrink-0 text-ink-muted" /> : <Square className="h-3.5 w-3.5 shrink-0 text-ink-muted" />}
                      <span className="truncate text-[11.5px] text-ink">{element.name}</span>
                    </button>
                    <button type="button" onClick={() => commit((current) => updateElementInPage(current, activePage.id, element.id, { visible: !element.visible }))} className="rounded p-1 text-ink-muted hover:text-ink" aria-label={element.visible ? `Hide ${element.name}` : `Show ${element.name}`}>{element.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}</button>
                    <button type="button" onClick={() => commit((current) => updateElementInPage(current, activePage.id, element.id, { locked: !element.locked }))} className="rounded p-1 text-ink-muted hover:text-ink" aria-label={element.locked ? `Unlock ${element.name}` : `Lock ${element.name}`}><Lock className={`h-3.5 w-3.5 ${element.locked ? 'text-accent' : ''}`} /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        <main className="min-w-[520px] flex-1 overflow-auto bg-subtle" dir="ltr">
          <div className="flex min-h-full min-w-full items-start justify-center p-8">
            <div className="relative shrink-0" style={{ width: activePage.width * zoom, height: activePage.height * zoom }}>
              <div className="absolute left-0 top-0 overflow-hidden surface-shadow" style={{ width: activePage.width, height: activePage.height, background: activePage.background, transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
                {activePage.elements.map((element) => (
                  <CanvasElement key={element.id} element={element} selected={element.id === selectedElementId} drag={drag?.pageId === activePage.id ? drag : undefined} onSelect={setSelectedElementId} onDragStart={beginDrag} />
                ))}
              </div>
            </div>
          </div>
        </main>

        <aside className="w-72 shrink-0 overflow-y-auto border-s border-line bg-surface p-4">
          <div className="mb-4 flex items-center gap-2 border-b border-line pb-3">
            <Layers className="h-4 w-4 text-accent" />
            <h2 className="text-[12px] font-medium text-ink">Inspector</h2>
          </div>
          {propertiesPanel}
        </aside>
      </div>
    </div>
  );
}
