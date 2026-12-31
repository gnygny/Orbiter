import React, { useState } from 'react';
import { CircleDot, Download, Loader2, Plug, Sparkles, Square, X } from 'lucide-react';
import { clonePatch } from '../synth/presets';
import { STEM_META, type MidiDeviceInfo, type MonkPatch, type StemId } from '../synth/types';
import { safeFilename, triggerDownload } from '../synth/wavEncoder';

export type ModalTab = 'ai' | 'export' | 'midi';

interface AiAndExportModalProps {
  open: boolean;
  tab: ModalTab;
  onChangeTab: (tab: ModalTab) => void;
  currentPatch: MonkPatch;
  audioRunning: boolean;
  recording: boolean;
  elapsedSec: number;
  availableStems: Array<'master' | StemId>;
  midiDevices: MidiDeviceInfo[];
  midiError: string | null;
  midiConnected: boolean;
  onConnectMidi: () => void;
  onSelectMidiInput: (id: string | 'all') => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onDownloadStem: (id: 'master' | StemId) => void;
  onApplyAiPatch: (patch: MonkPatch) => void;
  onClose: () => void;
}

const AI_IDEAS = [
  'Desert cathedral organ at dusk in Maqam Hijaz',
  'Frozen Icelandic glass bells drifting inside wide shimmer',
  'Warm cassette tape harmonium with gentle rain and cello',
  'Hypnotic nocturnal Hirajoshi marimba arpeggio over sub pulse',
];

export function AiAndExportModal({
  open,
  tab,
  onChangeTab,
  currentPatch,
  audioRunning,
  recording,
  elapsedSec,
  availableStems,
  midiDevices,
  midiError,
  midiConnected,
  onConnectMidi,
  onSelectMidiInput,
  onStartRecording,
  onStopRecording,
  onDownloadStem,
  onApplyAiPatch,
  onClose,
}: AiAndExportModalProps) {
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (trimmed.length < 3) {
      setError('Describe a mood, instrument, or tuning first.');
      return;
    }
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch('/api/generate-preset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Could not generate preset.');
        return;
      }
      const r = data.recipe;
      const next = clonePatch(currentPatch);
      next.id = `ai-${Date.now()}`;
      next.name = r.name || 'AI Sound Patch';
      next.description = r.description || trimmed;
      next.isAi = true;
      next.isUser = true;
      next.scaleId = r.scaleId ?? next.scaleId;
      next.keyboard.rootNote = typeof r.rootNote === 'number' ? r.rootNote : next.keyboard.rootNote;
      next.bpm = typeof r.bpm === 'number' ? r.bpm : next.bpm;
      next.harmonize = Boolean(r.harmonize);
      next.orbiter.mode = r.orbiterMode ?? next.orbiter.mode;
      next.clusters[0].engine = r.cluster1Engine ?? next.clusters[0].engine;
      next.clusters[1].engine = r.cluster2Engine ?? next.clusters[1].engine;
      next.clusters[2].engine = r.cluster3Engine ?? next.clusters[2].engine;
      next.voice1.engine = r.voice1Engine ?? next.voice1.engine;
      next.voice1.shape = typeof r.voice1Shape === 'number' ? r.voice1Shape : next.voice1.shape;
      next.voice1.tone = typeof r.voice1Tone === 'number' ? r.voice1Tone : next.voice1.tone;
      next.voice1.attack = typeof r.voice1Attack === 'number' ? r.voice1Attack : next.voice1.attack;
      next.voice1.release = typeof r.voice1Release === 'number' ? r.voice1Release : next.voice1.release;
      next.atmosphere.texture = r.atmosphereTexture ?? next.atmosphere.texture;
      next.atmosphere.level = typeof r.atmosphereLevel === 'number' ? r.atmosphereLevel : next.atmosphere.level;
      next.filters.cutL = typeof r.filterCut === 'number' ? r.filterCut : next.filters.cutL;
      next.filters.cutR = next.filters.cutL;
      next.filters.resL = typeof r.filterRes === 'number' ? r.filterRes : next.filters.resL;
      next.filters.resR = next.filters.resL;
      next.arp.enabled = Boolean(r.arpEnabled);

      next.fxChain = next.fxChain.map((slot) => {
        if (slot.id === 'cloud') return { ...slot, mix: r.shimmerMix ?? slot.mix };
        if (slot.id === 'reverb') return { ...slot, mix: r.reverbMix ?? slot.mix };
        if (slot.id === 'delay') return { ...slot, mix: r.delayMix ?? slot.mix };
        return slot;
      });

      onApplyAiPatch(next);
      onClose();
    } catch {
      setError('Network error reaching the AI sound designer.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPatchJson = () => {
    const blob = new Blob([JSON.stringify(currentPatch, null, 2)], { type: 'application/json' });
    triggerDownload(blob, `${safeFilename(currentPatch.name)}.monk.json`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Studio tools"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-xl border border-[var(--monk-border-strong)] bg-[var(--monk-panel)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--monk-border)]">
          <div className="flex items-center gap-1">
            {([
              ['ai', 'AI Sound Designer'],
              ['export', 'Stem & WAV Export'],
              ['midi', 'Web MIDI'],
            ] as Array<[ModalTab, string]>).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === id
                    ? 'bg-[var(--monk-accent-soft)] text-[var(--monk-text)] border border-[var(--monk-accent)]'
                    : 'text-[var(--monk-text-muted)] hover:text-[var(--monk-text)] border border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Close studio tools"
            onClick={onClose}
            className="p-1.5 rounded text-[var(--monk-text-muted)] hover:text-[var(--monk-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          {tab === 'ai' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[var(--monk-text)]">
                  Generate a living patch from description
                </h3>
                <p className="text-xs text-[var(--monk-text-muted)] mt-1">
                  Describe the space, instruments, tuning mood, or texture. All three clusters, Voice 1 FM parameters, atmosphere, orbiter, and FX update immediately.
                </p>
              </div>

              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g., Warm bowed glass and choir inside a cavern tuned to Maqam Saba..."
                className="w-full p-3 rounded-lg bg-[var(--monk-well)] border border-[var(--monk-border-strong)] text-sm text-[var(--monk-text)] placeholder:text-[var(--monk-text-dim)] focus-visible:outline-2 focus-visible:outline-[var(--monk-accent)]"
              />

              <div className="flex flex-wrap gap-1.5">
                {AI_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setPrompt(idea)}
                    className="px-2.5 py-1 rounded border border-[var(--monk-border)] text-[11px] text-[var(--monk-text-muted)] hover:text-[var(--monk-text)] hover:border-[var(--monk-border-strong)] transition-colors text-left"
                  >
                    {idea}
                  </button>
                ))}
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-md border border-[var(--monk-border)] text-xs font-medium text-[var(--monk-text-muted)] hover:text-[var(--monk-text)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={generating}
                  onClick={handleGenerate}
                  className="flex items-center gap-2 px-4 py-2 rounded-md bg-[var(--monk-accent)] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-60"
                >
                  {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {generating ? 'Designing Patch...' : 'Generate Sound'}
                </button>
              </div>
            </div>
          )}

          {tab === 'export' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[var(--monk-text)]">
                  24-Bit WAV Recorder &amp; Stem Export
                </h3>
                <p className="text-xs text-[var(--monk-text-muted)] mt-1">
                  Captures the master stereo mix alongside five discrete stems (Clusters I–III, Voice 1, and Atmosphere) simultaneously in lossless 24-bit PCM WAV.
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg border border-[var(--monk-border-strong)] bg-[var(--monk-well)]">
                <div>
                  <div className="font-mono-num text-lg font-medium text-[var(--monk-text)]">
                    {new Date(elapsedSec * 1000).toISOString().slice(14, 19)}
                  </div>
                  <div className="text-[11px] text-[var(--monk-text-muted)]">
                    {recording
                      ? 'Recording master + 5 stems...'
                      : !audioRunning
                        ? 'Start Audio in the top bar before recording'
                        : availableStems.length > 0
                          ? 'Take ready for download'
                          : 'Ready to capture 24-bit stereo stems'}
                  </div>
                </div>

                {!recording ? (
                  <button
                    type="button"
                    disabled={!audioRunning}
                    onClick={onStartRecording}
                    className="flex items-center gap-2 px-4 py-2 rounded-md bg-[var(--monk-accent)] text-white text-xs font-semibold disabled:opacity-40"
                  >
                    <CircleDot className="w-3.5 h-3.5" />
                    Record Stems
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onStopRecording}
                    className="flex items-center gap-2 px-4 py-2 rounded-md bg-[var(--monk-text)] text-[var(--monk-bg)] text-xs font-semibold"
                  >
                    <Square className="w-3.5 h-3.5" />
                    Stop &amp; Prepare
                  </button>
                )}
              </div>

              {availableStems.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(['master', 'cluster1', 'cluster2', 'cluster3', 'voice1', 'atmosphere'] as Array<'master' | StemId>).map((id) => {
                    const ready = availableStems.includes(id);
                    const label = id === 'master' ? 'Master Mix' : STEM_META[id].label;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={!ready}
                        onClick={() => onDownloadStem(id)}
                        className="flex items-center justify-between px-3 py-2 rounded border border-[var(--monk-border-strong)] bg-[var(--monk-panel-elevated)] text-xs text-[var(--monk-text)] hover:border-[var(--monk-accent)] disabled:opacity-35 transition-colors"
                      >
                        <span>{label}</span>
                        <Download className="w-3.5 h-3.5 text-[var(--monk-accent)]" />
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-[var(--monk-border)]">
                <span className="text-xs text-[var(--monk-text-muted)]">
                  Save preset configuration (.monk.json)
                </span>
                <button
                  type="button"
                  onClick={handleDownloadPatchJson}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-[var(--monk-border-strong)] text-xs text-[var(--monk-text)] hover:border-[var(--monk-accent)]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Patch
                </button>
              </div>
            </div>
          )}

          {tab === 'midi' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[var(--monk-text)]">
                  Hardware MIDI &amp; Expression Mapping
                </h3>
                <p className="text-xs text-[var(--monk-text-muted)] mt-1">
                  Connect any USB/Bluetooth MIDI keyboard or MPE controller. Notes auto-quantize to the active scale, Maqam, or custom EDO. Pitch bend glides smoothly, Mod Wheel/CC74 sweeps filters, and aftertouch drives FM depth.
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg border border-[var(--monk-border)] bg-[var(--monk-well)]">
                <div className="text-xs">
                  <div className="font-medium text-[var(--monk-text)]">
                    {midiConnected ? `${midiDevices.length} MIDI input(s) active` : 'Not connected'}
                  </div>
                  <div className="text-[var(--monk-text-muted)] mt-0.5">
                    {midiError ?? 'Click Connect to scan attached MIDI controllers'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onConnectMidi}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[var(--monk-accent)] text-white text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                >
                  <Plug className="w-3.5 h-3.5" />
                  {midiConnected ? 'Rescan' : 'Connect MIDI'}
                </button>
              </div>

              {midiDevices.length > 0 && (
                <div className="space-y-1.5">
                  <label htmlFor="midi-input-select" className="text-xs font-medium text-[var(--monk-text-muted)]">
                    Active Input
                  </label>
                  <select
                    id="midi-input-select"
                    onChange={(e) => onSelectMidiInput(e.target.value)}
                    className="w-full h-9 px-3 rounded bg-[var(--monk-well)] border border-[var(--monk-border-strong)] text-xs text-[var(--monk-text)]"
                  >
                    <option value="all">All Connected MIDI Devices</option>
                    {midiDevices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.manufacturer})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
