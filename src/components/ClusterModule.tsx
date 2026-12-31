import React from 'react';
import { Power } from 'lucide-react';
import { Fader } from './Fader';
import { Knob } from './Knob';
import {
  CLUSTER_ENGINES,
  type ClusterMode,
  type ClusterState,
  type LfoBinding,
  type VoicingMode,
} from '../synth/types';

interface ClusterModuleProps {
  title: string;
  cluster: ClusterState;
  lfoMap: Record<string, LfoBinding>;
  prefix: string;
  onChange: (patch: Partial<ClusterState>) => void;
  onLfoChange: (key: string, binding: LfoBinding) => void;
}

const MODES: ClusterMode[] = ['HOLD', 'SWELL', 'BREATHE', 'PULSE'];
const VOICINGS: VoicingMode[] = ['ROOT', 'FIFTHS', 'SUS2', 'MAJ7', 'MIN9', 'CLUSTER', 'OCTAVE', 'OPEN'];

export function ClusterModule({
  title,
  cluster,
  lfoMap,
  prefix,
  onChange,
  onLfoChange,
}: ClusterModuleProps) {
  return (
    <div className={`flex flex-col h-full gap-1.5 transition-opacity ${cluster.enabled ? 'opacity-100' : 'opacity-60'}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => onChange({ enabled: !cluster.enabled })}
            aria-label={`Toggle ${title}`}
            aria-pressed={cluster.enabled}
            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
              cluster.enabled
                ? 'border-[var(--monk-accent)] text-[var(--monk-accent)] bg-[var(--monk-accent-soft)]'
                : 'border-[var(--monk-border-strong)] text-[var(--monk-text-dim)]'
            }`}
          >
            <Power className="w-2.5 h-2.5" />
          </button>
          <span className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-[var(--monk-text)] truncate">
            {title}
          </span>
        </div>
        <span className="text-[9.5px] font-mono-num text-[var(--monk-text-dim)] shrink-0">6V</span>
      </div>

      {/* Engine selector */}
      <select
        aria-label={`${title} engine`}
        value={cluster.engine}
        onChange={(e) => onChange({ engine: e.target.value as ClusterState['engine'] })}
        className="w-full h-7 px-2 rounded bg-[var(--monk-well)] border border-[var(--monk-border)] text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--monk-text)] focus-visible:outline-2 focus-visible:outline-[var(--monk-accent)]"
      >
        {CLUSTER_ENGINES.map((eng) => (
          <option key={eng} value={eng}>
            {eng}
          </option>
        ))}
      </select>

      {/* Mode & Voicing */}
      <div className="grid grid-cols-2 gap-1.5">
        <select
          aria-label={`${title} envelope mode`}
          value={cluster.mode}
          onChange={(e) => onChange({ mode: e.target.value as ClusterMode })}
          className="h-6 px-1.5 rounded bg-[var(--monk-well)] border border-[var(--monk-border)] text-[10px] font-medium uppercase text-[var(--monk-text-muted)]"
        >
          {MODES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select
          aria-label={`${title} voicing`}
          value={cluster.voicing}
          onChange={(e) => onChange({ voicing: e.target.value as VoicingMode })}
          className="h-6 px-1.5 rounded bg-[var(--monk-well)] border border-[var(--monk-border)] text-[10px] font-medium uppercase text-[var(--monk-text-muted)]"
        >
          {VOICINGS.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </div>

      {/* 6 vertical harmonic voice faders */}
      <div className="grid grid-cols-6 gap-1 px-1 py-1.5 rounded border border-[var(--monk-border)] bg-[var(--monk-well)]/60">
        {cluster.faders.map((val, vi) => (
          <Fader
            key={vi}
            index={vi + 1}
            value={val}
            muted={cluster.mutes[vi]}
            active={!cluster.mutes[vi] && cluster.enabled && val > 0.65}
            height={56}
            label={`${title} voice ${vi + 1}`}
            onChange={(nextVal) => {
              const faders = [...cluster.faders];
              faders[vi] = nextVal;
              onChange({ faders });
            }}
            onToggleMute={() => {
              const mutes = [...cluster.mutes];
              mutes[vi] = !mutes[vi];
              onChange({ mutes });
            }}
          />
        ))}
      </div>

      {/* 6 hardware rotary knobs */}
      <div className="grid grid-cols-3 gap-x-1 gap-y-1.5 pt-0.5 place-items-center">
        <Knob
          label="Tune"
          size="sm"
          value={cluster.tune}
          min={-24}
          max={24}
          defaultValue={0}
          displayValue={`${cluster.tune >= 0 ? '+' : ''}${Math.round(cluster.tune)}st`}
          onChange={(tune) => onChange({ tune: Math.round(tune) })}
        />
        <Knob
          label="Timbre"
          size="sm"
          value={cluster.timbre}
          defaultValue={0.55}
          lfo={lfoMap[`${prefix}.timbre`]}
          onLfoChange={(b) => onLfoChange(`${prefix}.timbre`, b)}
          onChange={(timbre) => onChange({ timbre })}
        />
        <Knob
          label="Level"
          size="sm"
          accent
          value={cluster.level}
          defaultValue={0.65}
          lfo={lfoMap[`${prefix}.level`]}
          onLfoChange={(b) => onLfoChange(`${prefix}.level`, b)}
          onChange={(level) => onChange({ level })}
        />
        <Knob
          label="Pan"
          size="sm"
          value={cluster.pan}
          min={-1}
          max={1}
          defaultValue={0}
          displayValue={cluster.pan === 0 ? 'C' : `${cluster.pan > 0 ? 'R' : 'L'}${Math.round(Math.abs(cluster.pan) * 100)}`}
          onChange={(pan) => onChange({ pan })}
        />
        <Knob
          label="Spread"
          size="sm"
          value={cluster.spread}
          defaultValue={0.65}
          onChange={(spread) => onChange({ spread })}
        />
        <Knob
          label="FX Send"
          size="sm"
          value={cluster.fxSend}
          defaultValue={0.55}
          onChange={(fxSend) => onChange({ fxSend })}
        />
      </div>
    </div>
  );
}
