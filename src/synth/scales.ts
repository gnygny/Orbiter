import { NOTE_NAMES, type VoicingMode } from './types';

export interface ScaleDef {
  id: string;
  name: string;
  family: 'Maqam' | 'Just' | 'World' | 'Western' | 'EDO';
  cents: number[]; // ascending cent intervals from 0 (length N < 1200)
  description: string;
}

export const SCALES: ScaleDef[] = [
  {
    id: 'maqam-bayati',
    name: 'Maqam Bayati',
    family: 'Maqam',
    cents: [0, 150, 300, 500, 700, 800, 1000],
    description: 'Neutral second & warm minor tetrachord used in classic contemplative improvisation.',
  },
  {
    id: 'maqam-rast',
    name: 'Maqam Rast',
    family: 'Maqam',
    cents: [0, 200, 350, 500, 700, 900, 1050],
    description: 'Three-quarter flat third and seventh giving luminous poise and lift.',
  },
  {
    id: 'maqam-hijaz',
    name: 'Maqam Hijaz',
    family: 'Maqam',
    cents: [0, 112, 400, 500, 700, 814, 1000],
    description: 'Expressive augmented second bridging desert yearning and deep resonance.',
  },
  {
    id: 'maqam-saba',
    name: 'Maqam Saba',
    family: 'Maqam',
    cents: [0, 150, 300, 400, 700, 800, 1000],
    description: 'Intimate quarter-tone lament with a distinctive diminished fourth gravity.',
  },
  {
    id: 'maqam-nahawand',
    name: 'Maqam Nahawand',
    family: 'Maqam',
    cents: [0, 200, 300, 500, 700, 800, 1100],
    description: 'Lyrical minor framing with a soaring leading tone.',
  },
  {
    id: 'maqam-kurd',
    name: 'Maqam Kurd',
    family: 'Maqam',
    cents: [0, 100, 300, 500, 700, 800, 1000],
    description: 'Grounded Phrygian contour ideal for slow drifting drones.',
  },
  {
    id: 'just-intonation',
    name: 'Just Intonation',
    family: 'Just',
    cents: [0, 203.91, 386.31, 498.04, 701.96, 884.36, 1088.27],
    description: 'Pure 5-limit integer ratios free of beating for cathedral-like stillness.',
  },
  {
    id: 'just-minor',
    name: 'Just Minor (6:5)',
    family: 'Just',
    cents: [0, 203.91, 315.64, 498.04, 701.96, 813.69, 996.09],
    description: 'Beatless minor thirds and fifths suited to cello, choir, and organ beds.',
  },
  {
    id: 'pythagorean',
    name: 'Pythagorean',
    family: 'Just',
    cents: [0, 203.91, 407.82, 498.04, 701.96, 905.87, 1109.78],
    description: 'Stacked pure 3:2 fifths delivering crystalline medieval clarity.',
  },
  {
    id: 'harmonic-series',
    name: 'Harmonic Series',
    family: 'Just',
    cents: [0, 203.91, 386.31, 551.32, 701.96, 840.53, 968.83, 1088.27],
    description: 'Natural overtones 8 through 16 including the haunting septimal flat seventh.',
  },
  {
    id: 'meantone',
    name: 'Quarter-Comma Meantone',
    family: 'Just',
    cents: [0, 193.16, 386.31, 503.42, 696.58, 889.74, 1082.89],
    description: 'Renaissance organ temperament tuned for glowing pure major thirds.',
  },
  {
    id: 'hirajoshi',
    name: 'Hirajoshi',
    family: 'World',
    cents: [0, 200, 300, 700, 800],
    description: 'Japanese pentatonic koto tuning steeped in space and shadow.',
  },
  {
    id: 'insen',
    name: 'In Sen',
    family: 'World',
    cents: [0, 100, 500, 700, 1000],
    description: 'Minimal shakuhachi scale suspended between tension and breath.',
  },
  {
    id: 'iwato',
    name: 'Iwato',
    family: 'World',
    cents: [0, 100, 500, 600, 1000],
    description: 'Dark open pentatonic voicing with an evocative tritone pivot.',
  },
  {
    id: 'slendro',
    name: 'Slendro',
    family: 'World',
    cents: [0, 240, 480, 720, 960],
    description: 'Javanese gamelan five-tone equidistant bronze scale.',
  },
  {
    id: 'pelog',
    name: 'Pelog',
    family: 'World',
    cents: [0, 120, 270, 540, 670, 790, 960],
    description: 'Shimmering asymmetrical Indonesian bell tuning.',
  },
  {
    id: 'raga-bhairav',
    name: 'Raga Bhairav',
    family: 'World',
    cents: [0, 112, 386, 498, 702, 814, 1088],
    description: 'Dawn devotional raga balancing flat seconds and pure fifths.',
  },
  {
    id: 'dorian',
    name: 'Dorian',
    family: 'Western',
    cents: [0, 200, 300, 500, 700, 900, 1000],
    description: 'Balanced minor mode with a luminous raised sixth.',
  },
  {
    id: 'lydian',
    name: 'Lydian',
    family: 'Western',
    cents: [0, 200, 400, 600, 700, 900, 1100],
    description: 'Floating suspended brightness built for wide shimmer chords.',
  },
  {
    id: 'phrygian-dom',
    name: 'Phrygian Dominant',
    family: 'Western',
    cents: [0, 100, 400, 500, 700, 800, 1000],
    description: 'Dramatic harmonic cadence with fiery upper resonance.',
  },
  {
    id: 'whole-tone',
    name: 'Whole Tone',
    family: 'Western',
    cents: [0, 200, 400, 600, 800, 1000],
    description: 'Dreamlike symmetrical hexatonic field without tonal center.',
  },
  {
    id: '12-tet',
    name: '12-TET Chromatic',
    family: 'Western',
    cents: [0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100],
    description: 'Standard equal temperament for full DAW compatibility.',
  },
  {
    id: '17-edo',
    name: '17-EDO Crystalline',
    family: 'EDO',
    cents: [0, 141.18, 282.35, 423.53, 494.12, 705.88, 847.06, 988.24],
    description: 'Sharp major thirds and radiant fifths from 17 equal divisions per octave.',
  },
  {
    id: 'custom-edo',
    name: 'Custom EDO',
    family: 'EDO',
    cents: [0, 200, 400, 500, 700, 900, 1100],
    description: 'User-selectable equal divisions of the octave from 5 to 31 EDO.',
  },
];

export function buildEdoScale(edo: number): number[] {
  const clamped = Math.max(5, Math.min(31, Math.round(edo)));
  const stepCents = 1200 / clamped;
  const maxDegrees = Math.min(clamped, 12);
  const ratio = clamped / maxDegrees;
  const out: number[] = [];
  for (let i = 0; i < maxDegrees; i++) {
    out.push(Math.round(Math.round(i * ratio) * stepCents * 100) / 100);
  }
  return out[0] === 0 ? out : [0, ...out];
}

export function getScaleById(scaleId: string): ScaleDef {
  return SCALES.find((s) => s.id === scaleId) ?? SCALES[0];
}

export function getScaleCents(scaleId: string, customEdo = 17): number[] {
  if (scaleId === 'custom-edo') {
    return buildEdoScale(customEdo);
  }
  return getScaleById(scaleId).cents;
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Given a continuous MIDI position relative to the root (e.g. 0..24 semitones),
 * returns the exact microtonal frequency and cent deviation from 12-TET.
 */
export function resolveMicrotonalPitch(
  continuousSemitones: number,
  rootNote: number,
  octave: number,
  scaleId: string,
  customEdo: number,
  lockKey: boolean,
  microtone: boolean,
): { freq: number; midiFloat: number; centsOffset: number; noteLabel: string } {
  const rootMidi = (octave + 1) * 12 + rootNote;
  const centsList = getScaleCents(scaleId, customEdo);
  const absCentsFromRoot = continuousSemitones * 100;
  const octShift = Math.floor(absCentsFromRoot / 1200);
  const inOctCents = ((absCentsFromRoot % 1200) + 1200) % 1200;

  let targetCentsInOct = inOctCents;

  if (microtone || lockKey) {
    // Find nearest scale degree in cents (including octave wrap 1200)
    let bestCents = 0;
    let bestDist = Infinity;
    for (let i = 0; i < centsList.length; i++) {
      const c = centsList[i];
      const d = Math.abs(inOctCents - c);
      if (d < bestDist) {
        bestDist = d;
        bestCents = c;
      }
    }
    const wrapDist = Math.abs(inOctCents - 1200);
    if (wrapDist < bestDist) {
      bestCents = 1200;
      bestDist = wrapDist;
    }

    if (lockKey) {
      targetCentsInOct = bestCents;
    } else {
      // Soft magnetic pull toward pure microtonal ratios while keeping fretless slide
      const pull = Math.max(0, 1 - bestDist / 65);
      const strength = pull * pull * 0.55;
      targetCentsInOct = inOctCents + (bestCents - inOctCents) * strength;
    }
  }

  const finalCentsFromRoot = octShift * 1200 + targetCentsInOct;
  const midiFloat = rootMidi + finalCentsFromRoot / 100;
  const nearestMidi = Math.round(midiFloat);
  const centsOffset = Math.round((midiFloat - nearestMidi) * 100);
  const noteName = NOTE_NAMES[((nearestMidi % 12) + 12) % 12];
  const noteOct = Math.floor(nearestMidi / 12) - 1;

  return {
    freq: midiToHz(midiFloat),
    midiFloat,
    centsOffset,
    noteLabel: `${noteName}${noteOct}`,
  };
}

/**
 * Returns frequencies for a 6-voice harmonic drone cluster tuned to the active scale.
 */
export function getClusterFrequencies(
  rootNote: number,
  octave: number,
  tuneSemitones: number,
  scaleId: string,
  customEdo: number,
  voicing: VoicingMode,
  chordOffsetSteps: number,
): number[] {
  const centsList = getScaleCents(scaleId, customEdo);
  const n = centsList.length;
  const rootMidi = (octave + 1) * 12 + rootNote + tuneSemitones;

  const degreeMap: Record<VoicingMode, number[]> = {
    ROOT: [0, 0, n - 1 >= 4 ? 4 : 2, n, n + (n - 1 >= 4 ? 4 : 2), n * 2],
    FIFTHS: [0, 4, n, n + 4, n * 2, n * 2 + 4],
    SUS2: [0, 1, 4, n, n + 1, n + 4],
    MAJ7: [0, 2, 4, 6, n + 2, n + 4],
    MIN9: [0, 2, 4, 6, n + 1, n + 4],
    CLUSTER: [0, 1, 2, 3, 4, 5],
    OCTAVE: [0, n, n, n * 2, n * 2, n * 2 + 4],
    OPEN: [0, 4, n + 2, n + 4, n * 2, n * 2 + 2],
  };

  const pattern = degreeMap[voicing] ?? degreeMap.ROOT;
  return pattern.map((deg) => {
    const shifted = deg + chordOffsetSteps;
    const oct = Math.floor(shifted / n);
    const idx = ((shifted % n) + n) % n;
    const cents = oct * 1200 + centsList[idx];
    return midiToHz(rootMidi + cents / 100);
  });
}

export function getScaleDegreeFreq(
  rootNote: number,
  octave: number,
  scaleId: string,
  customEdo: number,
  degree: number,
): number {
  const centsList = getScaleCents(scaleId, customEdo);
  const n = centsList.length;
  const oct = Math.floor(degree / n);
  const idx = ((degree % n) + n) % n;
  const rootMidi = (octave + 1) * 12 + rootNote;
  return midiToHz(rootMidi + (oct * 1200 + centsList[idx]) / 100);
}

export function formatCents(cents: number): string {
  if (cents === 0) return '0c';
  return `${cents > 0 ? '+' : ''}${cents}c`;
}
