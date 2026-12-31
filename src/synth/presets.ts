import {
  ATMOSPHERE_TEXTURES,
  CLUSTER_ENGINES,
  FILTER_MODELS,
  ORBITER_MODES,
  PRESET_CATEGORIES,
  VOICE1_ENGINES,
  type ArpPattern,
  type ClusterMode,
  type ClusterState,
  type FxSlot,
  type KnomPatch,
  type OrbiterMode,
  type PresetCategory,
  type StemCoords,
  type VoicingMode,
} from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function range(rng: () => number, min: number, max: number): number {
  return Math.round((min + rng() * (max - min)) * 1000) / 1000;
}

const DEFAULT_MANUAL_POS = {
  cluster1: { x: 0.28, y: 0.36 },
  cluster2: { x: 0.72, y: 0.34 },
  cluster3: { x: 0.5, y: 0.72 },
  voice1: { x: 0.52, y: 0.44 },
  atmosphere: { x: 0.38, y: 0.65 },
};

export function createDefaultFxChain(): FxSlot[] {
  return [
    {
      id: 'chorus',
      label: 'CHORUS',
      sublabel: 'VINTAGE CHORUS',
      enabled: true,
      mix: 0.38,
      param1: 0.35, // rate
      param2: 0.52, // depth
    },
    {
      id: 'delay',
      label: 'DELAY',
      sublabel: 'PING-PONG',
      enabled: true,
      mix: 0.32,
      param1: 0.48, // time
      param2: 0.46, // feedback
      sync: true,
    },
    {
      id: 'cloud',
      label: 'CLOUD',
      sublabel: 'SHIMMER CLOUD',
      enabled: true,
      mix: 0.36,
      param1: 0.64, // size
      param2: 0.58, // shimmer
      param3: 0, // freeze
    },
    {
      id: 'reverb',
      label: 'REVERB',
      sublabel: 'CATHEDRAL',
      enabled: true,
      mix: 0.52,
      param1: 0.78, // decay
      param2: 0.44, // damping
      param3: 0.85, // width
    },
  ];
}

// Curated evocative naming pools (6 worlds) — guarantees 250 distinct evocative names
const WORLD_CONFIG: Record<
  PresetCategory,
  {
    count: number;
    prefixes: string[];
    nouns: string[];
    scales: string[];
    clusterEngines: ClusterState['engine'][];
    voiceEngines: KnomPatch['voice1']['engine'][];
    textures: KnomPatch['atmosphere']['texture'][];
    orbiterModes: OrbiterMode[];
    voicings: VoicingMode[];
    modes: ClusterMode[];
    bpmRange: [number, number];
    descTemplate: string;
  }
> = {
  'Cathedral & Drone': {
    count: 42,
    prefixes: [
      'Solstice', 'Amber', 'Still', 'Vesper', 'Stone', 'Basalt', 'Iron', 'Sacred',
      'Hollow', 'Vaulted', 'Velvet', 'Quiet', 'Monastic', 'Golden', 'Ashen', 'Obsidian',
      'Sunken', 'Silent', 'Deep', 'Nave', 'Cloister', 'Sanctum',
    ],
    nouns: [
      'Cathedral', 'Monastery', 'Nave', 'Pillar', 'Organ', 'Bell', 'Hymn', 'Vault',
      'Horizon', 'Choir', 'Chapel', 'Archway', 'Altar', 'Drone', 'Resonance', 'Litany',
      'Vigil', 'Echo', 'Foundation', 'Candles', 'Glass',
    ],
    scales: ['just-intonation', 'just-minor', 'pythagorean', 'harmonic-series', 'meantone'],
    clusterEngines: ['Pipe Organ', 'Vocal Choir', 'Bowed Glass', 'Reed Harmonium', 'Analog Drone', 'Singing Bowl'],
    voiceEngines: ['Felt Piano', 'Bowed Cello', 'Pump Organ', 'Glass Bell', 'Crystal Pad'],
    textures: ['Cathedral Air', 'Aurora Hum', 'Warm Tape', 'Sub Rumble', 'Temple Bells'],
    orbiterModes: ['3D Orbit', 'Breathe', 'Spiral', 'Drift'],
    voicings: ['ROOT', 'FIFTHS', 'OPEN', 'OCTAVE'],
    modes: ['HOLD', 'SWELL', 'BREATHE'],
    bpmRange: [54, 78],
    descTemplate: 'Pure harmonic pillars, reed overtones, and slow architectural tails.',
  },
  'Maqam & Microtonal': {
    count: 44,
    prefixes: [
      'Qanun', 'Cairo', 'Cedar', 'Ochre', 'Bayati', 'Rast', 'Hijaz', 'Saba',
      'Desert', 'Dune', 'Damascus', 'Saffron', 'Mirage', 'Oasis', 'Sand', 'Copper',
      'Nomad', 'Twilight', 'Caravan', 'Minaret', 'Silt', 'Alabaster',
    ],
    nouns: [
      'Drift', 'Nocturne', 'Air', 'Pulse', 'Steps', 'Horizon', 'Overtone', 'Veil',
      'Breeze', 'Prayer', 'String', 'Glow', 'Cadence', 'Lament', 'Chamber', 'Dusk',
      'Spiral', 'Path', 'Wind', 'Call', 'Courtyard', 'Mirage',
    ],
    scales: ['maqam-bayati', 'maqam-rast', 'maqam-hijaz', 'maqam-saba', 'maqam-nahawand', 'maqam-kurd', '17-edo', 'raga-bhairav'],
    clusterEngines: ['Reed Harmonium', 'Singing Bowl', 'Hollow Flute', 'Vocal Choir', 'Tape Strings', 'Analog Drone'],
    voiceEngines: ['Nylon Koto', 'Sitar Drone', 'Breath Flute', 'Plucked Harp', 'Felt Piano'],
    textures: ['Desert Dust', 'Temple Bells', 'Wind Chimes', 'Warm Tape', 'Harmonic Sparkles'],
    orbiterModes: ['Spiral', 'Pendulum', '3D Orbit', 'Drift'],
    voicings: ['ROOT', 'SUS2', 'FIFTHS', 'OPEN'],
    modes: ['BREATHE', 'SWELL', 'HOLD'],
    bpmRange: [66, 98],
    descTemplate: 'Quarter-tone phrases, desert intervals, and crystalline EDO voicings.',
  },
  'Felt & Intimate': {
    count: 40,
    prefixes: [
      'Close', 'Paper', 'Linen', 'Birch', 'Hushed', 'Candle', 'Morning', 'Soft',
      'Muted', 'Oak', 'Wool', 'Attic', 'Cedar', 'Warm', 'Dusty', 'Gentle',
      'Pillow', 'Window', 'Rainy', 'Tender',
    ],
    nouns: [
      'Felt', 'Hammers', 'Keybed', 'Kalimba', 'Study', 'Letter', 'Memory', 'Wood',
      'Chime', 'Notes', 'Room', 'Breath', 'Harp', 'Sketch', 'Lullaby', 'Ember',
      'Corner', 'Afternoon', 'Light', 'Touch',
    ],
    scales: ['just-intonation', 'dorian', 'lydian', 'hirajoshi', '12-tet', 'insen'],
    clusterEngines: ['Tape Strings', 'Reed Harmonium', 'Hollow Flute', 'Tape Haze', 'Singing Bowl'],
    voiceEngines: ['Felt Piano', 'Tape Kalimba', 'Wood Marimba', 'Music Box', 'Soft Rhodes', 'Plucked Harp'],
    textures: ['Night Rain', 'Vinyl Crackle', 'Warm Tape', 'Forest Dusk', 'Velvet Static'],
    orbiterModes: ['Breathe', 'Drift', 'Pendulum'],
    voicings: ['MAJ7', 'SUS2', 'MIN9', 'OPEN'],
    modes: ['HOLD', 'BREATHE', 'SWELL'],
    bpmRange: [60, 86],
    descTemplate: 'Close-mic hammers, wooden kalimbas, and hushed studio acoustics.',
  },
  'Glacier & Shimmer': {
    count: 42,
    prefixes: [
      'Polar', 'Frost', 'Crystal', 'Glacial', 'Fjord', 'Arctic', 'Silver', 'Pale',
      'Cobalt', 'Ice', 'Winter', 'Subzero', 'Aurora', 'Quartz', 'Glass', 'Alpine',
      'Rime', 'Mist', 'Halo', 'Tundra', 'Boreal',
    ],
    nouns: [
      'Shimmer', 'Cloud', 'Prism', 'Bells', 'Expanses', 'Sheet', 'Wind', 'Mirror',
      'Spire', 'Float', 'Veil', 'Dust', 'Horizon', 'Drift', 'Tide', 'Harmonics',
      'Cathedral', 'Glass', 'Breath', 'Light', 'Silence',
    ],
    scales: ['lydian', 'harmonic-series', '17-edo', 'slendro', 'pelog', 'whole-tone', 'iwato'],
    clusterEngines: ['Bowed Glass', 'Singing Bowl', 'Vocal Choir', 'Hollow Flute', 'Tape Haze'],
    voiceEngines: ['Glass Bell', 'Crystal Pad', 'Steel Tongue', 'Music Box', 'Plucked Harp'],
    textures: ['Shimmer Mist', 'Ice Glass', 'Harmonic Sparkles', 'Aurora Hum', 'Cosmic Drift'],
    orbiterModes: ['3D Orbit', 'Spiral', 'Scatter', 'Breathe'],
    voicings: ['OPEN', 'MAJ7', 'FIFTHS', 'CLUSTER'],
    modes: ['SWELL', 'HOLD', 'BREATHE'],
    bpmRange: [52, 76],
    descTemplate: 'Frozen granular clouds, bowed glass overtones, and wide polar air.',
  },
  'Generative & Arp': {
    count: 42,
    prefixes: [
      'Hypnotic', 'Clockwork', 'Binary', 'Kinetic', 'Pendulum', 'Orbit', 'Modular', 'Fractal',
      'Phase', 'Lattice', 'Pulse', 'Cycle', 'Vector', 'Loom', 'Spiral', 'Signal',
      'Metric', 'Polyrhythm', 'Cascading', 'Shifting', 'Prism',
    ],
    nouns: [
      'Sub Pulse', 'Sequence', 'Arpeggio', 'Engine', 'Matrix', 'Orbit', 'Walk', 'Steps',
      'Pattern', 'Motion', 'Grid', 'Bloom', 'Cascade', 'Drift', 'Loop', 'Weave',
      'Clock', 'Spark', 'Transit', 'Echoes', 'Study',
    ],
    scales: ['hirajoshi', 'slendro', 'pelog', 'maqam-bayati', 'dorian', '17-edo', 'phrygian-dom', 'custom-edo'],
    clusterEngines: ['Sub Pulse', 'Analog Drone', 'Bowed Glass', 'Pipe Organ', 'Singing Bowl'],
    voiceEngines: ['Wood Marimba', 'Tape Kalimba', 'FM Brass', 'Steel Tongue', 'Nylon Koto', 'Analog Lead'],
    textures: ['Harmonic Sparkles', 'Cosmic Drift', 'Wind Chimes', 'Velvet Static', 'Ocean Surf'],
    orbiterModes: ['Scatter', 'Spiral', 'Pendulum', '3D Orbit'],
    voicings: ['SUS2', 'FIFTHS', 'CLUSTER', 'MIN9'],
    modes: ['PULSE', 'BREATHE', 'HOLD'],
    bpmRange: [82, 132],
    descTemplate: 'Self-playing microtonal phrases, clocked arpeggios, and auto chords.',
  },
  'Tape & Atmospheric': {
    count: 40,
    prefixes: [
      'Cassette', 'Reel', 'Faded', 'Midnight', 'Oxide', 'Static', 'Magnetic', 'Weathered',
      'Nocturne', 'Harbor', 'Vapor', 'Signal', 'Analog', 'Satchel', 'Lo-Fi', 'Rust',
      'Haze', 'Fog', 'Broadcast', 'Archive',
    ],
    nouns: [
      'Drift', 'Loop', 'Memory', 'Radio', 'Haze', 'Tape', 'Decay', 'Satellites',
      'Bloom', 'Fog', 'Wash', 'Ember', 'Air', 'Echo', 'Waves', 'Grain',
      'Harmonium', 'Bed', 'Cloud', 'Signal',
    ],
    scales: ['just-minor', 'dorian', 'maqam-kurd', 'whole-tone', 'insen', 'pythagorean', '12-tet'],
    clusterEngines: ['Tape Haze', 'Tape Strings', 'Reed Harmonium', 'Analog Drone', 'Hollow Flute'],
    voiceEngines: ['Soft Rhodes', 'Pump Organ', 'Breath Flute', 'Tape Kalimba', 'Felt Piano', 'Bowed Cello'],
    textures: ['Warm Tape', 'Vinyl Crackle', 'Velvet Static', 'Ocean Surf', 'Night Rain', 'Sub Rumble'],
    orbiterModes: ['Drift', 'Breathe', 'Pendulum', 'Spiral'],
    voicings: ['MIN9', 'MAJ7', 'ROOT', 'OPEN'],
    modes: ['HOLD', 'BREATHE', 'SWELL'],
    bpmRange: [58, 92],
    descTemplate: 'Weathered harmoniums, warm static, and late-night cassette drift.',
  },
};

function makePresetName(rng: () => number, used: Set<string>, prefixes: string[], nouns: string[], fallbackIdx: number): string {
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = `${pick(rng, prefixes)} ${pick(rng, nouns)}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  const p = prefixes[fallbackIdx % prefixes.length];
  const n = nouns[Math.floor(fallbackIdx / prefixes.length) % nouns.length];
  const fallback = `${p} ${n} ${['I', 'II', 'III', 'IV', 'V'][fallbackIdx % 5]}`;
  used.add(fallback);
  return fallback;
}

function buildCluster(
  rng: () => number,
  engines: ClusterState['engine'][],
  voicings: VoicingMode[],
  modes: ClusterMode[],
  enabled: boolean,
  tuneShift: number,
): ClusterState {
  const faders = Array.from({ length: 6 }, (_, i) =>
    i === 0 ? range(rng, 0.55, 0.92) : i < 4 ? range(rng, 0.25, 0.85) : range(rng, 0.1, 0.65),
  );
  const mutes = Array.from({ length: 6 }, (_, i) => i >= 4 && rng() > 0.72);
  return {
    enabled,
    engine: pick(rng, engines),
    mode: pick(rng, modes),
    voicing: pick(rng, voicings),
    faders,
    mutes,
    tune: tuneShift,
    timbre: range(rng, 0.28, 0.82),
    level: range(rng, 0.45, 0.82),
    pan: range(rng, -0.55, 0.55),
    spread: range(rng, 0.35, 0.9),
    fxSend: range(rng, 0.32, 0.85),
  };
}

function generateFactoryPresets(): KnomPatch[] {
  const presets: KnomPatch[] = [];
  const usedNames = new Set<string>();
  let globalIdx = 1;

  for (const category of PRESET_CATEGORIES) {
    const cfg = WORLD_CONFIG[category];
    const rng = mulberry32(category.length * 7919 + globalIdx * 104729);

    for (let i = 0; i < cfg.count; i++) {
      const idx = globalIdx++;
      const isGenerative = category === 'Generative & Arp';
      const isFelt = category === 'Felt & Intimate';
      const isCathedral = category === 'Cathedral & Drone';
      const name =
        idx === 1
          ? 'Solstice Cathedral'
          : idx === 2
            ? 'Velvet Horizon'
            : idx === 97
              ? 'Hypnotic Sub Pulse'
              : makePresetName(rng, usedNames, cfg.prefixes, cfg.nouns, i);

      usedNames.add(name);

      const scaleId = idx === 97 ? 'maqam-bayati' : idx === 1 ? 'just-intonation' : pick(rng, cfg.scales);
      const bpm = idx === 97 ? 82 : Math.round(range(rng, cfg.bpmRange[0], cfg.bpmRange[1]));
      const cutBase = isFelt ? range(rng, 0.38, 0.65) : isCathedral ? range(rng, 0.42, 0.72) : range(rng, 0.45, 0.88);
      const fx = createDefaultFxChain();
      fx[0].mix = range(rng, 0.16, 0.55);
      fx[1].mix = isGenerative ? range(rng, 0.35, 0.62) : range(rng, 0.18, 0.48);
      fx[2].mix = category === 'Glacier & Shimmer' ? range(rng, 0.52, 0.82) : range(rng, 0.2, 0.55);
      fx[2].param2 = category === 'Glacier & Shimmer' ? range(rng, 0.65, 0.92) : range(rng, 0.35, 0.72);
      fx[3].mix = isCathedral ? range(rng, 0.58, 0.82) : range(rng, 0.32, 0.68);
      fx[3].param1 = isCathedral ? range(rng, 0.75, 0.96) : range(rng, 0.45, 0.86);

      const patch: KnomPatch = {
        id: `factory-${String(idx).padStart(3, '0')}`,
        index: idx,
        name,
        category,
        description: cfg.descTemplate,
        scaleId,
        customEdo: [11, 13, 15, 17, 19, 22, 24, 31][Math.floor(rng() * 8)],
        bpm,
        harmonize: rng() > 0.35 || isCathedral,
        perform: isGenerative && i % 3 === 0,
        drift: range(rng, 0.15, 0.62),
        master: 0.72,
        clusters: [
          buildCluster(rng, cfg.clusterEngines, cfg.voicings, cfg.modes, true, 0),
          buildCluster(rng, cfg.clusterEngines, cfg.voicings, cfg.modes, rng() > 0.12, rng() > 0.5 ? 12 : 0),
          buildCluster(rng, cfg.clusterEngines, cfg.voicings, cfg.modes, rng() > 0.28, -12),
        ],
        voice1: {
          enabled: true,
          engine: idx === 1 ? 'Felt Piano' : idx === 2 ? 'Glass Bell' : pick(rng, cfg.voiceEngines),
          octave: pick(rng, [16, 8, 8, 4]),
          shape: range(rng, 0.22, 0.82),
          tone: range(rng, 0.35, 0.88),
          sub: range(rng, 0.12, 0.55),
          attack: isFelt ? range(rng, 0.04, 0.25) : range(rng, 0.08, 0.58),
          release: isCathedral ? range(rng, 0.55, 0.92) : range(rng, 0.28, 0.78),
          glide: category === 'Maqam & Microtonal' ? range(rng, 0.18, 0.52) : range(rng, 0.02, 0.25),
          unison: range(rng, 0.15, 0.65),
          level: range(rng, 0.58, 0.86),
          fxSend: range(rng, 0.35, 0.82),
        },
        atmosphere: {
          enabled: rng() > 0.1,
          texture: pick(rng, cfg.textures),
          sync: rng() > 0.35,
          tone: range(rng, 0.32, 0.78),
          color: range(rng, 0.25, 0.82),
          motion: range(rng, 0.22, 0.78),
          width: range(rng, 0.45, 0.95),
          level: range(rng, 0.24, 0.58),
          fxSend: range(rng, 0.3, 0.76),
        },
        filters: {
          modelL: pick(rng, FILTER_MODELS.slice(0, 4)),
          modelR: pick(rng, FILTER_MODELS.slice(0, 4)),
          cutL: cutBase,
          resL: range(rng, 0.12, 0.48),
          cutR: Math.min(0.95, cutBase + range(rng, -0.06, 0.08)),
          resR: range(rng, 0.12, 0.48),
          linked: rng() > 0.3,
          spread: range(rng, 0.12, 0.62),
          warmth: range(rng, 0.22, 0.68),
        },
        orbiter: {
          enabled: true,
          mode: idx === 97 ? 'Pendulum' : pick(rng, cfg.orbiterModes),
          depth: range(rng, 0.42, 0.9),
          rate: range(rng, 0.18, 0.62),
          air3d: range(rng, 0.35, 0.84),
          manualPositions: { ...DEFAULT_MANUAL_POS },
        },
        arp: {
          enabled: isGenerative || rng() > 0.65,
          sync: true,
          target: pick(rng, ['VOICE 1 ARP', 'CLUSTER HARM', 'BOTH']),
          pattern: pick(rng, ['FWD', 'REV', 'P-P', 'RND', 'CHORD'] as ArpPattern[]),
          stages: pick(rng, [4, 5, 6, 7, 8]),
          octaveRange: pick(rng, [-1, 0, 1, 2]),
          steps: Array.from({ length: 8 }, () => range(rng, 0.15, 0.95)),
          rate: isGenerative ? range(rng, 0.38, 0.72) : range(rng, 0.2, 0.52),
          slew: range(rng, 0.08, 0.55),
          level: range(rng, 0.42, 0.78),
        },
        fxChain: fx,
        keyboard: {
          hold: false,
          octave: isCathedral ? 2 : 3,
          rootNote: pick(rng, [0, 2, 4, 5, 7, 9]), // C, D, E, F, G, A
          microtone: true,
          lockKey: category === 'Generative & Arp' || rng() > 0.55,
          autoPress: pick(rng, ['OFF', 'RISE', 'BREATHE', 'ARCH']),
          pressTarget: pick(rng, ['TIMBRE', 'FM', 'VOLUME']),
          midiSplit: 'VOICE ONLY',
          pitchStrip: 0,
          filterStrip: cutBase,
        },
      };

      presets.push(patch);
    }
  }

  return presets;
}

export const FACTORY_PRESETS: KnomPatch[] = generateFactoryPresets();

// Default starting patch: index 97 ("Hypnotic Sub Pulse") — matches iconic Knom console
export const INITIAL_PRESET: KnomPatch =
  FACTORY_PRESETS.find((p) => p.index === 97) ?? FACTORY_PRESETS[0];

export function clonePatch(patch: KnomPatch): KnomPatch {
  return JSON.parse(JSON.stringify(patch)) as KnomPatch;
}

export interface RandomizeLocks {
  scale?: boolean;
  clusters?: boolean;
  voice1?: boolean;
  atmosphere?: boolean;
  fx?: boolean;
}

const MUTATION_ADJECTIVES = [
  'Amber', 'Hollow', 'Solar', 'Basalt', 'Liquid', 'Velvet', 'Copper', 'Sunken',
  'Lucid', 'Distant', 'Spectral', 'Woven', 'Quiet', 'Tidal', 'Thermal', 'Lunar',
];
const MUTATION_NOUNS = [
  'Bloom', 'Chant', 'Prism', 'Vessel', 'Current', 'Filament', 'Mirage', 'Vault',
  'Shimmer', 'Drift', 'Resonator', 'Harmonic', 'Nocturne', 'Echo', 'Horizon', 'Lattice',
];

export function mutatePatch(
  base: KnomPatch,
  seed: number = Date.now(),
  locks: RandomizeLocks = {},
): KnomPatch {
  const rng = mulberry32(seed);
  const next = clonePatch(base);

  const scaleChoices = [
    'maqam-bayati', 'maqam-rast', 'maqam-hijaz', 'maqam-saba', 'just-intonation',
    'just-minor', 'pythagorean', 'harmonic-series', 'hirajoshi', 'insen',
    'slendro', 'pelog', 'lydian', 'dorian', '17-edo', 'raga-bhairav',
  ];

  if (!locks.scale) {
    next.scaleId = pick(rng, scaleChoices);
    next.keyboard.rootNote = Math.floor(rng() * 12);
    next.bpm = Math.round(range(rng, 58, 124));
  }

  if (!locks.clusters) {
    next.clusters = next.clusters.map((c, i) => ({
      ...c,
      enabled: i === 0 ? true : rng() > 0.15,
      engine: pick(rng, CLUSTER_ENGINES),
      mode: pick(rng, ['HOLD', 'SWELL', 'BREATHE', 'PULSE'] as ClusterMode[]),
      voicing: pick(rng, ['ROOT', 'FIFTHS', 'SUS2', 'MAJ7', 'MIN9', 'OPEN', 'OCTAVE'] as VoicingMode[]),
      faders: c.faders.map((_, fi) => (fi === 0 ? range(rng, 0.45, 0.95) : range(rng, 0.1, 0.9))),
      mutes: c.mutes.map((_, fi) => fi >= 4 && rng() > 0.7),
      timbre: range(rng, 0.2, 0.88),
      level: range(rng, 0.42, 0.82),
      spread: range(rng, 0.3, 0.95),
      fxSend: range(rng, 0.25, 0.85),
    })) as [ClusterState, ClusterState, ClusterState];
  }

  if (!locks.voice1) {
    next.voice1 = {
      ...next.voice1,
      engine: pick(rng, VOICE1_ENGINES),
      octave: pick(rng, [16, 8, 4]),
      shape: range(rng, 0.15, 0.92),
      tone: range(rng, 0.3, 0.95),
      sub: range(rng, 0.05, 0.65),
      attack: range(rng, 0.02, 0.52),
      release: range(rng, 0.22, 0.88),
      glide: range(rng, 0.04, 0.48),
      unison: range(rng, 0.1, 0.78),
      fxSend: range(rng, 0.3, 0.86),
    };
  }

  if (!locks.atmosphere) {
    next.atmosphere = {
      ...next.atmosphere,
      enabled: rng() > 0.1,
      texture: pick(rng, ATMOSPHERE_TEXTURES),
      tone: range(rng, 0.22, 0.85),
      color: range(rng, 0.2, 0.85),
      motion: range(rng, 0.18, 0.88),
      width: range(rng, 0.4, 1.0),
      level: range(rng, 0.2, 0.58),
    };
    next.orbiter = {
      ...next.orbiter,
      mode: pick(rng, ORBITER_MODES),
      depth: range(rng, 0.4, 0.95),
      rate: range(rng, 0.18, 0.72),
      air3d: range(rng, 0.3, 0.9),
    };
  }

  if (!locks.fx) {
    next.fxChain = next.fxChain.map((slot) => ({
      ...slot,
      enabled: slot.id === 'reverb' ? true : rng() > 0.18,
      mix: range(rng, 0.18, 0.75),
      param1: range(rng, 0.25, 0.9),
      param2: range(rng, 0.22, 0.85),
    }));
    const cut = range(rng, 0.36, 0.88);
    next.filters = {
      ...next.filters,
      modelL: pick(rng, FILTER_MODELS.slice(0, 4)),
      modelR: pick(rng, FILTER_MODELS.slice(0, 4)),
      cutL: cut,
      cutR: Math.min(0.96, cut + range(rng, -0.08, 0.08)),
      resL: range(rng, 0.12, 0.55),
      resR: range(rng, 0.12, 0.55),
      warmth: range(rng, 0.2, 0.75),
    };
  }

  next.id = `mut-${seed % 100000}`;
  next.name = `${pick(rng, MUTATION_ADJECTIVES)} ${pick(rng, MUTATION_NOUNS)}`;
  next.drift = range(rng, 0.15, 0.7);
  next.arp.steps = Array.from({ length: 8 }, () => range(rng, 0.15, 0.95));

  return next;
}

export function reorderFxChain(chain: FxSlot[], fromIndex: number, toIndex: number): FxSlot[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= chain.length || toIndex >= chain.length) {
    return chain;
  }
  const next = [...chain];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Pure trajectory math for the 16x16 spatial orbiter placing 5 stereo stems in 3D space (-1..1).
 */
export function computeOrbiterCoords(
  mode: OrbiterMode,
  timeSec: number,
  depth: number,
  rateNorm: number,
  air3d: number,
  manualPositions: Record<keyof StemCoords, { x: number; y: number }>,
): StemCoords {
  const hz = 0.04 + rateNorm * 0.65;
  const t = timeSec * hz * Math.PI * 2;
  const d = Math.max(0.05, Math.min(1, depth));
  const ids: (keyof StemCoords)[] = ['cluster1', 'cluster2', 'cluster3', 'voice1', 'atmosphere'];
  const out = {} as StemCoords;

  ids.forEach((id, i) => {
    const phase = (i * Math.PI * 2) / 5;
    const base = manualPositions[id];
    let x = 0;
    let y = 0;
    let z = 0;

    switch (mode) {
      case 'Spiral': {
        const r = (0.28 + 0.56 * (0.5 + 0.5 * Math.sin(t * 0.4 + phase))) * d;
        x = Math.cos(t + phase) * r;
        y = Math.sin(t + phase) * r;
        z = Math.sin(t * 0.7 + phase) * air3d * 0.8;
        break;
      }
      case '3D Orbit': {
        const r = (0.42 + i * 0.09) * d;
        x = Math.cos(t * (0.85 + i * 0.08) + phase) * r;
        y = Math.sin(t * (0.85 + i * 0.08) + phase) * r * 0.68;
        z = Math.sin(t * 0.65 + phase * 1.3) * air3d;
        break;
      }
      case 'Pendulum': {
        x = Math.sin(t + phase * 0.55) * (0.78 - i * 0.06) * d;
        y = Math.cos(t * 2 + phase * 0.55) * 0.28 * d + (i - 2) * 0.14;
        z = Math.cos(t + phase) * air3d * 0.6;
        break;
      }
      case 'Breathe': {
        const b = (0.22 + 0.62 * (0.5 + 0.5 * Math.sin(t * 0.65 + i * 0.45))) * d;
        x = Math.cos(phase + t * 0.12) * b;
        y = Math.sin(phase + t * 0.12) * b;
        z = (0.5 - Math.abs(Math.sin(t * 0.65 + i * 0.45))) * air3d;
        break;
      }
      case 'Drift': {
        x = (Math.sin(t * 0.5 + phase) * 0.45 + Math.sin(t * 1.13 + i * 2.1) * 0.35) * d;
        y = (Math.cos(t * 0.43 + phase * 1.4) * 0.45 + Math.sin(t * 0.91 + i) * 0.3) * d;
        z = Math.sin(t * 0.37 + i * 1.7) * air3d;
        break;
      }
      case 'Scatter': {
        x = Math.sin(t * 1.3 + i * 3.17) * 0.78 * d;
        y = Math.cos(t * 1.7 + i * 2.31) * 0.78 * d;
        z = Math.sin(t * 0.9 + i * 4.1) * air3d;
        break;
      }
    }

    // Blend subtle pull toward manual drag anchor
    const anchorX = (base.x - 0.5) * 2;
    const anchorY = (base.y - 0.5) * 2;
    const blend = 0.2;
    out[id] = {
      x: Math.max(-1, Math.min(1, x * (1 - blend) + anchorX * blend)),
      y: Math.max(-1, Math.min(1, y * (1 - blend) + anchorY * blend)),
      z: Math.max(-1, Math.min(1, z)),
    };
  });

  return out;
}
