import React, { useRef, useState } from 'react';
import { Download, FileJson, Plus, Trash2 } from 'lucide-react';
import {
  Whiteboard,
  WhiteboardNote,
  createWhiteboard,
  touchCreative,
  whiteboardToSvg,
} from '../lib/creative';
import { createId } from '../lib/conversations';
import {
  CreativeLayout,
  CreativeViewProps,
  areaClass,
  downloadText,
  fieldClass,
  primaryButtonClass,
  secondaryButtonClass,
  usePersistentState,
} from './creativeShared';

const NOTE_WIDTH = 240;
const NOTE_HEIGHT = 150;
const CANVAS_WIDTH = 1200;
const CANVAS_HEIGHT = 800;
const NOTE_COLORS = ['#d7ff6f', '#8bd3ff', '#f2b84b', '#efedff', '#f7f4ee'];

export function WhiteboardView(props: CreativeViewProps) {
  const [board, setBoard] = usePersistentState<Whiteboard>('lumora_whiteboard_v1', createWhiteboard);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const dragRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);
  const selectedNote = board.notes.find((note) => note.id === selectedId) ?? null;

  const update = (updater: (current: Whiteboard) => Whiteboard) => setBoard((current) => touchCreative(updater(current)));
  const addNote = () => {
    const note: WhiteboardNote = {
      id: createId('note'),
      text: 'New idea',
      x: 80 + (board.notes.length % 8) * 28,
      y: 80 + (board.notes.length % 8) * 28,
      color: NOTE_COLORS[board.notes.length % NOTE_COLORS.length],
    };
    update((current) => ({ ...current, notes: [...current.notes, note] }));
    setSelectedId(note.id);
  };
  const updateNote = (id: string, patch: Partial<WhiteboardNote>) => {
    update((current) => ({ ...current, notes: current.notes.map((note) => (note.id === id ? { ...note, ...patch } : note)) }));
  };
  const startDrag = (event: React.PointerEvent, note: WhiteboardNote) => {
    if (event.button !== 0) return;
    event.preventDefault();
    setSelectedId(note.id);
    const rect = event.currentTarget.getBoundingClientRect();
    dragRef.current = { id: note.id, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const canvas = window.document.getElementById('whiteboard-canvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(CANVAS_WIDTH - NOTE_WIDTH, event.clientX - rect.left - drag.offsetX));
    const y = Math.max(0, Math.min(CANVAS_HEIGHT - NOTE_HEIGHT, event.clientY - rect.top - drag.offsetY));
    updateNote(drag.id, { x: Math.round(x), y: Math.round(y) });
  };
  const stopDrag = (event: React.PointerEvent) => {
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  return (
    <CreativeLayout
      {...props}
      title={props.copy.nav.whiteboard}
      actions={
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={addNote} className={primaryButtonClass}><Plus className="h-3.5 w-3.5" />Sticky note</button>
          <button type="button" onClick={() => downloadText(whiteboardToSvg(board), 'image/svg+xml', 'lumora-whiteboard.svg')} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />SVG</button>
          <button type="button" onClick={() => downloadText(JSON.stringify(board, null, 2), 'application/json', 'lumora-whiteboard.json')} className={secondaryButtonClass}><FileJson className="h-3.5 w-3.5" />JSON</button>
        </div>
      }
    >
      <aside className="flex w-64 shrink-0 flex-col border-e border-line bg-sidebar">
        <div className="border-b border-line p-3">
          <p className="text-[12px] font-medium text-ink">Whiteboard notes</p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">Drag notes on the canvas or edit their properties here.</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {board.notes.length === 0 ? <p className="rounded-md border border-dashed border-line p-4 text-center text-[11px] text-ink-muted">No notes yet. Add your first sticky note.</p> : (
            <div className="space-y-1">
              {board.notes.map((note) => (
                <button key={note.id} type="button" onClick={() => setSelectedId(note.id)} className={`flex w-full items-center gap-2 rounded-md p-2 text-start ${selectedId === note.id ? 'bg-accent-soft' : 'hover:bg-hover'}`}>
                  <span className="h-4 w-4 shrink-0 rounded-sm border border-line" style={{ background: note.color }} />
                  <span className="truncate text-[12px] text-ink">{note.text || 'Empty note'}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {selectedNote && (
          <div className="space-y-3 border-t border-line p-3">
            <label className="block space-y-1.5"><span className="text-[11px] font-medium text-ink-muted">Note text</span><textarea dir="auto" value={selectedNote.text} onChange={(event) => updateNote(selectedNote.id, { text: event.target.value })} rows={4} className={areaClass} /></label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1"><span className="text-[10px] text-ink-muted">X</span><input type="number" value={selectedNote.x} onChange={(event) => updateNote(selectedNote.id, { x: Number(event.target.value) })} className={fieldClass} /></label>
              <label className="block space-y-1"><span className="text-[10px] text-ink-muted">Y</span><input type="number" value={selectedNote.y} onChange={(event) => updateNote(selectedNote.id, { y: Number(event.target.value) })} className={fieldClass} /></label>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-ink-muted">Color</span>
              <div className="flex gap-1">{NOTE_COLORS.map((color) => <button key={color} type="button" onClick={() => updateNote(selectedNote.id, { color })} className={`h-6 w-6 rounded-full border-2 ${selectedNote.color === color ? 'border-accent' : 'border-transparent'}`} style={{ background: color }} aria-label={`Use color ${color}`} />)}</div>
            </div>
            <button type="button" onClick={() => { update((current) => ({ ...current, notes: current.notes.filter((note) => note.id !== selectedNote.id) })); setSelectedId(null); }} className={`${secondaryButtonClass} w-full text-status-err`}><Trash2 className="h-3.5 w-3.5" />Delete note</button>
          </div>
        )}
      </aside>

      <main className="min-w-[520px] flex-1 overflow-auto bg-subtle p-6" dir="ltr">
        <div id="whiteboard-canvas" className="relative mx-auto overflow-hidden rounded-xl border border-line surface-shadow" style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT, backgroundColor: '#f7f7f4', backgroundImage: 'linear-gradient(#e2e2dc 1px, transparent 1px), linear-gradient(90deg, #e2e2dc 1px, transparent 1px)', backgroundSize: '24px 24px' }}>
          {board.notes.map((note) => (
            <div
              key={note.id}
              onPointerDown={(event) => startDrag(event, note)}
              onPointerMove={moveDrag}
              onPointerUp={stopDrag}
              onPointerCancel={stopDrag}
              className="absolute cursor-grab select-none rounded-2xl border border-line/70 p-5 shadow-sm active:cursor-grabbing"
              style={{ left: note.x, top: note.y, width: NOTE_WIDTH, minHeight: NOTE_HEIGHT, background: note.color, outline: selectedId === note.id ? '2px solid #5b4bdb' : undefined, outlineOffset: 4, touchAction: 'none' }}
            >
              <p dir="auto" className="whitespace-pre-wrap break-words text-[15px] leading-6 text-ink">{note.text || 'Empty note'}</p>
            </div>
          ))}
        </div>
      </main>
    </CreativeLayout>
  );
}
