import React, { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Power } from 'lucide-react';
import { Knob } from './Knob';
import type { FxSlot } from '../synth/types';

interface FxRackProps {
  chain: FxSlot[];
  onReorder: (fromIndex: number, toIndex: number) => void;
  onUpdateSlot: (id: FxSlot['id'], patch: Partial<FxSlot>) => void;
}

export function FxRack({ chain, onReorder, onUpdateSlot }: FxRackProps) {
  const [selectedId, setSelectedId] = useState<FxSlot['id']>(chain[0]?.id ?? 'chorus');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const selected = chain.find((s) => s.id === selectedId) ?? chain[0];

  const paramLabels = (id: FxSlot['id']) => {
    switch (id) {
      case 'chorus':
        return { p1: 'Rate', p2: 'Depth', p3: undefined };
      case 'delay':
        return { p1: 'Time', p2: 'Feedback', p3: undefined };
      case 'cloud':
        return { p1: 'Size', p2: 'Shimmer', p3: 'Freeze' };
      case 'reverb':
        return { p1: 'Decay', p2: 'Damping', p3: 'Width' };
    }
  };

  const labels = paramLabels(selected.id);

  return (
    <div className="flex flex-col h-full gap-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-[var(--knom-text)]">
          Studio FX
        </span>
        <span className="text-[10px] text-[var(--knom-text-dim)]">Drag to reorder</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 min-h-0">
        {/* Left: Draggable 4-slot chain */}
        <div className="flex flex-col gap-1.5">
          {chain.map((slot, idx) => {
            const isSelected = slot.id === selected.id;
            const isOver = overIndex === idx && dragIndex !== null && dragIndex !== idx;
            return (
              <div
                key={slot.id}
                draggable
                onDragStart={(e) => {
                  setDragIndex(idx);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(idx));
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverIndex(idx);
                }}
                onDragLeave={() => setOverIndex(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = dragIndex ?? Number(e.dataTransfer.getData('text/plain'));
                  if (!Number.isNaN(from) && from !== idx) {
                    onReorder(from, idx);
                  }
                  setDragIndex(null);
                  setOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setOverIndex(null);
                }}
                className={`group flex flex-col gap-1 px-2 py-1.5 rounded border transition-colors ${
                  isOver
                    ? 'border-[var(--knom-accent)] bg-[var(--knom-accent-soft)]'
                    : isSelected
                      ? 'border-[var(--knom-border-strong)] bg-[var(--knom-panel-elevated)]'
                      : 'border-[var(--knom-border)] bg-[var(--knom-well)]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedId(slot.id)}
                    className="flex items-center gap-1.5 text-left min-w-0 flex-1"
                  >
                    <GripVertical className="w-3 h-3 text-[var(--knom-text-dim)] shrink-0 cursor-grab" />
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        slot.enabled ? 'bg-[var(--knom-accent)]' : 'bg-[var(--knom-border-strong)]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold tracking-[0.06em] uppercase text-[var(--knom-text)] truncate">
                        {slot.label}
                      </div>
                      <div className="text-[8.5px] tracking-[0.05em] uppercase text-[var(--knom-text-dim)] truncate">
                        {slot.sublabel}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Move ${slot.label} up`}
                      disabled={idx === 0}
                      onClick={() => onReorder(idx, idx - 1)}
                      className="p-0.5 text-[var(--knom-text-dim)] hover:text-[var(--knom-text)] disabled:opacity-25 md:hidden"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${slot.label} down`}
                      disabled={idx === chain.length - 1}
                      onClick={() => onReorder(idx, idx + 1)}
                      className="p-0.5 text-[var(--knom-text-dim)] hover:text-[var(--knom-text)] disabled:opacity-25 md:hidden"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Toggle ${slot.label}`}
                      aria-pressed={slot.enabled}
                      onClick={() => onUpdateSlot(slot.id, { enabled: !slot.enabled })}
                      className={`p-1 rounded transition-colors ${
                        slot.enabled ? 'text-[var(--knom-accent)]' : 'text-[var(--knom-text-dim)]'
                      }`}
                    >
                      <Power className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Mini mix bar */}
                <div className="h-[2px] w-full rounded-full bg-[var(--knom-border)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--knom-accent)] transition-all duration-150"
                    style={{ width: `${slot.enabled ? slot.mix * 100 : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Active slot parameter editor */}
        <div className="flex flex-col justify-between p-2.5 rounded border border-[var(--knom-border)] bg-[var(--knom-well)]/60">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--knom-border)]">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--knom-text)] truncate">
              {selected.sublabel}
            </span>
            {selected.id === 'delay' && (
              <button
                type="button"
                onClick={() => onUpdateSlot(selected.id, { sync: !selected.sync })}
                className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border transition-colors ${
                  selected.sync
                    ? 'border-[var(--knom-accent)] text-[var(--knom-accent)] bg-[var(--knom-accent-soft)]'
                    : 'border-[var(--knom-border-strong)] text-[var(--knom-text-muted)]'
                }`}
              >
                SYNC
              </button>
            )}
            {selected.id === 'cloud' && (
              <button
                type="button"
                onClick={() => onUpdateSlot(selected.id, { param3: (selected.param3 ?? 0) > 0.5 ? 0 : 1 })}
                className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border transition-colors ${
                  (selected.param3 ?? 0) > 0.5
                    ? 'border-[var(--knom-accent)] text-[var(--knom-accent)] bg-[var(--knom-accent-soft)]'
                    : 'border-[var(--knom-border-strong)] text-[var(--knom-text-muted)]'
                }`}
              >
                FREEZE
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-y-3 gap-x-2 py-2 place-items-center flex-1">
            <Knob
              label={labels.p1}
              value={selected.param1}
              defaultValue={0.5}
              onChange={(param1) => onUpdateSlot(selected.id, { param1 })}
            />
            <Knob
              label={labels.p2}
              value={selected.param2}
              defaultValue={0.45}
              onChange={(param2) => onUpdateSlot(selected.id, { param2 })}
            />
            <div className={labels.p3 && selected.id === 'reverb' ? '' : 'col-span-2'}>
              <Knob
                label="Mix"
                size="md"
                accent
                value={selected.mix}
                defaultValue={0.4}
                onChange={(mix) => onUpdateSlot(selected.id, { mix })}
              />
            </div>
            {labels.p3 && selected.id === 'reverb' && (
              <Knob
                label={labels.p3}
                value={selected.param3 ?? 0.8}
                defaultValue={0.8}
                onChange={(param3) => onUpdateSlot(selected.id, { param3 })}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
