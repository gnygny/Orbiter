import React, { useRef, useState } from 'react';
import type { LfoBinding } from '../synth/types';

interface KnobProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: number;
  size?: 'sm' | 'md' | 'lg';
  displayValue?: string;
  accent?: boolean;
  lfo?: LfoBinding;
  onChange: (val: number) => void;
  onLfoChange?: (binding: LfoBinding) => void;
}

export function Knob({
  label,
  value,
  min = 0,
  max = 1,
  defaultValue,
  size = 'md',
  displayValue,
  accent = false,
  lfo,
  onChange,
  onLfoChange,
}: KnobProps) {
  const dragRef = useRef<{ startY: number; startVal: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [showLfo, setShowLfo] = useState(false);

  const norm = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  const angle = -135 + norm * 270;
  const px = size === 'sm' ? 32 : size === 'lg' ? 46 : 38;
  const r = px / 2 - 3;
  const cx = px / 2;
  const cy = px / 2;
  const arcLen = 2 * Math.PI * r * (270 / 360);
  const dashOffset = arcLen * (1 - norm);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button === 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startY: e.clientY, startVal: value };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current) return;
    const dy = dragRef.current.startY - e.clientY;
    const sens = e.shiftKey ? 420 : 150;
    const delta = (dy / sens) * (max - min);
    const next = Math.max(min, Math.min(max, dragRef.current.startVal + delta));
    onChange(next);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const delta = (-e.deltaY / 1000) * (max - min);
    onChange(Math.max(min, Math.min(max, value + delta)));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = (max - min) * (e.shiftKey ? 0.01 : 0.05);
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(Math.min(max, value + step));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(Math.max(min, value - step));
    }
  };

  const readVal = displayValue ?? `${Math.round(norm * 100)}%`;

  return (
    <div className="relative flex flex-col items-center gap-1 select-none touch-none">
      <button
        type="button"
        aria-label={`${label}: ${readVal}`}
        title={`${label}: ${readVal} (drag up/down, double-click reset${onLfoChange ? ', right-click LFO' : ''})`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        onDoubleClick={() => defaultValue !== undefined && onChange(defaultValue)}
        onContextMenu={(e) => {
          if (!onLfoChange) return;
          e.preventDefault();
          setShowLfo((v) => !v);
        }}
        className="group relative flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--monk-accent)] cursor-ns-resize"
        style={{ width: px, height: px }}
      >
        <svg width={px} height={px} viewBox={`0 0 ${px} ${px}`} className="overflow-visible">
          {/* Background track arc */}
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="var(--monk-border-strong)"
            strokeWidth={2}
            strokeDasharray={`${arcLen} 999`}
            strokeLinecap="round"
            transform={`rotate(135 ${cx} ${cy})`}
          />
          {/* Active value arc */}
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={accent || lfo?.enabled ? 'var(--monk-accent)' : 'var(--monk-text-muted)'}
            strokeWidth={2.2}
            strokeDasharray={`${arcLen} 999`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            transform={`rotate(135 ${cx} ${cy})`}
          />
          {/* Machined knob cap */}
          <circle
            cx={cx}
            cy={cy}
            r={r - 4}
            fill="var(--monk-knob-top)"
            stroke="var(--monk-knob-rim)"
            strokeWidth={1}
          />
          {/* Indicator notch */}
          <g transform={`rotate(${angle} ${cx} ${cy})`}>
            <line
              x1={cx}
              y1={cy - 2}
              x2={cx}
              y2={cy - (r - 5)}
              stroke="var(--monk-knob-mark)"
              strokeWidth={1.8}
              strokeLinecap="round"
            />
          </g>
        </svg>
      </button>

      <span className="text-[9.5px] font-medium tracking-[0.06em] uppercase text-[var(--monk-text-muted)] whitespace-nowrap">
        {dragging ? <span className="font-mono-num text-[var(--monk-accent)]">{readVal}</span> : label}
      </span>

      {showLfo && onLfoChange && (
        <div
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-40 p-2.5 rounded-lg border border-[var(--monk-border-strong)] bg-[var(--monk-panel-elevated)] shadow-xl text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium text-[var(--monk-text)]">{label} LFO</span>
            <button
              type="button"
              onClick={() => setShowLfo(false)}
              className="text-[var(--monk-text-muted)] hover:text-[var(--monk-text)] px-1"
            >
              ×
            </button>
          </div>
          <label className="flex items-center justify-between mb-2 text-[11px] text-[var(--monk-text-muted)]">
            <span>Enable</span>
            <input
              type="checkbox"
              checked={lfo?.enabled ?? false}
              onChange={(e) =>
                onLfoChange({
                  rate: lfo?.rate ?? 0.4,
                  depth: lfo?.depth ?? 0.2,
                  enabled: e.target.checked,
                })
              }
            />
          </label>
          <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] text-[var(--monk-text-muted)]">
              <span>Rate</span>
              <span className="font-mono-num">{(lfo?.rate ?? 0.4).toFixed(2)} Hz</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={4}
              step={0.05}
              value={lfo?.rate ?? 0.4}
              onChange={(e) =>
                onLfoChange({
                  rate: Number(e.target.value),
                  depth: lfo?.depth ?? 0.2,
                  enabled: true,
                })
              }
              className="monk-range w-full"
            />
            <div className="flex justify-between text-[10px] text-[var(--monk-text-muted)]">
              <span>Depth</span>
              <span className="font-mono-num">{Math.round((lfo?.depth ?? 0.2) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.02}
              max={0.5}
              step={0.01}
              value={lfo?.depth ?? 0.2}
              onChange={(e) =>
                onLfoChange({
                  rate: lfo?.rate ?? 0.4,
                  depth: Number(e.target.value),
                  enabled: true,
                })
              }
              className="monk-range w-full"
            />
          </div>
        </div>
      )}
    </div>
  );
}
