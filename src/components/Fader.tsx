import React, { useRef } from 'react';

interface FaderProps {
  index: number;
  value: number; // 0..1
  muted?: boolean;
  active?: boolean;
  height?: number;
  label?: string;
  onChange: (value: number) => void;
  onToggleMute?: () => void;
}

export function Fader({
  index,
  value,
  muted = false,
  active = false,
  height = 76,
  label,
  onChange,
  onToggleMute,
}: FaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const updateFromClientY = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const norm = 1 - (clientY - rect.top) / rect.height;
    onChange(Math.max(0, Math.min(1, norm)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientY(e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateFromClientY(e.clientY);
  };

  const clamped = Math.max(0, Math.min(1, value));
  const topPct = (1 - clamped) * 100;

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label ?? `Fader ${index}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped * 100)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            onChange(Math.min(1, clamped + 0.05));
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            onChange(Math.max(0, clamped - 0.05));
          }
        }}
        className="relative w-5 flex items-center justify-center cursor-ns-resize touch-none focus-visible:outline-2 focus-visible:outline-[var(--monk-accent)] rounded-sm"
        style={{ height }}
      >
        {/* Rail */}
        <div className="absolute w-[2px] h-full rounded-full bg-[var(--monk-border-strong)]" />
        {/* Fill */}
        <div
          className="absolute bottom-0 w-[2px] rounded-full transition-[opacity] duration-150"
          style={{
            height: `${clamped * 100}%`,
            backgroundColor: muted ? 'var(--monk-text-dim)' : active ? 'var(--monk-accent)' : 'var(--monk-text-muted)',
            opacity: muted ? 0.35 : 0.9,
          }}
        />
        {/* Thumb cap */}
        <div
          className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-2 rounded-[2px] border border-[var(--monk-border-strong)] shadow-sm transition-colors"
          style={{
            top: `${topPct}%`,
            backgroundColor: active ? 'var(--monk-accent)' : muted ? 'var(--monk-panel)' : 'var(--monk-text)',
            opacity: muted ? 0.5 : 0.92,
          }}
        />
      </div>

      {onToggleMute ? (
        <button
          type="button"
          onClick={onToggleMute}
          aria-pressed={!muted}
          aria-label={`Toggle voice ${index}`}
          className={`w-6 h-4 rounded-[3px] text-[9px] font-mono-num flex items-center justify-center border transition-colors ${
            muted
              ? 'border-[var(--monk-border)] text-[var(--monk-text-dim)] bg-transparent'
              : 'border-[var(--monk-border-strong)] text-[var(--monk-text)] bg-[var(--monk-panel-elevated)]'
          }`}
        >
          {index}
        </button>
      ) : (
        <span
          className={`w-2 h-2 rounded-full ${
            active ? 'bg-[var(--monk-accent)]' : 'bg-[var(--monk-border-strong)]'
          }`}
        />
      )}
    </div>
  );
}
