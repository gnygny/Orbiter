import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pin, SlidersHorizontal, X } from 'lucide-react';
import { formatCents, getScaleCents, resolveMicrotonalPitch, SCALES } from '../synth/scales';
import { NOTE_NAMES, type AutoPressCurve, type KeyboardConfig, type PressTarget } from '../synth/types';

interface MicrotonalKeyboardProps {
  keyboard: KeyboardConfig;
  scaleId: string;
  customEdo: number;
  onChangeKeyboard: (patch: Partial<KeyboardConfig>) => void;
  onChangeScale: (scaleId: string, customEdo?: number) => void;
  onNoteOn: (id: string, semitones: number, velocity: number, pressExpr: number) => void;
  onNoteSlide: (id: string, semitones: number, pressExpr: number) => void;
  onNoteOff: (id: string) => void;
  onReleaseAll: () => void;
}

const TOTAL_SEMITONES = 24; // 2 full octaves fretless range
const STRIP_NOTE_LABELS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function MicrotonalKeyboard({
  keyboard,
  scaleId,
  customEdo,
  onChangeKeyboard,
  onChangeScale,
  onNoteOn,
  onNoteSlide,
  onNoteOff,
  onReleaseAll,
}: MicrotonalKeyboardProps) {
  const plateRef = useRef<HTMLDivElement>(null);
  const activePointers = useRef<Map<number, { semi: number; noteLabel: string; cents: number }>>(new Map());
  const [readout, setReadout] = useState<{ semi: number; label: string; cents: number } | null>(null);
  const [pinned, setPinned] = useState<Array<{ semi: number; label: string; cents: number }>>([]);
  const [showTune, setShowTune] = useState(false);

  const scaleCents = useMemo(() => getScaleCents(scaleId, customEdo), [scaleId, customEdo]);
  const scaleObj = useMemo(() => SCALES.find((s) => s.id === scaleId) ?? SCALES[0], [scaleId]);

  // Compute visible scale marker positions across 0..24 semitones
  const markers = useMemo(() => {
    const list: Array<{ pct: number; semi: number; label: string; isRoot: boolean; isOctave: boolean; degIdx: number }> = [];
    for (let oct = 0; oct <= 2; oct++) {
      scaleCents.forEach((c, degIdx) => {
        const semi = oct * 12 + c / 100;
        if (semi > TOTAL_SEMITONES + 0.01) return;
        const midi = (keyboard.octave + 1) * 12 + keyboard.rootNote + Math.round(semi);
        const noteName = NOTE_NAMES[((midi % 12) + 12) % 12];
        const noteOct = Math.floor(midi / 12) - 1;
        list.push({
          pct: (semi / TOTAL_SEMITONES) * 100,
          semi,
          label: `${noteName}${noteOct}`,
          isRoot: degIdx === 0 && oct === 0,
          isOctave: degIdx === 0 && oct > 0,
          degIdx,
        });
      });
    }
    return list;
  }, [scaleCents, keyboard.octave, keyboard.rootNote]);

  const computeFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = plateRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    const rawSemi = nx * TOTAL_SEMITONES;
    const resolved = resolveMicrotonalPitch(
      rawSemi,
      keyboard.rootNote,
      keyboard.octave,
      scaleId,
      customEdo,
      keyboard.lockKey,
      keyboard.microtone,
    );
    return {
      semi: rawSemi,
      snappedPct: ((resolved.midiFloat - ((keyboard.octave + 1) * 12 + keyboard.rootNote)) / TOTAL_SEMITONES) * 100,
      ny,
      label: resolved.noteLabel,
      cents: resolved.centsOffset,
    };
  };

  const handlePlateDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) return;
    const data = computeFromEvent(e);
    if (!data) return;

    if (e.shiftKey) {
      const id = `pin-${Math.round(data.semi * 10)}`;
      setPinned((prev) => {
        const next = [...prev, { semi: data.semi, label: data.label, cents: data.cents }];
        return next.slice(-6);
      });
      onNoteOn(id, data.semi, 0.72, data.ny);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const id = `touch-${e.pointerId}`;
    activePointers.current.set(e.pointerId, { semi: data.semi, noteLabel: data.label, cents: data.cents });
    setReadout({ semi: data.snappedPct, label: data.label, cents: data.cents });
    onNoteOn(id, data.semi, 0.55 + data.ny * 0.4, data.ny);
  };

  const handlePlateMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointers.current.has(e.pointerId)) return;
    const data = computeFromEvent(e);
    if (!data) return;
    activePointers.current.set(e.pointerId, { semi: data.semi, noteLabel: data.label, cents: data.cents });
    setReadout({ semi: data.snappedPct, label: data.label, cents: data.cents });
    onNoteSlide(`touch-${e.pointerId}`, data.semi, data.ny);
  };

  const handlePlateUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointers.current.has(e.pointerId)) return;
    activePointers.current.delete(e.pointerId);
    onNoteOff(`touch-${e.pointerId}`);
    if (activePointers.current.size === 0) {
      setReadout(null);
    }
  };

  const cyclePressTarget = () => {
    const order: PressTarget[] = ['TIMBRE', 'FM', 'VOLUME'];
    const next = order[(order.indexOf(keyboard.pressTarget) + 1) % order.length];
    onChangeKeyboard({ pressTarget: next });
  };

  const cycleAutoPress = () => {
    const order: AutoPressCurve[] = ['OFF', 'RISE', 'BREATHE', 'ARCH'];
    const next = order[(order.indexOf(keyboard.autoPress) + 1) % order.length];
    onChangeKeyboard({ autoPress: next });
  };

  const cycleMidiSplit = () => {
    const order: KeyboardConfig['midiSplit'][] = ['VOICE ONLY', 'SPLIT', 'ALL'];
    const next = order[(order.indexOf(keyboard.midiSplit) + 1) % order.length];
    onChangeKeyboard({ midiSplit: next });
  };

  const handleStripDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    kind: 'pitch' | 'filter',
    springBack: boolean,
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const norm = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    if (e.type === 'pointerdown') {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (e.type === 'pointerup' || e.type === 'pointercancel') {
      if (springBack) onChangeKeyboard({ pitchStrip: 0 });
      return;
    }
    if (e.type === 'pointermove' && !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (kind === 'pitch') {
      onChangeKeyboard({ pitchStrip: (norm - 0.5) * 2 });
    } else {
      onChangeKeyboard({ filterStrip: norm });
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      {/* Performance header toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[10.5px] font-semibold tracking-[0.08em] uppercase text-[var(--knom-text)]">
          <span>Performance</span>
          <span className="text-[var(--knom-border-strong)]">|</span>
          <span className="text-[var(--knom-text-muted)]">{scaleObj.name}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeKeyboard({ microtone: !keyboard.microtone })}
            aria-pressed={keyboard.microtone}
            className={`px-2.5 py-1 rounded text-[10px] font-semibold tracking-[0.06em] uppercase border transition-colors whitespace-nowrap ${
              keyboard.microtone
                ? 'border-[var(--knom-accent)] bg-[var(--knom-panel-elevated)] text-[var(--knom-text)]'
                : 'border-[var(--knom-border)] text-[var(--knom-text-muted)]'
            }`}
          >
            Microtone
          </button>
          <button
            type="button"
            onClick={() => onChangeKeyboard({ lockKey: !keyboard.lockKey })}
            aria-pressed={keyboard.lockKey}
            className={`px-2.5 py-1 rounded text-[10px] font-semibold tracking-[0.06em] uppercase border transition-colors whitespace-nowrap ${
              keyboard.lockKey
                ? 'border-[var(--knom-accent)] bg-[var(--knom-panel-elevated)] text-[var(--knom-text)]'
                : 'border-[var(--knom-border)] text-[var(--knom-text-muted)]'
            }`}
          >
            Lock Key
          </button>
          <button
            type="button"
            onClick={() => setShowTune((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-semibold tracking-[0.06em] uppercase border transition-colors whitespace-nowrap ${
              showTune
                ? 'border-[var(--knom-accent)] bg-[var(--knom-accent-soft)] text-[var(--knom-accent)]'
                : 'border-[var(--knom-border)] text-[var(--knom-text-muted)] hover:text-[var(--knom-text)]'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            Tune
          </button>
          <button
            type="button"
            onClick={cyclePressTarget}
            className="px-2.5 py-1 rounded text-[10px] font-semibold tracking-[0.06em] uppercase border border-[var(--knom-border)] text-[var(--knom-text-muted)] hover:text-[var(--knom-text)] whitespace-nowrap"
          >
            Press: {keyboard.pressTarget}
          </button>
          <button
            type="button"
            onClick={cycleAutoPress}
            className={`px-2.5 py-1 rounded text-[10px] font-semibold tracking-[0.06em] uppercase border transition-colors whitespace-nowrap ${
              keyboard.autoPress !== 'OFF'
                ? 'border-[var(--knom-accent)] bg-[var(--knom-accent-soft)] text-[var(--knom-accent)]'
                : 'border-[var(--knom-border)] text-[var(--knom-text-muted)]'
            }`}
          >
            Auto: {keyboard.autoPress}
          </button>
          <button
            type="button"
            onClick={cycleMidiSplit}
            className="px-2.5 py-1 rounded text-[10px] font-semibold tracking-[0.06em] uppercase border border-[var(--knom-border)] text-[var(--knom-text-muted)] hover:text-[var(--knom-text)] whitespace-nowrap"
          >
            MIDI: {keyboard.midiSplit}
          </button>
          {pinned.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setPinned([]);
                onReleaseAll();
              }}
              aria-label="Clear pinned notes"
              className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium border border-[var(--knom-border-strong)] text-[var(--knom-text)] hover:border-[var(--knom-accent)]"
            >
              <Pin className="w-3 h-3" />
              {pinned.length}
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Inline Custom Scale & EDO Tuning bar */}
      {showTune && (
        <div className="flex flex-wrap items-center gap-3 p-2.5 rounded border border-[var(--knom-border-strong)] bg-[var(--knom-well)]">
          <div className="flex items-center gap-2">
            <label htmlFor="tune-scale-select" className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--knom-text-muted)]">
              Scale
            </label>
            <select
              id="tune-scale-select"
              value={scaleId}
              onChange={(e) => onChangeScale(e.target.value)}
              className="h-7 px-2 rounded bg-[var(--knom-panel)] border border-[var(--knom-border)] text-xs text-[var(--knom-text)]"
            >
              {SCALES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.family})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="tune-edo-range" className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--knom-text-muted)]">
              Custom EDO
            </label>
            <input
              id="tune-edo-range"
              type="range"
              min={5}
              max={31}
              step={1}
              value={customEdo}
              onChange={(e) => onChangeScale('custom-edo', Number(e.target.value))}
              className="knom-range w-28"
            />
            <span className="font-mono-num text-[11px] text-[var(--knom-accent)] w-12">{customEdo}-EDO</span>
          </div>

          <p className="text-[11px] text-[var(--knom-text-muted)] flex-1 min-w-[200px]">
            {scaleObj.description}
          </p>
        </div>
      )}

      {/* Main keyboard row: Left Hold/Oct/Strips + Right Fretless Touchplate */}
      <div className="flex items-stretch gap-2.5">
        {/* Left Expression Strips */}
        <div className="flex flex-col gap-2 shrink-0 w-[112px] sm:w-[132px]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                const nextHold = !keyboard.hold;
                onChangeKeyboard({ hold: nextHold });
                if (!nextHold) onReleaseAll();
              }}
              aria-pressed={keyboard.hold}
              className={`h-7 px-2 rounded text-[10px] font-semibold tracking-[0.06em] uppercase border transition-colors ${
                keyboard.hold
                  ? 'border-[var(--knom-accent)] bg-[var(--knom-accent)] text-white'
                  : 'border-[var(--knom-border-strong)] bg-[var(--knom-well)] text-[var(--knom-text-muted)]'
              }`}
            >
              Hold
            </button>
            <div className="flex-1 flex items-center justify-between h-7 px-1 rounded border border-[var(--knom-border)] bg-[var(--knom-well)]">
              <button
                type="button"
                aria-label="Octave down"
                onClick={() => onChangeKeyboard({ octave: Math.max(1, keyboard.octave - 1) })}
                className="text-[var(--knom-text-muted)] hover:text-[var(--knom-text)] p-0.5"
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <span className="font-mono-num text-[10px] text-[var(--knom-text)] whitespace-nowrap">
                {STRIP_NOTE_LABELS[keyboard.rootNote]}
                {keyboard.octave}
              </span>
              <button
                type="button"
                aria-label="Octave up"
                onClick={() => onChangeKeyboard({ octave: Math.min(5, keyboard.octave + 1) })}
                className="text-[var(--knom-text-muted)] hover:text-[var(--knom-text)] p-0.5"
              >
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 flex-1 min-h-[76px]">
            <div className="flex flex-col items-center gap-1">
              <div
                onPointerDown={(e) => handleStripDrag(e, 'pitch', true)}
                onPointerMove={(e) => handleStripDrag(e, 'pitch', true)}
                onPointerUp={(e) => handleStripDrag(e, 'pitch', true)}
                onPointerCancel={(e) => handleStripDrag(e, 'pitch', true)}
                aria-label="Pitch bend touch strip"
                className="relative w-full flex-1 rounded bg-[var(--knom-well)] border border-[var(--knom-border-strong)] cursor-ns-resize touch-none overflow-hidden"
              >
                <div
                  className="absolute left-1 right-1 h-2 rounded-[2px] bg-[var(--knom-text)] -translate-y-1/2"
                  style={{ top: `${(1 - (keyboard.pitchStrip + 1) / 2) * 100}%` }}
                />
              </div>
              <span className="text-[8.5px] font-semibold tracking-[0.06em] uppercase text-[var(--knom-text-dim)]">
                Pitch
              </span>
            </div>

            <div className="flex flex-col items-center gap-1">
              <div
                onPointerDown={(e) => handleStripDrag(e, 'filter', false)}
                onPointerMove={(e) => handleStripDrag(e, 'filter', false)}
                onPointerUp={(e) => handleStripDrag(e, 'filter', false)}
                aria-label="Filter cutoff touch strip"
                className="relative w-full flex-1 rounded bg-[var(--knom-well)] border border-[var(--knom-border-strong)] cursor-ns-resize touch-none overflow-hidden"
              >
                <div
                  className="absolute left-0 right-0 bottom-0 bg-[var(--knom-accent)]/30"
                  style={{ height: `${keyboard.filterStrip * 100}%` }}
                />
                <div
                  className="absolute left-1 right-1 h-2 rounded-[2px] bg-[var(--knom-accent)] -translate-y-1/2"
                  style={{ top: `${(1 - keyboard.filterStrip) * 100}%` }}
                />
              </div>
              <span className="text-[8.5px] font-semibold tracking-[0.06em] uppercase text-[var(--knom-text-dim)]">
                Flt Cut
              </span>
            </div>
          </div>
        </div>

        {/* Fretless Capacitive Microtonal Touchplate */}
        <div className="flex-1 flex flex-col gap-1.5 min-w-0">
          <div
            ref={plateRef}
            data-testid="microtonal-touchplate"
            onPointerDown={handlePlateDown}
            onPointerMove={handlePlateMove}
            onPointerUp={handlePlateUp}
            onPointerCancel={handlePlateUp}
            onContextMenu={(e) => {
              e.preventDefault();
              const rect = e.currentTarget.getBoundingClientRect();
              const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const semi = nx * TOTAL_SEMITONES;
              const resolved = resolveMicrotonalPitch(
                semi,
                keyboard.rootNote,
                keyboard.octave,
                scaleId,
                customEdo,
                keyboard.lockKey,
                keyboard.microtone,
              );
              const id = `pin-${Math.round(semi * 10)}`;
              setPinned((prev) => [...prev.slice(-5), { semi, label: resolved.noteLabel, cents: resolved.centsOffset }]);
              onNoteOn(id, semi, 0.72, 0.5);
            }}
            className="relative flex-1 min-h-[104px] rounded-md border border-[var(--knom-border-strong)] bg-[var(--knom-well)] touchplate-grooves overflow-hidden cursor-crosshair select-none touch-none"
          >
            {/* Octave grid guides */}
            <div className="absolute top-1 left-2 text-[8.5px] font-mono-num uppercase text-[var(--knom-text-dim)] pointer-events-none">
              Root
            </div>
            <div className="absolute top-1 left-1/2 -translate-x-1/2 text-[8.5px] font-mono-num uppercase text-[var(--knom-text-dim)] pointer-events-none">
              +1 Oct
            </div>
            <div className="absolute top-1 right-2 text-[8.5px] font-mono-num uppercase text-[var(--knom-text-dim)] pointer-events-none">
              +2 Oct
            </div>

            {/* Scale degree vertical capacitive strips */}
            {markers.map((m, i) => (
              <div
                key={`${m.label}-${i}`}
                className="absolute top-0 bottom-0 -translate-x-1/2 pointer-events-none flex flex-col justify-end items-center pb-1.5"
                style={{ left: `${m.pct}%` }}
              >
                <div
                  className="h-full border-x rounded-[2px]"
                  style={{
                    width: m.isRoot || m.isOctave ? 22 : 16,
                    backgroundColor: m.isRoot
                      ? 'rgba(224, 108, 63, 0.14)'
                      : m.isOctave
                        ? 'rgba(240, 232, 220, 0.08)'
                        : 'rgba(240, 232, 220, 0.035)',
                    borderColor: m.isRoot
                      ? 'var(--knom-accent)'
                      : 'var(--knom-border-strong)',
                  }}
                />
                <span
                  className={`absolute bottom-1 text-[9px] font-mono-num ${
                    m.isRoot ? 'text-[var(--knom-accent)] font-semibold' : 'text-[var(--knom-text-muted)]'
                  }`}
                >
                  {m.label}
                </span>
              </div>
            ))}

            {/* Pinned notes */}
            {pinned.map((p, idx) => (
              <div
                key={`${p.label}-${idx}`}
                className="absolute top-2 bottom-2 w-[3px] -translate-x-1/2 bg-[var(--knom-accent)]/80 rounded-full pointer-events-none"
                style={{ left: `${(p.semi / TOTAL_SEMITONES) * 100}%` }}
              >
                <span className="absolute top-0 left-2 px-1 py-0.5 rounded text-[9px] font-mono-num bg-[var(--knom-accent)] text-white whitespace-nowrap">
                  {p.label} {formatCents(p.cents)}
                </span>
              </div>
            ))}

            {/* Active live touch cursor & cent readout */}
            {readout && (
              <div
                className="absolute top-0 bottom-0 w-[2px] -translate-x-1/2 bg-[var(--knom-accent)] pointer-events-none"
                style={{ left: `${Math.max(2, Math.min(98, readout.semi))}%` }}
              >
                <div className="absolute top-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-[var(--knom-panel-elevated)] border border-[var(--knom-accent)] text-[10px] font-mono-num text-[var(--knom-text)] whitespace-nowrap shadow-md">
                  {readout.label} {formatCents(readout.cents)}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-[9px] tracking-[0.05em] uppercase text-[var(--knom-text-dim)] px-0.5">
            <span className="truncate">
              Fretless glide + soft magnet · Slide X: pitch · Y: {keyboard.pressTarget.toLowerCase()} · Shift / Right-click: pin note
            </span>
            <span className="hidden sm:inline font-mono-num shrink-0 ml-2">
              {scaleCents.length} notes/oct
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
