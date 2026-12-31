export type ClusterEngine =
  | 'Analog Drone'
  | 'Singing Bowl'
  | 'Pipe Organ'
  | 'Tape Strings'
  | 'Vocal Choir'
  | 'Reed Harmonium'
  | 'Hollow Flute'
  | 'Bowed Glass'
  | 'Tape Haze'
  | 'Sub Pulse';

export type ClusterMode = 'HOLD' | 'SWELL' | 'BREATHE' | 'PULSE';
export type VoicingMode = 'ROOT' | 'FIFTHS' | 'SUS2' | 'MAJ7' | 'MIN9' | 'CLUSTER' | 'OCTAVE' | 'OPEN';

export interface ClusterState {
  enabled: boolean;
  engine: ClusterEngine;
  mode: ClusterMode;
  voicing: VoicingMode;
  faders: number[]; // 6 harmonic voice levels (0..1)
  mutes: boolean[]; // 6 voice mutes
  tune: number; // -24..24 semitones
  timbre: number; // 0..1
  level: number; // 0..1
  pan: number; // -1..1
  spread: number; // 0..1
  fxSend: number; // 0..1
}

export type Voice1Engine =
  | 'Felt Piano'
  | 'Glass Bell'
  | 'Bowed Cello'
  | 'Breath Flute'
  | 'Plucked Harp'
  | 'Nylon Koto'
  | 'Tape Kalimba'
  | 'Pump Organ'
  | 'Wood Marimba'
  | 'Music Box'
  | 'Crystal Pad'
  | 'FM Brass'
  | 'Steel Tongue'
  | 'Soft Rhodes'
  | 'Analog Lead'
  | 'Sitar Drone';

export type AutoPressCurve = 'OFF' | 'RISE' | 'BREATHE' | 'ARCH';
export type PressTarget = 'TIMBRE' | 'FM' | 'VOLUME';

export interface Voice1State {
  enabled: boolean;
  engine: Voice1Engine;
  octave: 16 | 8 | 4;
  shape: number; // FM modulation depth / harmonic index (0..1)
  tone: number; // filter brightness (0..1)
  sub: number; // sub oscillator level (0..1)
  attack: number; // 0..1 -> 0.004..2.0s
  release: number; // 0..1 -> 0.08..5.0s
  glide: number; // 0..1 -> 0..0.45s
  unison: number; // 0..1 detune/spread
  level: number; // 0..1
  fxSend: number; // 0..1
}

export type AtmosphereTexture =
  | 'Velvet Static'
  | 'Shimmer Mist'
  | 'Night Rain'
  | 'Vinyl Crackle'
  | 'Harmonic Sparkles'
  | 'Wind Chimes'
  | 'Warm Tape'
  | 'Cathedral Air'
  | 'Sub Rumble'
  | 'Ice Glass'
  | 'Ocean Surf'
  | 'Temple Bells'
  | 'Desert Dust'
  | 'Aurora Hum'
  | 'Forest Dusk'
  | 'Cosmic Drift';

export interface AtmosphereState {
  enabled: boolean;
  texture: AtmosphereTexture;
  sync: boolean;
  tone: number; // 0..1
  color: number; // 0..1
  motion: number; // 0..1
  width: number; // 0..1
  level: number; // 0..1
  fxSend: number; // 0..1
}

export type FilterModel =
  | 'Velvet Ladder'
  | 'Wood Body'
  | 'Formant'
  | 'Bandpass'
  | 'Lowpass'
  | 'Highpass';

export interface FilterState {
  modelL: FilterModel;
  modelR: FilterModel;
  cutL: number; // 0..1
  resL: number; // 0..1
  cutR: number; // 0..1
  resR: number; // 0..1
  linked: boolean;
  spread: number; // 0..1
  warmth: number; // 0..1
}

export type OrbiterMode = 'Spiral' | '3D Orbit' | 'Pendulum' | 'Breathe' | 'Drift' | 'Scatter';
export type StemId = 'cluster1' | 'cluster2' | 'cluster3' | 'voice1' | 'atmosphere';

export interface OrbiterState {
  enabled: boolean;
  mode: OrbiterMode;
  depth: number; // 0..1
  rate: number; // 0..1 -> 0.02..0.8 Hz
  air3d: number; // 0..1
  manualPositions: Record<StemId, { x: number; y: number }>;
}

export type ArpPattern = 'FWD' | 'REV' | 'P-P' | 'RND' | 'CHORD';
export type ArpTarget = 'VOICE 1 ARP' | 'CLUSTER HARM' | 'BOTH';

export interface ArpState {
  enabled: boolean;
  sync: boolean;
  target: ArpTarget;
  pattern: ArpPattern;
  stages: number; // 2..8
  octaveRange: number; // -1 | 0 | 1 | 2
  steps: number[]; // 8 step values (0..1 -> scale degree & velocity)
  rate: number; // 0..1
  slew: number; // 0..1
  level: number; // 0..1
}

export type FxType = 'chorus' | 'delay' | 'cloud' | 'reverb';

export interface FxSlot {
  id: FxType;
  label: string;
  sublabel: string;
  enabled: boolean;
  mix: number; // 0..1
  param1: number; // e.g. Rate / Time / Size / Decay
  param2: number; // e.g. Depth / Feedback / Shimmer / Damping
  param3?: number; // extra e.g. Freeze / Width
  sync?: boolean;
}

export type PresetCategory =
  | 'Cathedral & Drone'
  | 'Maqam & Microtonal'
  | 'Felt & Intimate'
  | 'Glacier & Shimmer'
  | 'Generative & Arp'
  | 'Tape & Atmospheric';

export interface KeyboardConfig {
  hold: boolean;
  octave: number; // 1..5
  rootNote: number; // 0..11 (C..B)
  microtone: boolean;
  lockKey: boolean;
  autoPress: AutoPressCurve;
  pressTarget: PressTarget;
  midiSplit: 'VOICE ONLY' | 'SPLIT' | 'ALL';
  pitchStrip: number; // -1..1
  filterStrip: number; // 0..1
}

export interface MonkPatch {
  id: string;
  index: number;
  name: string;
  category: PresetCategory;
  description: string;
  scaleId: string;
  customEdo: number;
  bpm: number;
  harmonize: boolean;
  perform: boolean;
  drift: number; // 0..1
  master: number; // 0..1
  clusters: [ClusterState, ClusterState, ClusterState];
  voice1: Voice1State;
  atmosphere: AtmosphereState;
  filters: FilterState;
  orbiter: OrbiterState;
  arp: ArpState;
  fxChain: FxSlot[];
  keyboard: KeyboardConfig;
  isUser?: boolean;
  isAi?: boolean;
}

export type VisualShape = 'torus' | 'icosahedron' | 'lattice' | 'helix' | 'monolith';
export type LightPalette = 'ember' | 'obsidian' | 'solstice' | 'aurora';

export interface VisualizerConfig {
  shape: VisualShape;
  palette: LightPalette;
  reflections: boolean;
  spotlights: boolean;
  spectrumDensity: number; // 24..64
  reactivity: number; // 0.3..2.0
  cameraPreset: 'hero' | 'top' | 'orbit' | 'macro';
}

export interface StemCoords {
  cluster1: { x: number; y: number; z: number };
  cluster2: { x: number; y: number; z: number };
  cluster3: { x: number; y: number; z: number };
  voice1: { x: number; y: number; z: number };
  atmosphere: { x: number; y: number; z: number };
}

export interface AudioTelemetry {
  activeVoices: number;
  meterL: number;
  meterR: number;
  fmIndex: number; // live modulation index energy 0..1
  bassEnergy: number;
  midEnergy: number;
  highEnergy: number;
  spectrum: Float32Array;
  waveform: Float32Array;
  stemLevels: Record<StemId, number>;
  stemCoords: StemCoords;
  arpStep: number;
  lastFreq: number;
  lastCents: number;
  lastNoteLabel: string;
  chordIndex: number;
}

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
}

export interface LfoBinding {
  rate: number; // Hz
  depth: number; // 0..0.5
  enabled: boolean;
}

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export const CLUSTER_ENGINES: ClusterEngine[] = [
  'Analog Drone',
  'Singing Bowl',
  'Pipe Organ',
  'Tape Strings',
  'Vocal Choir',
  'Reed Harmonium',
  'Hollow Flute',
  'Bowed Glass',
  'Tape Haze',
  'Sub Pulse',
];

export const VOICE1_ENGINES: Voice1Engine[] = [
  'Felt Piano',
  'Glass Bell',
  'Bowed Cello',
  'Breath Flute',
  'Plucked Harp',
  'Nylon Koto',
  'Tape Kalimba',
  'Pump Organ',
  'Wood Marimba',
  'Music Box',
  'Crystal Pad',
  'FM Brass',
  'Steel Tongue',
  'Soft Rhodes',
  'Analog Lead',
  'Sitar Drone',
];

export const ATMOSPHERE_TEXTURES: AtmosphereTexture[] = [
  'Velvet Static',
  'Shimmer Mist',
  'Night Rain',
  'Vinyl Crackle',
  'Harmonic Sparkles',
  'Wind Chimes',
  'Warm Tape',
  'Cathedral Air',
  'Sub Rumble',
  'Ice Glass',
  'Ocean Surf',
  'Temple Bells',
  'Desert Dust',
  'Aurora Hum',
  'Forest Dusk',
  'Cosmic Drift',
];

export const FILTER_MODELS: FilterModel[] = [
  'Velvet Ladder',
  'Wood Body',
  'Formant',
  'Bandpass',
  'Lowpass',
  'Highpass',
];

export const ORBITER_MODES: OrbiterMode[] = [
  'Spiral',
  '3D Orbit',
  'Pendulum',
  'Breathe',
  'Drift',
  'Scatter',
];

export const PRESET_CATEGORIES: PresetCategory[] = [
  'Cathedral & Drone',
  'Maqam & Microtonal',
  'Felt & Intimate',
  'Glacier & Shimmer',
  'Generative & Arp',
  'Tape & Atmospheric',
];

export const STEM_META: Record<StemId, { label: string; color: string; short: string }> = {
  cluster1: { label: 'Cluster I', color: '#e06c3f', short: 'C1' },
  cluster2: { label: 'Cluster II', color: '#e6b87d', short: 'C2' },
  cluster3: { label: 'Cluster III', color: '#7ea8be', short: 'C3' },
  voice1: { label: 'Voice 1', color: '#f2efe9', short: 'V1' },
  atmosphere: { label: 'Atmosphere', color: '#9a8c7e', short: 'AT' },
};
