/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Dices,
  Download,
  Heart,
  HelpCircle,
  Link2,
  Moon,
  Play,
  Power,
  Sparkles,
  Square,
  Sun,
} from 'lucide-react';
import { AiAndExportModal, type ModalTab } from './components/AiAndExportModal';
import { ClusterModule } from './components/ClusterModule';
import { Fader } from './components/Fader';
import { FxRack } from './components/FxRack';
import { Knob } from './components/Knob';
import { MicrotonalKeyboard } from './components/MicrotonalKeyboard';
import { OrbiterMatrix } from './components/OrbiterMatrix';
import { PresetDrawer } from './components/PresetDrawer';
import { TutorialOverlay } from './components/TutorialOverlay';
import { Visualizer3D } from './components/Visualizer3D';
import { KnomAudioEngine } from './synth/audioEngine';
import { KnomMidiController } from './synth/midi';
import {
  clonePatch,
  FACTORY_PRESETS,
  INITIAL_PRESET,
  mutatePatch,
  reorderFxChain,
  type RandomizeLocks,
} from './synth/presets';
import { SCALES } from './synth/scales';
import {
  ATMOSPHERE_TEXTURES,
  FILTER_MODELS,
  NOTE_NAMES,
  VOICE1_ENGINES,
  type ArpPattern,
  type ArpTarget,
  type ClusterState,
  type FilterModel,
  type FxSlot,
  type LfoBinding,
  type MidiDeviceInfo,
  type KnomPatch,
  type StemId,
  type VisualizerConfig,
} from './synth/types';
import { safeFilename, triggerDownload } from './synth/wavEncoder';

const STORAGE_USER_PRESETS = 'knom_user_presets_v1';
const STORAGE_FAVORITES = 'knom_favorites_v1';
const STORAGE_THEME = 'knom_theme_v1';

const KEY_TO_SEMITONE: Record<string, number> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16,
};

function KnomLogoMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
      <path
        d="M12 2L14.2 8.2L20.5 6L16.2 11.2L22 14L15.6 14.8L17 21L12 16.5L7 21L8.4 14.8L2 14L7.8 11.2L3.5 6L9.8 8.2L12 2Z"
        fill="var(--knom-accent)"
      />
      <circle cx="12" cy="12" r="2.2" fill="var(--knom-panel)" />
    </svg>
  );
}

export default function App() {
  const engineRef = useRef<KnomAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new KnomAudioEngine();
  }
  const midiRef = useRef<KnomMidiController | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [patch, setPatch] = useState<KnomPatch>(() => clonePatch(INITIAL_PRESET));
  const [userPresets, setUserPresets] = useState<KnomPatch[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_USER_PRESETS);
      return raw ? (JSON.parse(raw) as KnomPatch[]) : [];
    } catch {
      return [];
    }
  });
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FAVORITES);
      return raw ? (JSON.parse(raw) as string[]) : ['factory-001', 'factory-097'];
    } catch {
      return ['factory-001', 'factory-097'];
    }
  });

  const [audioRunning, setAudioRunning] = useState(false);
  const [presetDrawerOpen, setPresetDrawerOpen] = useState(false);
  const [show3D, setShow3D] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [modalState, setModalState] = useState<{ open: boolean; tab: ModalTab }>({ open: false, tab: 'ai' });
  const [diceMenuOpen, setDiceMenuOpen] = useState(false);
  const [diceLocks, setDiceLocks] = useState<RandomizeLocks>({});
  const [mobileSection, setMobileSection] = useState<'clusters' | 'orbiter' | 'voice'>('clusters');
  const [lfoMap, setLfoMap] = useState<Record<string, LfoBinding>>({});
  const [arpActiveStep, setArpActiveStep] = useState(0);
  const [meterL, setMeterL] = useState(0);
  const [meterR, setMeterR] = useState(0);
  const [activeVoices, setActiveVoices] = useState(0);

  // Recorder state
  const [recording, setRecording] = useState(false);
  const [recElapsed, setRecElapsed] = useState(0);
  const [availableStems, setAvailableStems] = useState<Array<'master' | StemId>>([]);

  // MIDI state
  const [midiDevices, setMidiDevices] = useState<MidiDeviceInfo[]>([]);
  const [midiConnected, setMidiConnected] = useState(false);
  const [midiError, setMidiError] = useState<string | null>(null);

  // 3D Visualizer state
  const [vizConfig, setVizConfig] = useState<VisualizerConfig>({
    shape: 'torus',
    palette: 'ember',
    reflections: true,
    spotlights: true,
    spectrumDensity: 56,
    reactivity: 1.0,
    cameraPreset: 'hero',
  });

  // Sync theme class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_THEME, theme);
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  // Persist user presets & favorites
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_USER_PRESETS, JSON.stringify(userPresets));
    } catch {
      // ignore
    }
  }, [userPresets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FAVORITES, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  // Push live patch updates into Web Audio engine
  const patchRef = useRef(patch);
  patchRef.current = patch;
  useEffect(() => {
    if (audioRunning) {
      engineRef.current?.applyPatch(patch);
    }
  }, [patch, audioRunning]);

  // Bind recorder telemetry callback
  useEffect(() => {
    engineRef.current?.setOnRecordUpdate((info) => {
      setRecording(info.recording);
      setRecElapsed(info.elapsedSec);
      if (!info.recording && info.hasTake) {
        setAvailableStems(engineRef.current?.getAvailableStems() ?? []);
      }
    });
  }, []);

  // Poll lightweight UI meters at ~10Hz (never 60Hz setState)
  useEffect(() => {
    const id = window.setInterval(() => {
      const tel = engineRef.current?.getTelemetry();
      if (!tel) return;
      setMeterL(tel.meterL);
      setMeterR(tel.meterR);
      setArpActiveStep(tel.arpStep);
      setActiveVoices(tel.activeVoices);
    }, 110);
    return () => window.clearInterval(id);
  }, []);

  // Subtle per-knob LFO engine driving mapped patch parameters
  const lfoRef = useRef(lfoMap);
  lfoRef.current = lfoMap;
  useEffect(() => {
    if (!audioRunning) return;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const entries = Object.entries(lfoRef.current).filter(([, b]) => b.enabled);
      if (entries.length === 0) return;
      const elapsed = (performance.now() - t0) / 1000;
      setPatch((prev) => {
        const next = clonePatch(prev);
        for (const [key, binding] of entries) {
          const mod = 0.5 + Math.sin(elapsed * binding.rate * Math.PI * 2) * binding.depth;
          const clamped = Math.max(0.05, Math.min(0.95, mod));
          if (key === 'c1.timbre') next.clusters[0].timbre = clamped;
          else if (key === 'c2.timbre') next.clusters[1].timbre = clamped;
          else if (key === 'c3.timbre') next.clusters[2].timbre = clamped;
          else if (key === 'c1.level') next.clusters[0].level = clamped;
          else if (key === 'c2.level') next.clusters[1].level = clamped;
          else if (key === 'c3.level') next.clusters[2].level = clamped;
          else if (key === 'filter.cutL') {
            next.filters.cutL = clamped;
            if (next.filters.linked) next.filters.cutR = clamped;
          } else if (key === 'voice1.shape') next.voice1.shape = clamped;
          else if (key === 'voice1.tone') next.voice1.tone = clamped;
        }
        return next;
      });
    }, 90);
    return () => window.clearInterval(id);
  }, [audioRunning]);

  const ensureAudio = useCallback(async () => {
    await engineRef.current?.ensureStarted(patchRef.current);
    setAudioRunning(true);
  }, []);

  const toggleAudio = async () => {
    if (audioRunning) {
      engineRef.current?.pauseAudio();
      setAudioRunning(false);
    } else {
      await ensureAudio();
    }
  };

  // Computer keyboard polyphonic playing
  useEffect(() => {
    const down = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const key = e.key.toLowerCase();
      if (key === ' ' && !e.repeat) {
        return;
      }
      if (key in KEY_TO_SEMITONE && !down.has(key)) {
        down.add(key);
        void ensureAudio().then(() => {
          engineRef.current?.noteOn(`kb-${key}`, KEY_TO_SEMITONE[key], 0.8, 0.55);
        });
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (down.has(key)) {
        down.delete(key);
        engineRef.current?.noteOff(`kb-${key}`);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [ensureAudio]);

  // Cleanup MIDI on unmount
  useEffect(() => {
    return () => midiRef.current?.disconnect();
  }, []);

  const handleConnectMidi = async () => {
    if (!midiRef.current) {
      midiRef.current = new KnomMidiController({
        onNoteOn: (midiNote, vel) => {
          const p = patchRef.current;
          const rootMidi = (p.keyboard.octave + 1) * 12 + p.keyboard.rootNote;
          void ensureAudio().then(() => {
            if (p.keyboard.midiSplit === 'SPLIT' && midiNote < rootMidi) {
              setPatch((prev) => ({
                ...prev,
                keyboard: { ...prev.keyboard, rootNote: ((midiNote % 12) + 12) % 12 },
              }));
            } else {
              engineRef.current?.noteOn(`midi-${midiNote}`, midiNote - rootMidi, vel, vel);
            }
          });
        },
        onNoteOff: (midiNote) => engineRef.current?.noteOff(`midi-${midiNote}`),
        onPitchBend: (val) =>
          setPatch((prev) => ({ ...prev, keyboard: { ...prev.keyboard, pitchStrip: val } })),
        onModWheel: (val) =>
          setPatch((prev) => ({ ...prev, filters: { ...prev.filters, cutL: val, cutR: prev.filters.linked ? val : prev.filters.cutR } })),
        onAftertouch: (val) =>
          setPatch((prev) => ({ ...prev, voice1: { ...prev.voice1, shape: val } })),
        onDevicesChange: (devs) => setMidiDevices(devs),
      });
    }
    const res = await midiRef.current.connect();
    setMidiConnected(res.ok);
    setMidiError(res.error ?? null);
    setMidiDevices(res.devices);
  };

  const allPresetList = useMemo(() => [...userPresets, ...FACTORY_PRESETS], [userPresets]);
  const currentIdx = allPresetList.findIndex((p) => p.id === patch.id);

  const cyclePreset = (delta: number) => {
    if (allPresetList.length === 0) return;
    const base = currentIdx >= 0 ? currentIdx : 0;
    const next = allPresetList[(base + delta + allPresetList.length) % allPresetList.length];
    setPatch(clonePatch(next));
  };

  const handleDice = () => {
    const mutated = mutatePatch(patch, Date.now(), diceLocks);
    setPatch(mutated);
  };

  const updateCluster = (idx: 0 | 1 | 2, update: Partial<ClusterState>) => {
    setPatch((prev) => {
      const clusters = [...prev.clusters] as [ClusterState, ClusterState, ClusterState];
      clusters[idx] = { ...clusters[idx], ...update };
      return { ...prev, clusters };
    });
  };

  const handleUpdateFx = (id: FxSlot['id'], update: Partial<FxSlot>) => {
    setPatch((prev) => ({
      ...prev,
      fxChain: prev.fxChain.map((s) => (s.id === id ? { ...s, ...update } : s)),
    }));
  };

  const handleReorderFx = (from: number, to: number) => {
    setPatch((prev) => ({
      ...prev,
      fxChain: reorderFxChain(prev.fxChain, from, to),
    }));
  };

  const handleDownloadStem = (id: 'master' | StemId) => {
    const buf = engineRef.current?.getRecordedWav(id);
    if (!buf) return;
    const blob = new Blob([buf], { type: 'audio/wav' });
    triggerDownload(blob, `${safeFilename(patch.name)}-${id}-24bit.wav`);
  };

  const getTelemetry = useCallback(() => engineRef.current!.getTelemetry(), []);
  const isFavorite = favorites.includes(patch.id);
  const toggleFav = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const meterSegments = 12;

  return (
    <div
      data-testid="knom-studio-root"
      className="min-h-screen w-full chassis-texture flex flex-col items-center justify-center p-1.5 sm:p-3 lg:p-3"
    >
      {/* Unified Tactile Hardware Console Chassis */}
      <div className="w-full max-w-[1440px] rounded-xl border border-[var(--knom-border-strong)] bg-[var(--knom-bg)] shadow-2xl overflow-hidden flex flex-col">
        {/* TOP CONSOLE HEADER BAR */}
        <header className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 lg:gap-1.5 px-2.5 sm:px-3.5 py-2 border-b border-[var(--knom-border)] bg-[var(--knom-panel)]">
          {/* Left: Logo + Preset Nav + Dice */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 max-w-full">
            <div className="flex items-center gap-1.5 pr-1.5 sm:pr-2 border-r border-[var(--knom-border)] shrink-0">
              <KnomLogoMark />
              <span className="font-display text-[15px] sm:text-[16px] font-semibold tracking-[0.06em] uppercase text-[var(--knom-text)] whitespace-nowrap">
                Knom
              </span>
            </div>

            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                aria-label="Previous preset"
                onClick={() => cyclePreset(-1)}
                className="w-6 h-7 sm:w-7 rounded border border-[var(--knom-border)] flex items-center justify-center text-[var(--knom-text-muted)] hover:text-[var(--knom-text)] shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setPresetDrawerOpen(true)}
                className="h-7 px-2 rounded border border-[var(--knom-border-strong)] bg-[var(--knom-well)] text-left flex items-center gap-1.5 max-w-[116px] sm:max-w-[175px] xl:max-w-[180px] min-w-0 hover:border-[var(--knom-accent)] transition-colors"
              >
                <span className="font-mono-num text-[10px] text-[var(--knom-accent)] shrink-0">
                  {patch.isAi ? 'AI' : patch.isUser ? 'USR' : String(patch.index).padStart(2, '0')}
                </span>
                <span className="text-[11.5px] font-medium text-[var(--knom-text)] truncate">
                  {patch.name}
                </span>
              </button>

              <button
                type="button"
                aria-label="Next preset"
                onClick={() => cyclePreset(1)}
                className="w-6 h-7 sm:w-7 rounded border border-[var(--knom-border)] flex items-center justify-center text-[var(--knom-text-muted)] hover:text-[var(--knom-text)] shrink-0"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                aria-label={isFavorite ? 'Remove favorite' : 'Favorite preset'}
                onClick={() => toggleFav(patch.id)}
                className={`w-6 h-7 sm:w-7 rounded border border-[var(--knom-border)] flex items-center justify-center transition-colors shrink-0 ${
                  isFavorite ? 'text-[var(--knom-accent)] border-[var(--knom-accent)]/50' : 'text-[var(--knom-text-dim)] hover:text-[var(--knom-text)]'
                }`}
              >
                <Heart className="w-3.5 h-3.5" fill={isFavorite ? 'currentColor' : 'none'} />
              </button>

              {/* Dice Randomizer with section lock menu */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  aria-label="Randomize parameters"
                  title="Dice Randomize (right-click for section locks)"
                  onClick={handleDice}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setDiceMenuOpen((v) => !v);
                  }}
                  className="h-7 px-1.5 sm:px-2 rounded border border-[var(--knom-border-strong)] bg-[var(--knom-panel-elevated)] text-[var(--knom-text)] hover:border-[var(--knom-accent)] hover:text-[var(--knom-accent)] transition-colors flex items-center gap-1"
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline text-[10px] font-semibold uppercase tracking-[0.04em]">
                    Dice
                  </span>
                </button>
                {diceMenuOpen && (
                  <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-1.5 z-40 w-44 p-2.5 rounded-lg border border-[var(--knom-border-strong)] bg-[var(--knom-panel-elevated)] shadow-xl text-xs space-y-1.5">
                    <div className="flex items-center justify-between pb-1 border-b border-[var(--knom-border)] font-medium">
                      <span>Lock Sections</span>
                      <button type="button" onClick={() => setDiceMenuOpen(false)}>×</button>
                    </div>
                    {(['scale', 'clusters', 'voice1', 'atmosphere', 'fx'] as Array<keyof RandomizeLocks>).map((k) => (
                      <label key={k} className="flex items-center justify-between capitalize cursor-pointer text-[var(--knom-text-muted)]">
                        <span>{k}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(diceLocks[k])}
                          onChange={(e) => setDiceLocks((prev) => ({ ...prev, [k]: e.target.checked }))}
                        />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Center: Harmonize / Auto / Perform + Scale + Root + BPM */}
          <div className="hidden lg:flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setPatch((p) => ({ ...p, harmonize: !p.harmonize }))}
              aria-pressed={patch.harmonize}
              className={`h-7 px-2 rounded text-[10px] font-semibold tracking-[0.05em] uppercase border transition-colors whitespace-nowrap ${
                patch.harmonize
                  ? 'border-[var(--knom-accent)] bg-[var(--knom-accent-soft)] text-[var(--knom-text)]'
                  : 'border-[var(--knom-border)] text-[var(--knom-text-muted)]'
              }`}
            >
              Harmonize
            </button>
            <button
              type="button"
              onClick={() =>
                setPatch((p) => ({ ...p, arp: { ...p.arp, enabled: !p.arp.enabled } }))
              }
              aria-pressed={patch.arp.enabled}
              className={`h-7 px-2 rounded text-[10px] font-semibold tracking-[0.05em] uppercase border transition-colors whitespace-nowrap ${
                patch.arp.enabled
                  ? 'border-[var(--knom-text-strong)] bg-[var(--knom-text)] text-[var(--knom-bg)]'
                  : 'border-[var(--knom-border)] text-[var(--knom-text-muted)]'
              }`}
            >
              Auto
            </button>
            <button
              type="button"
              onClick={() => {
                if (!audioRunning) void ensureAudio();
                setPatch((p) => ({ ...p, perform: !p.perform }));
              }}
              aria-pressed={patch.perform}
              className={`h-7 px-2 rounded text-[10px] font-semibold tracking-[0.05em] uppercase border transition-colors whitespace-nowrap ${
                patch.perform
                  ? 'border-[var(--knom-accent)] bg-[var(--knom-accent)] text-white'
                  : 'border-[var(--knom-border)] text-[var(--knom-text-muted)]'
              }`}
            >
              Perform
            </button>

            <select
              aria-label="Active microtonal scale"
              value={patch.scaleId}
              onChange={(e) => setPatch((p) => ({ ...p, scaleId: e.target.value }))}
              className="h-7 px-1.5 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] text-[10px] font-semibold uppercase tracking-[0.03em] text-[var(--knom-text)] max-w-[122px] xl:max-w-[140px]"
            >
              {SCALES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Root note"
              value={patch.keyboard.rootNote}
              onChange={(e) =>
                setPatch((p) => ({ ...p, keyboard: { ...p.keyboard, rootNote: Number(e.target.value) } }))
              }
              className="h-7 px-1 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] font-mono-num text-[10px] text-[var(--knom-text)]"
            >
              {NOTE_NAMES.map((n, i) => (
                <option key={n} value={i}>
                  {n}
                  {patch.keyboard.octave}
                </option>
              ))}
            </select>

            <div className="flex items-center h-7 px-1.5 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] gap-0.5">
              <input
                type="number"
                aria-label="Tempo BPM"
                min={40}
                max={180}
                value={patch.bpm}
                onChange={(e) =>
                  setPatch((p) => ({ ...p, bpm: Math.max(40, Math.min(180, Number(e.target.value) || 82)) }))
                }
                className="w-8 bg-transparent font-mono-num text-[10.5px] text-[var(--knom-text)] focus:outline-none text-right"
              />
              <span className="text-[9px] text-[var(--knom-text-dim)] uppercase">BPM</span>
            </div>
          </div>

          {/* Right: Audio Power, Meters, Master, Tools, Theme */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Stereo L/R meter + polyphony */}
            <div className="hidden xl:flex flex-col gap-0.5 px-1.5 py-1 rounded bg-[var(--knom-well)] border border-[var(--knom-border)]">
              <div className="flex items-center gap-1">
                <span className="text-[8px] font-mono-num text-[var(--knom-text-dim)]">L</span>
                <div className="flex gap-[2px]">
                  {Array.from({ length: meterSegments }).map((_, i) => (
                    <span
                      key={i}
                      className="w-1.5 h-1.5 rounded-[1px]"
                      style={{
                        backgroundColor:
                          meterL * meterSegments > i
                            ? i > 9
                              ? '#ef4444'
                              : 'var(--knom-accent)'
                            : 'var(--knom-led-off)',
                      }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[8px] font-mono-num text-[var(--knom-text-dim)]">R</span>
                <div className="flex gap-[2px]">
                  {Array.from({ length: meterSegments }).map((_, i) => (
                    <span
                      key={i}
                      className="w-1.5 h-1.5 rounded-[1px]"
                      style={{
                        backgroundColor:
                          meterR * meterSegments > i
                            ? i > 9
                              ? '#ef4444'
                              : 'var(--knom-accent)'
                            : 'var(--knom-led-off)',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="hidden 2xl:flex flex-col items-end pr-0.5 text-[9px] font-mono-num leading-tight text-[var(--knom-text-muted)]">
              <span>{activeVoices} VOX</span>
              <span>{patch.master > 0 ? `${Math.round(patch.master * 100)}%` : 'MUTE'}</span>
            </div>

            <button
              type="button"
              onClick={toggleAudio}
              data-testid="audio-power-button"
              className={`h-7 px-2.5 rounded-md text-[11px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                audioRunning
                  ? 'bg-[var(--knom-accent)] text-white'
                  : 'bg-[var(--knom-text)] text-[var(--knom-bg)] hover:opacity-90'
              }`}
            >
              {audioRunning ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
              <span>{audioRunning ? 'Audio On' : 'Start Audio'}</span>
            </button>

            <button
              type="button"
              aria-label="Open AI Sound Designer"
              title="AI Sound Designer"
              onClick={() => setModalState({ open: true, tab: 'ai' })}
              className="w-7 h-7 rounded border border-[var(--knom-border-strong)] flex items-center justify-center text-[var(--knom-text-muted)] hover:text-[var(--knom-accent)] hover:border-[var(--knom-accent)] transition-colors shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              aria-label="Open 3D Spatial Visualizer"
              title="3D Spatial FM Stage"
              onClick={() => setShow3D(true)}
              className="w-7 h-7 rounded border border-[var(--knom-border-strong)] flex items-center justify-center text-[var(--knom-text-muted)] hover:text-[var(--knom-accent)] hover:border-[var(--knom-accent)] transition-colors shrink-0"
            >
              <Box className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              aria-label="Open Stem Export and MIDI"
              title="Stem Export & MIDI"
              onClick={() => setModalState({ open: true, tab: 'export' })}
              className={`w-7 h-7 rounded border flex items-center justify-center transition-colors shrink-0 ${
                recording
                  ? 'border-red-500 text-red-400'
                  : 'border-[var(--knom-border-strong)] text-[var(--knom-text-muted)] hover:text-[var(--knom-text)]'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              aria-label="Open beginner tutorial"
              title="Interactive Tutorial"
              onClick={() => setShowTutorial(true)}
              className="w-7 h-7 rounded border border-[var(--knom-border-strong)] flex items-center justify-center text-[var(--knom-text-muted)] hover:text-[var(--knom-text)] transition-colors shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="w-7 h-7 rounded border border-[var(--knom-border-strong)] flex items-center justify-center text-[var(--knom-text-muted)] hover:text-[var(--knom-text)] transition-colors shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </header>

        {/* Mobile compact quick controls + section switcher */}
        <div className="flex lg:hidden flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3 py-2 border-b border-[var(--knom-border)] bg-[var(--knom-panel)]/70">
          <div className="grid grid-cols-3 sm:flex items-center gap-1.5 w-full sm:w-auto">
            {([
              ['clusters', 'Clusters'],
              ['orbiter', 'Orbiter & FX'],
              ['voice', 'Voice & Arp'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMobileSection(key)}
                className={`px-2 py-1.5 rounded text-[11px] font-medium whitespace-nowrap text-center transition-colors ${
                  mobileSection === key
                    ? 'bg-[var(--knom-accent)] text-white'
                    : 'bg-[var(--knom-well)] text-[var(--knom-text-muted)] border border-[var(--knom-border)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 sm:w-auto">
            <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--knom-text-dim)] sm:hidden shrink-0">
              Scale
            </span>
            <select
              aria-label="Scale selector"
              value={patch.scaleId}
              onChange={(e) => setPatch((p) => ({ ...p, scaleId: e.target.value }))}
              className="flex-1 sm:flex-initial h-7 px-2 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] text-[10.5px] font-medium text-[var(--knom-text)] sm:max-w-[160px]"
            >
              {SCALES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* ROW 1: Cluster I · Cluster II · Orbiter 16x16 · Filters · Atmosphere */}
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-[var(--knom-border)] border-b border-[var(--knom-border)]">
          {/* Cluster I */}
          <div className={`p-2.5 xl:p-3 ${mobileSection !== 'clusters' ? 'hidden md:block' : ''}`}>
            <ClusterModule
              title="Cluster I"
              cluster={patch.clusters[0]}
              prefix="c1"
              lfoMap={lfoMap}
              onChange={(u) => updateCluster(0, u)}
              onLfoChange={(k, b) => setLfoMap((prev) => ({ ...prev, [k]: b }))}
            />
          </div>

          {/* Cluster II */}
          <div className={`p-2.5 xl:p-3 ${mobileSection !== 'clusters' ? 'hidden md:block' : ''}`}>
            <ClusterModule
              title="Cluster II"
              cluster={patch.clusters[1]}
              prefix="c2"
              lfoMap={lfoMap}
              onChange={(u) => updateCluster(1, u)}
              onLfoChange={(k, b) => setLfoMap((prev) => ({ ...prev, [k]: b }))}
            />
          </div>

          {/* 16x16 LED Spatial Orbiter */}
          <div className={`p-2.5 xl:p-3 ${mobileSection !== 'orbiter' ? 'hidden md:block' : ''}`}>
            <OrbiterMatrix
              orbiter={patch.orbiter}
              getTelemetry={getTelemetry}
              onChange={(u) => setPatch((p) => ({ ...p, orbiter: { ...p.orbiter, ...u } }))}
              onExpand3D={() => setShow3D(true)}
            />
          </div>

          {/* Dual Stereo Filters */}
          <div className={`p-2.5 xl:p-3 flex flex-col justify-between gap-2 ${mobileSection !== 'orbiter' ? 'hidden md:block' : ''}`}>
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-[var(--knom-text)]">
                Filters
              </span>
              <button
                type="button"
                onClick={() =>
                  setPatch((p) => ({ ...p, filters: { ...p.filters, linked: !p.filters.linked } }))
                }
                className={`px-2 py-0.5 rounded text-[9.5px] font-semibold uppercase border transition-colors ${
                  !patch.filters.linked
                    ? 'border-[var(--knom-accent)] text-[var(--knom-accent)]'
                    : 'border-[var(--knom-border-strong)] text-[var(--knom-text-muted)]'
                }`}
              >
                {patch.filters.linked ? 'Linked' : 'Split'}
              </button>
            </div>

            <div className="space-y-3 flex-1 flex flex-col justify-center">
              <div className="space-y-1.5">
                <div className="text-[9px] font-semibold uppercase tracking-[0.06em] text-[var(--knom-text-dim)]">
                  Filter L
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Left filter model"
                    value={patch.filters.modelL}
                    onChange={(e) =>
                      setPatch((p) => ({ ...p, filters: { ...p.filters, modelL: e.target.value as FilterModel } }))
                    }
                    className="flex-1 h-7 px-2 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] text-[10.5px] font-medium text-[var(--knom-text)] min-w-0"
                  >
                    {FILTER_MODELS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-around pt-1">
                  <Knob
                    label="Cut L"
                    accent
                    value={patch.filters.cutL}
                    defaultValue={0.62}
                    lfo={lfoMap['filter.cutL']}
                    onLfoChange={(b) => setLfoMap((prev) => ({ ...prev, 'filter.cutL': b }))}
                    onChange={(cutL) =>
                      setPatch((p) => ({
                        ...p,
                        filters: { ...p.filters, cutL, cutR: p.filters.linked ? cutL : p.filters.cutR },
                      }))
                    }
                  />
                  <Knob
                    label="Res L"
                    value={patch.filters.resL}
                    defaultValue={0.22}
                    onChange={(resL) =>
                      setPatch((p) => ({
                        ...p,
                        filters: { ...p.filters, resL, resR: p.filters.linked ? resL : p.filters.resR },
                      }))
                    }
                  />
                </div>
              </div>

              <div className="h-px bg-[var(--knom-border)]" />

              <div className="space-y-1.5">
                <div className="text-[9px] font-semibold uppercase tracking-[0.06em] text-[var(--knom-text-dim)]">
                  Filter R
                </div>
                <select
                  aria-label="Right filter model"
                  value={patch.filters.modelR}
                  onChange={(e) =>
                    setPatch((p) => ({ ...p, filters: { ...p.filters, modelR: e.target.value as FilterModel } }))
                  }
                  className="w-full h-7 px-2 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] text-[10.5px] font-medium text-[var(--knom-text)]"
                >
                  {FILTER_MODELS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <div className="flex items-center justify-around pt-1">
                  <Knob
                    label="Cut R"
                    value={patch.filters.cutR}
                    defaultValue={0.62}
                    onChange={(cutR) =>
                      setPatch((p) => ({
                        ...p,
                        filters: { ...p.filters, cutR, cutL: p.filters.linked ? cutR : p.filters.cutL },
                      }))
                    }
                  />
                  <Knob
                    label="Res R"
                    value={patch.filters.resR}
                    defaultValue={0.22}
                    onChange={(resR) =>
                      setPatch((p) => ({
                        ...p,
                        filters: { ...p.filters, resR, resL: p.filters.linked ? resR : p.filters.resL },
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 pt-1 place-items-center border-t border-[var(--knom-border)]">
              <button
                type="button"
                onClick={() =>
                  setPatch((p) => ({ ...p, filters: { ...p.filters, linked: !p.filters.linked } }))
                }
                aria-pressed={patch.filters.linked}
                className={`flex flex-col items-center gap-1 text-[9.5px] font-medium uppercase ${
                  patch.filters.linked ? 'text-[var(--knom-accent)]' : 'text-[var(--knom-text-dim)]'
                }`}
              >
                <Link2 className="w-4 h-4" />
                <span>Link</span>
              </button>
              <Knob
                label="Spread"
                size="sm"
                value={patch.filters.spread}
                defaultValue={0.35}
                onChange={(spread) => setPatch((p) => ({ ...p, filters: { ...p.filters, spread } }))}
              />
              <Knob
                label="Warmth"
                size="sm"
                value={patch.filters.warmth}
                defaultValue={0.45}
                onChange={(warmth) => setPatch((p) => ({ ...p, filters: { ...p.filters, warmth } }))}
              />
            </div>
          </div>

          {/* Living Atmosphere Bed */}
          <div className={`p-2.5 xl:p-3 flex flex-col justify-between gap-1.5 ${mobileSection !== 'orbiter' ? 'hidden md:block' : ''} ${patch.atmosphere.enabled ? '' : 'opacity-60'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  aria-label="Toggle Atmosphere"
                  aria-pressed={patch.atmosphere.enabled}
                  onClick={() =>
                    setPatch((p) => ({ ...p, atmosphere: { ...p.atmosphere, enabled: !p.atmosphere.enabled } }))
                  }
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    patch.atmosphere.enabled
                      ? 'border-[var(--knom-accent)] text-[var(--knom-accent)] bg-[var(--knom-accent-soft)]'
                      : 'border-[var(--knom-border-strong)] text-[var(--knom-text-dim)]'
                  }`}
                >
                  <Power className="w-2.5 h-2.5" />
                </button>
                <span className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-[var(--knom-text)] truncate">
                  Atmosphere
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPatch((p) => ({ ...p, atmosphere: { ...p.atmosphere, sync: !p.atmosphere.sync } }))
                }
                className={`px-2 py-0.5 rounded text-[9.5px] font-semibold uppercase border transition-colors ${
                  patch.atmosphere.sync
                    ? 'border-[var(--knom-text-strong)] bg-[var(--knom-text)] text-[var(--knom-bg)]'
                    : 'border-[var(--knom-border)] text-[var(--knom-text-muted)]'
                }`}
              >
                Sync
              </button>
            </div>

            <select
              aria-label="Atmosphere texture"
              value={patch.atmosphere.texture}
              onChange={(e) =>
                setPatch((p) => ({
                  ...p,
                  atmosphere: { ...p.atmosphere, texture: e.target.value as typeof p.atmosphere.texture },
                }))
              }
              className="w-full h-7 px-2 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--knom-text)]"
            >
              {ATMOSPHERE_TEXTURES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-3 gap-x-1 gap-y-2.5 py-1.5 place-items-center flex-1">
              <Knob
                label="Tone"
                value={patch.atmosphere.tone}
                defaultValue={0.55}
                onChange={(tone) => setPatch((p) => ({ ...p, atmosphere: { ...p.atmosphere, tone } }))}
              />
              <Knob
                label="Color"
                value={patch.atmosphere.color}
                defaultValue={0.5}
                onChange={(color) => setPatch((p) => ({ ...p, atmosphere: { ...p.atmosphere, color } }))}
              />
              <Knob
                label="Motion"
                value={patch.atmosphere.motion}
                defaultValue={0.48}
                onChange={(motion) => setPatch((p) => ({ ...p, atmosphere: { ...p.atmosphere, motion } }))}
              />
              <Knob
                label="Width"
                value={patch.atmosphere.width}
                defaultValue={0.8}
                onChange={(width) => setPatch((p) => ({ ...p, atmosphere: { ...p.atmosphere, width } }))}
              />
              <Knob
                label="Level"
                accent
                value={patch.atmosphere.level}
                defaultValue={0.42}
                onChange={(level) => setPatch((p) => ({ ...p, atmosphere: { ...p.atmosphere, level } }))}
              />
              <Knob
                label="FX Send"
                value={patch.atmosphere.fxSend}
                defaultValue={0.55}
                onChange={(fxSend) => setPatch((p) => ({ ...p, atmosphere: { ...p.atmosphere, fxSend } }))}
              />
            </div>

            <div className="pt-2 border-t border-[var(--knom-border)] flex items-center justify-around">
              <Knob
                label="Drift"
                size="sm"
                value={patch.drift}
                defaultValue={0.35}
                onChange={(drift) => setPatch((p) => ({ ...p, drift }))}
              />
              <Knob
                label="Master"
                size="sm"
                accent
                value={patch.master}
                defaultValue={0.72}
                onChange={(master) => setPatch((p) => ({ ...p, master }))}
              />
            </div>
          </div>
        </section>

        {/* ROW 2: Cluster III · Voice 1 · Arpeggiator · Studio FX (4 Columns) */}
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--knom-border)] border-b border-[var(--knom-border)]">
          {/* Cluster III */}
          <div className={`p-2.5 xl:p-3 ${mobileSection !== 'clusters' ? 'hidden md:block' : ''}`}>
            <ClusterModule
              title="Cluster III"
              cluster={patch.clusters[2]}
              prefix="c3"
              lfoMap={lfoMap}
              onChange={(u) => updateCluster(2, u)}
              onLfoChange={(k, b) => setLfoMap((prev) => ({ ...prev, [k]: b }))}
            />
          </div>

          {/* Expressive Voice 1 (FM Synthesis) */}
          <div className={`p-2.5 xl:p-3 flex flex-col justify-between gap-1.5 ${mobileSection !== 'voice' ? 'hidden md:block' : ''} ${patch.voice1.enabled ? '' : 'opacity-60'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  aria-label="Toggle Voice 1"
                  aria-pressed={patch.voice1.enabled}
                  onClick={() =>
                    setPatch((p) => ({ ...p, voice1: { ...p.voice1, enabled: !p.voice1.enabled } }))
                  }
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    patch.voice1.enabled
                      ? 'border-[var(--knom-accent)] text-[var(--knom-accent)] bg-[var(--knom-accent-soft)]'
                      : 'border-[var(--knom-border-strong)] text-[var(--knom-text-dim)]'
                  }`}
                >
                  <Power className="w-2.5 h-2.5" />
                </button>
                <span className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-[var(--knom-text)]">
                  Voice 1
                </span>
              </div>
              <span className="text-[9.5px] font-mono-num text-[var(--knom-text-dim)]">FM 16P</span>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                aria-label="Voice 1 engine"
                value={patch.voice1.engine}
                onChange={(e) =>
                  setPatch((p) => ({
                    ...p,
                    voice1: { ...p.voice1, engine: e.target.value as typeof p.voice1.engine },
                  }))
                }
                className="flex-1 h-7 px-2 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--knom-text)]"
              >
                {VOICE1_ENGINES.map((eng) => (
                  <option key={eng} value={eng}>
                    {eng}
                  </option>
                ))}
              </select>
              <select
                aria-label="Voice 1 octave footage"
                value={patch.voice1.octave}
                onChange={(e) =>
                  setPatch((p) => ({ ...p, voice1: { ...p.voice1, octave: Number(e.target.value) as 16 | 8 | 4 } }))
                }
                className="w-14 h-7 px-1.5 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] font-mono-num text-[10.5px] text-[var(--knom-text)]"
              >
                <option value={16}>16&apos;</option>
                <option value={8}>8&apos;</option>
                <option value={4}>4&apos;</option>
              </select>
            </div>

            <div className="grid grid-cols-3 gap-x-1 gap-y-3 py-2 place-items-center flex-1">
              <Knob
                label="Shape"
                accent
                value={patch.voice1.shape}
                defaultValue={0.5}
                lfo={lfoMap['voice1.shape']}
                onLfoChange={(b) => setLfoMap((prev) => ({ ...prev, 'voice1.shape': b }))}
                onChange={(shape) => setPatch((p) => ({ ...p, voice1: { ...p.voice1, shape } }))}
              />
              <Knob
                label="Tone"
                value={patch.voice1.tone}
                defaultValue={0.62}
                lfo={lfoMap['voice1.tone']}
                onLfoChange={(b) => setLfoMap((prev) => ({ ...prev, 'voice1.tone': b }))}
                onChange={(tone) => setPatch((p) => ({ ...p, voice1: { ...p.voice1, tone } }))}
              />
              <Knob
                label="Sub"
                value={patch.voice1.sub}
                defaultValue={0.3}
                onChange={(sub) => setPatch((p) => ({ ...p, voice1: { ...p.voice1, sub } }))}
              />
              <Knob
                label="Attack"
                value={patch.voice1.attack}
                defaultValue={0.14}
                onChange={(attack) => setPatch((p) => ({ ...p, voice1: { ...p.voice1, attack } }))}
              />
              <Knob
                label="Release"
                value={patch.voice1.release}
                defaultValue={0.55}
                onChange={(release) => setPatch((p) => ({ ...p, voice1: { ...p.voice1, release } }))}
              />
              <Knob
                label="Glide"
                value={patch.voice1.glide}
                defaultValue={0.15}
                onChange={(glide) => setPatch((p) => ({ ...p, voice1: { ...p.voice1, glide } }))}
              />
              <Knob
                label="Unison"
                value={patch.voice1.unison}
                defaultValue={0.35}
                onChange={(unison) => setPatch((p) => ({ ...p, voice1: { ...p.voice1, unison } }))}
              />
              <Knob
                label="Level"
                accent
                value={patch.voice1.level}
                defaultValue={0.72}
                onChange={(level) => setPatch((p) => ({ ...p, voice1: { ...p.voice1, level } }))}
              />
              <Knob
                label="FX Send"
                value={patch.voice1.fxSend}
                defaultValue={0.6}
                onChange={(fxSend) => setPatch((p) => ({ ...p, voice1: { ...p.voice1, fxSend } }))}
              />
            </div>
          </div>

          {/* 8-Stage Scale-Locked Arpeggiator */}
          <div className={`p-2.5 xl:p-3 flex flex-col justify-between gap-1.5 ${mobileSection !== 'voice' ? 'hidden md:block' : ''} ${patch.arp.enabled ? '' : 'opacity-70'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Toggle Arpeggiator"
                  aria-pressed={patch.arp.enabled}
                  onClick={() =>
                    setPatch((p) => ({ ...p, arp: { ...p.arp, enabled: !p.arp.enabled } }))
                  }
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    patch.arp.enabled
                      ? 'border-[var(--knom-accent)] text-[var(--knom-accent)] bg-[var(--knom-accent-soft)]'
                      : 'border-[var(--knom-border-strong)] text-[var(--knom-text-dim)]'
                  }`}
                >
                  <Power className="w-2.5 h-2.5" />
                </button>
                <span className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-[var(--knom-text)]">
                  Arpeggiator
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPatch((p) => ({ ...p, arp: { ...p.arp, sync: !p.arp.sync } }))}
                className={`px-2 py-0.5 rounded text-[9.5px] font-semibold uppercase border ${
                  patch.arp.sync
                    ? 'border-[var(--knom-accent)] text-[var(--knom-accent)]'
                    : 'border-[var(--knom-border)] text-[var(--knom-text-muted)]'
                }`}
              >
                Sync
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <select
                aria-label="Arpeggiator pattern"
                value={patch.arp.pattern}
                onChange={(e) =>
                  setPatch((p) => ({ ...p, arp: { ...p.arp, pattern: e.target.value as ArpPattern } }))
                }
                className="h-6 px-1 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] text-[10px] font-medium uppercase text-[var(--knom-text)]"
              >
                {(['FWD', 'REV', 'P-P', 'RND', 'CHORD'] as ArpPattern[]).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                aria-label="Arpeggiator stages"
                value={patch.arp.stages}
                onChange={(e) =>
                  setPatch((p) => ({ ...p, arp: { ...p.arp, stages: Number(e.target.value) } }))
                }
                className="h-6 px-1 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] text-[10px] font-medium text-[var(--knom-text)]"
              >
                {[4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} ST
                  </option>
                ))}
              </select>
              <select
                aria-label="Arpeggiator octave range"
                value={patch.arp.octaveRange}
                onChange={(e) =>
                  setPatch((p) => ({ ...p, arp: { ...p.arp, octaveRange: Number(e.target.value) } }))
                }
                className="h-6 px-1 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] text-[10px] font-medium text-[var(--knom-text)]"
              >
                <option value={-1}>-1 OCT</option>
                <option value={0}>0 OCT</option>
                <option value={1}>+1 OCT</option>
                <option value={2}>+2 OCT</option>
              </select>
            </div>

            <select
              aria-label="Arpeggiator target"
              value={patch.arp.target}
              onChange={(e) =>
                setPatch((p) => ({ ...p, arp: { ...p.arp, target: e.target.value as ArpTarget } }))
              }
              className="w-full h-6 px-2 rounded bg-[var(--knom-well)] border border-[var(--knom-border)] text-[10px] font-medium uppercase text-[var(--knom-text-muted)]"
            >
              <option value="VOICE 1 ARP">Voice 1 Arp</option>
              <option value="CLUSTER HARM">Cluster Harm</option>
              <option value="BOTH">Both</option>
            </select>

            <div className="grid grid-cols-8 gap-0.5 px-1 py-1.5 rounded border border-[var(--knom-border)] bg-[var(--knom-well)]/60">
              {patch.arp.steps.map((val, si) => (
                <Fader
                  key={si}
                  index={si + 1}
                  value={val}
                  active={patch.arp.enabled && arpActiveStep === si}
                  muted={si >= patch.arp.stages}
                  height={62}
                  label={`Arp step ${si + 1}`}
                  onChange={(nextVal) => {
                    const steps = [...patch.arp.steps];
                    steps[si] = nextVal;
                    setPatch((p) => ({ ...p, arp: { ...p.arp, steps } }));
                  }}
                />
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1 place-items-center">
              <Knob
                label="Rate"
                size="sm"
                value={patch.arp.rate}
                defaultValue={0.45}
                onChange={(rate) => setPatch((p) => ({ ...p, arp: { ...p.arp, rate } }))}
              />
              <Knob
                label="Slew"
                size="sm"
                value={patch.arp.slew}
                defaultValue={0.25}
                onChange={(slew) => setPatch((p) => ({ ...p, arp: { ...p.arp, slew } }))}
              />
              <Knob
                label="Level"
                size="sm"
                accent
                value={patch.arp.level}
                defaultValue={0.62}
                onChange={(level) => setPatch((p) => ({ ...p, arp: { ...p.arp, level } }))}
              />
            </div>
          </div>

          {/* 4-Slot Drag-and-Drop Reorderable Studio FX Rack */}
          <div className={`p-2.5 xl:p-3 ${mobileSection !== 'orbiter' ? 'hidden md:block' : ''}`}>
            <FxRack
              chain={patch.fxChain}
              onReorder={handleReorderFx}
              onUpdateSlot={handleUpdateFx}
            />
          </div>
        </section>

        {/* ROW 3: Full-Width Fretless Microtonal Touchplate Keyboard */}
        <section className="p-2.5 xl:p-3 bg-[var(--knom-panel)]/55">
          <MicrotonalKeyboard
            keyboard={patch.keyboard}
            scaleId={patch.scaleId}
            customEdo={patch.customEdo}
            onChangeKeyboard={(u) =>
              setPatch((p) => ({ ...p, keyboard: { ...p.keyboard, ...u } }))
            }
            onChangeScale={(scaleId, customEdo) =>
              setPatch((p) => ({
                ...p,
                scaleId,
                customEdo: customEdo ?? p.customEdo,
              }))
            }
            onNoteOn={(id, semi, vel, expr) => {
              void ensureAudio().then(() => {
                engineRef.current?.noteOn(id, semi, vel, expr);
              });
            }}
            onNoteSlide={(id, semi, expr) => engineRef.current?.slideNote(id, semi, expr)}
            onNoteOff={(id) => engineRef.current?.noteOff(id)}
            onReleaseAll={() => engineRef.current?.releaseAllVoices(true)}
          />
        </section>
      </div>

      {/* Modals, Drawers & Full-Stage 3D Visualizer */}
      <PresetDrawer
        open={presetDrawerOpen}
        presets={FACTORY_PRESETS}
        userPresets={userPresets}
        favorites={favorites}
        activeId={patch.id}
        currentPatch={patch}
        onSelect={(p) => {
          setPatch(clonePatch(p));
          setPresetDrawerOpen(false);
        }}
        onToggleFavorite={toggleFav}
        onSaveUserPreset={(name) => {
          const saved: KnomPatch = {
            ...clonePatch(patch),
            id: `user-${Date.now()}`,
            name,
            isUser: true,
          };
          setUserPresets((prev) => [saved, ...prev]);
          setPatch(saved);
        }}
        onImportPreset={(p) => {
          setUserPresets((prev) => [p, ...prev]);
          setPatch(p);
        }}
        onClose={() => setPresetDrawerOpen(false)}
      />

      <AiAndExportModal
        open={modalState.open}
        tab={modalState.tab}
        onChangeTab={(tab) => setModalState((s) => ({ ...s, tab }))}
        currentPatch={patch}
        audioRunning={audioRunning}
        recording={recording}
        elapsedSec={recElapsed}
        availableStems={availableStems}
        midiDevices={midiDevices}
        midiError={midiError}
        midiConnected={midiConnected}
        onConnectMidi={handleConnectMidi}
        onSelectMidiInput={(id) => midiRef.current?.setSelectedInput(id)}
        onStartRecording={() => engineRef.current?.startRecording()}
        onStopRecording={() => setAvailableStems(engineRef.current?.stopRecording() ?? [])}
        onDownloadStem={handleDownloadStem}
        onApplyAiPatch={(aiPatch) => {
          setUserPresets((prev) => [aiPatch, ...prev]);
          setPatch(aiPatch);
          void ensureAudio();
        }}
        onClose={() => setModalState((s) => ({ ...s, open: false }))}
      />

      {show3D && (
        <Visualizer3D
          config={vizConfig}
          getTelemetry={getTelemetry}
          onChangeConfig={(u) => setVizConfig((prev) => ({ ...prev, ...u }))}
          onClose={() => setShow3D(false)}
        />
      )}

      <TutorialOverlay
        open={showTutorial}
        onClose={() => setShowTutorial(false)}
        onOpen3D={() => setShow3D(true)}
        onTriggerChord={() => {
          void ensureAudio().then(() => engineRef.current?.triggerQuickChord());
        }}
      />
    </div>
  );
}
