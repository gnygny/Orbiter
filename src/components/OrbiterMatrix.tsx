import React, { useEffect, useRef, useState } from 'react';
import { Knob } from './Knob';
import { computeOrbiterCoords } from '../synth/presets';
import { ORBITER_MODES, STEM_META, type AudioTelemetry, type OrbiterState, type StemCoords, type StemId } from '../synth/types';

interface OrbiterMatrixProps {
  orbiter: OrbiterState;
  getTelemetry: () => Pick<AudioTelemetry, 'stemCoords' | 'stemLevels'> & Partial<AudioTelemetry>;
  onChange: (next: Partial<OrbiterState>) => void;
  onExpand3D: () => void;
}

type OrbiterPaletteId = 'ember' | 'aurora' | 'prism' | 'solstice';

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface PaletteDef {
  id: OrbiterPaletteId;
  label: string;
  bgDarkInner: string;
  bgDarkOuter: string;
  bgLightInner: string;
  bgLightOuter: string;
  swatch: string;
  ambientGlow: string;
  ringColor: string;
  stems: Record<StemId, string>;
}

const PALETTES: Record<OrbiterPaletteId, PaletteDef> = {
  ember: {
    id: 'ember',
    label: 'Ember',
    bgDarkInner: '#1c120d',
    bgDarkOuter: '#070606',
    bgLightInner: '#ece5d9',
    bgLightOuter: '#d8cfc0',
    swatch: '#ff6e3a',
    ambientGlow: '#ff7e47',
    ringColor: '#ffbe6b',
    stems: {
      cluster1: '#ff6b35',
      cluster2: '#ffc15e',
      cluster3: '#45c4e0',
      voice1: '#fff3df',
      atmosphere: '#b088ff',
    },
  },
  aurora: {
    id: 'aurora',
    label: 'Aurora',
    bgDarkInner: '#0a1b1c',
    bgDarkOuter: '#05080b',
    bgLightInner: '#e0ecea',
    bgLightOuter: '#cadad7',
    swatch: '#2ee6a6',
    ambientGlow: '#22d3ee',
    ringColor: '#5eead4',
    stems: {
      cluster1: '#2ee6a6',
      cluster2: '#22d3ee',
      cluster3: '#818cf8',
      voice1: '#eefcff',
      atmosphere: '#f472b6',
    },
  },
  prism: {
    id: 'prism',
    label: 'Prism',
    bgDarkInner: '#181022',
    bgDarkOuter: '#060508',
    bgLightInner: '#e9e4ee',
    bgLightOuter: '#d6cede',
    swatch: '#c084fc',
    ambientGlow: '#a855f7',
    ringColor: '#fb7185',
    stems: {
      cluster1: '#fb7185',
      cluster2: '#fbbf24',
      cluster3: '#2dd4bf',
      voice1: '#60a5fa',
      atmosphere: '#c084fc',
    },
  },
  solstice: {
    id: 'solstice',
    label: 'Solstice',
    bgDarkInner: '#200e12',
    bgDarkOuter: '#070405',
    bgLightInner: '#eee2dc',
    bgLightOuter: '#dcc9c0',
    swatch: '#f43f5e',
    ambientGlow: '#f97316',
    ringColor: '#fde047',
    stems: {
      cluster1: '#f43f5e',
      cluster2: '#fb923c',
      cluster3: '#facc15',
      voice1: '#fff8dc',
      atmosphere: '#e879f9',
    },
  },
};

const PALETTE_ORDER: OrbiterPaletteId[] = ['ember', 'aurora', 'prism', 'solstice'];
const STEM_IDS: StemId[] = ['cluster1', 'cluster2', 'cluster3', 'voice1', 'atmosphere'];
const GRID = 16;
const TRAIL_LEN = 22;
const STORAGE_PALETTE = 'monk_orbiter_palette_v1';

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgba(c: Rgb, a: number): string {
  return `rgba(${c.r},${c.g},${c.b},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

interface ParsedPalette {
  def: PaletteDef;
  ambientRgb: Rgb;
  ringRgb: Rgb;
  stemRgbs: Record<StemId, Rgb>;
}

const PARSED_PALETTES: Record<OrbiterPaletteId, ParsedPalette> = {
  ember: parsePalette(PALETTES.ember),
  aurora: parsePalette(PALETTES.aurora),
  prism: parsePalette(PALETTES.prism),
  solstice: parsePalette(PALETTES.solstice),
};

function parsePalette(def: PaletteDef): ParsedPalette {
  return {
    def,
    ambientRgb: hexToRgb(def.ambientGlow),
    ringRgb: hexToRgb(def.ringColor),
    stemRgbs: {
      cluster1: hexToRgb(def.stems.cluster1),
      cluster2: hexToRgb(def.stems.cluster2),
      cluster3: hexToRgb(def.stems.cluster3),
      voice1: hexToRgb(def.stems.voice1),
      atmosphere: hexToRgb(def.stems.atmosphere),
    },
  };
}

interface TrailPoint {
  x: number;
  y: number;
}

interface PulseRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: Rgb;
  alpha: number;
  speed: number;
}

function buildBaseLayer(w: number, h: number, pal: PaletteDef, isDark: boolean): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const minDim = Math.min(w, h);
  const cx = w * 0.5;
  const cy = h * 0.5;

  // Deep optical glass background
  const bgGrad = ctx.createRadialGradient(cx, cy, minDim * 0.04, cx, cy, minDim * 0.78);
  if (isDark) {
    bgGrad.addColorStop(0, pal.bgDarkInner);
    bgGrad.addColorStop(1, pal.bgDarkOuter);
  } else {
    bgGrad.addColorStop(0, pal.bgLightInner);
    bgGrad.addColorStop(1, pal.bgLightOuter);
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle polar radar rings & crosshair axes
  ctx.strokeStyle = isDark ? 'rgba(255,244,230,0.085)' : 'rgba(28,24,20,0.12)';
  ctx.lineWidth = Math.max(1, minDim * 0.004);
  for (const rf of [0.18, 0.34, 0.47]) {
    ctx.beginPath();
    ctx.arc(cx, cy, minDim * rf, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.06);
  ctx.lineTo(cx, h * 0.94);
  ctx.moveTo(w * 0.06, cy);
  ctx.lineTo(w * 0.94, cy);
  ctx.stroke();

  // Cached 16x16 recessed smoked-glass LED wells
  const pad = minDim * 0.045;
  const gridW = w - pad * 2;
  const gridH = h - pad * 2;
  const cellW = gridW / GRID;
  const cellH = gridH / GRID;
  const cellSz = Math.min(cellW, cellH) * 0.76;
  const rad = Math.max(1.5, cellSz * 0.24);
  ctx.fillStyle = isDark ? 'rgba(255,244,230,0.05)' : 'rgba(30,26,22,0.08)';
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      const px = pad + gx * cellW + (cellW - cellSz) * 0.5;
      const py = pad + gy * cellH + (cellH - cellSz) * 0.5;
      ctx.beginPath();
      ctx.roundRect(px, py, cellSz, cellSz, rad);
      ctx.fill();
    }
  }

  return off;
}

export function OrbiterMatrix({ orbiter, getTelemetry, onChange, onExpand3D }: OrbiterMatrixProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingStemRef = useRef<StemId | null>(null);
  const hoveredStemRef = useRef<StemId | null>(null);
  const orbiterRef = useRef(orbiter);
  const telemetryRef = useRef(getTelemetry);
  const lastCoordsRef = useRef<StemCoords | null>(null);
  const trailsRef = useRef<Record<StemId, TrailPoint[]>>({
    cluster1: [],
    cluster2: [],
    cluster3: [],
    voice1: [],
    atmosphere: [],
  });
  const pulsesRef = useRef<PulseRing[]>([]);
  const lastArpRef = useRef<number>(-1);
  const lastPulseTimeRef = useRef<number>(0);

  const [paletteId, setPaletteId] = useState<OrbiterPaletteId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PALETTE);
      if (saved && saved in PALETTES) return saved as OrbiterPaletteId;
    } catch {
      // ignore storage errors
    }
    return 'ember';
  });
  const paletteRef = useRef<OrbiterPaletteId>(paletteId);

  orbiterRef.current = orbiter;
  telemetryRef.current = getTelemetry;
  paletteRef.current = paletteId;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PALETTE, paletteId);
    } catch {
      // ignore
    }
  }, [paletteId]);

  const emitPulse = (x: number, y: number, colorHex: string, maxR = 0.55, alpha = 0.65) => {
    if (pulsesRef.current.length > 10) pulsesRef.current.shift();
    pulsesRef.current.push({
      x,
      y,
      r: 0.025,
      maxR,
      color: hexToRgb(colorHex),
      alpha,
      speed: 0.3 + Math.random() * 0.12,
    });
  };

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let cachedBase: HTMLCanvasElement | null = null;
    let cachedKey = '';

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const cw = Math.max(180, Math.round(rect.width * dpr));
      const ch = Math.max(140, Math.round(rect.height * dpr));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
        cachedKey = '';
      }
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(container);

    // Pre-allocated 16x16 color accumulation buffers (zero GC per frame)
    const ledR = new Float32Array(GRID * GRID);
    const ledG = new Float32Array(GRID * GRID);
    const ledB = new Float32Array(GRID * GRID);
    const ledW = new Float32Array(GRID * GRID);
    const ledA = new Float32Array(GRID * GRID);

    let raf = 0;
    let lastNow = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const tSec = now / 1000;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const w = canvas.width;
        const h = canvas.height;
        const minDim = Math.min(w, h);
        const cx = w * 0.5;
        const cy = h * 0.5;
        const isDark = document.documentElement.classList.contains('dark');
        const orb = orbiterRef.current;
        const parsed = PARSED_PALETTES[paletteRef.current];
        const pal = parsed.def;
        const stemRgbs = parsed.stemRgbs;
        const ambientRgb = parsed.ambientRgb;

        const cacheKey = `${w}x${h}:${paletteRef.current}:${isDark ? 'd' : 'l'}`;
        if (!cachedBase || cachedKey !== cacheKey) {
          cachedBase = buildBaseLayer(w, h, pal, isDark);
          cachedKey = cacheKey;
        }

        const tel = telemetryRef.current();
        const bass = tel.bassEnergy ?? 0.14;
        const mid = tel.midEnergy ?? 0.12;
        const high = tel.highEnergy ?? 0.08;
        const fm = tel.fmIndex ?? 0.08;

        const activeCoords: StemCoords = orb.enabled
          ? computeOrbiterCoords(orb.mode, tSec, orb.depth, orb.rate, orb.air3d, orb.manualPositions)
          : {
              cluster1: {
                x: (orb.manualPositions.cluster1.x - 0.5) * 1.85,
                y: (orb.manualPositions.cluster1.y - 0.5) * 1.85,
                z: Math.sin(tSec * 0.9) * 0.15 * orb.air3d,
              },
              cluster2: {
                x: (orb.manualPositions.cluster2.x - 0.5) * 1.85,
                y: (orb.manualPositions.cluster2.y - 0.5) * 1.85,
                z: Math.sin(tSec * 1.1 + 1.2) * 0.15 * orb.air3d,
              },
              cluster3: {
                x: (orb.manualPositions.cluster3.x - 0.5) * 1.85,
                y: (orb.manualPositions.cluster3.y - 0.5) * 1.85,
                z: Math.sin(tSec * 0.8 + 2.4) * 0.15 * orb.air3d,
              },
              voice1: {
                x: (orb.manualPositions.voice1.x - 0.5) * 1.85,
                y: (orb.manualPositions.voice1.y - 0.5) * 1.85,
                z: Math.sin(tSec * 1.3 + 3.6) * 0.2 * orb.air3d,
              },
              atmosphere: {
                x: (orb.manualPositions.atmosphere.x - 0.5) * 1.85,
                y: (orb.manualPositions.atmosphere.y - 0.5) * 1.85,
                z: Math.sin(tSec * 0.6 + 4.8) * 0.25 * orb.air3d,
              },
            };

        lastCoordsRef.current = activeCoords;

        const stemPos: Record<StemId, { x: number; y: number; z: number; lvl: number }> = {} as Record<
          StemId,
          { x: number; y: number; z: number; lvl: number }
        >;
        let panBias = 0;

        for (let i = 0; i < STEM_IDS.length; i++) {
          const id = STEM_IDS[i];
          const p = activeCoords[id];
          const nx = Math.max(0.06, Math.min(0.94, (p.x + 1) * 0.5));
          const ny = Math.max(0.06, Math.min(0.94, (p.y + 1) * 0.5));
          const idleShimmer = 0.24 + 0.16 * Math.sin(tSec * (1.4 + i * 0.35) + i * 1.3);
          const lvl = Math.min(
            1,
            Math.max(idleShimmer, (tel.stemLevels[id] ?? 0) * 1.4 + (id === 'voice1' ? fm * 0.55 : bass * 0.22)),
          );
          stemPos[id] = { x: nx, y: ny, z: p.z, lvl };
          panBias += (nx - 0.5) * lvl;

          const trail = trailsRef.current[id];
          const head = trail[trail.length - 1];
          if (!head || Math.hypot(head.x - nx, head.y - ny) > 0.008 || trail.length < 2) {
            trail.push({ x: nx, y: ny });
            if (trail.length > TRAIL_LEN) trail.shift();
          }
        }

        // Emit organic harmonic ripples on arp steps or steady breathing
        if (typeof tel.arpStep === 'number' && tel.arpStep !== lastArpRef.current) {
          lastArpRef.current = tel.arpStep;
          if ((tel.bassEnergy ?? 0) > 0.18 || (tel.midEnergy ?? 0) > 0.16) {
            const v1 = stemPos.voice1;
            emitPulse(v1.x, v1.y, pal.stems.voice1, 0.44 + fm * 0.2, 0.52);
          }
        }
        if (now - lastPulseTimeRef.current > (orb.enabled ? 1800 - orb.rate * 700 : 2600)) {
          lastPulseTimeRef.current = now;
          const idx = Math.floor(tSec) % STEM_IDS.length;
          const sid = STEM_IDS[idx];
          const sp = stemPos[sid];
          emitPulse(0.5, 0.5, pal.ringColor, 0.62, isDark ? 0.3 + bass * 0.24 : 0.24);
          emitPulse(sp.x, sp.y, pal.stems[sid], 0.3 + sp.lvl * 0.16, isDark ? 0.45 : 0.3);
        }

        const pulses = pulsesRef.current;
        for (let i = pulses.length - 1; i >= 0; i--) {
          pulses[i].r += pulses[i].speed * dt;
          pulses[i].alpha *= Math.pow(0.28, dt);
          if (pulses[i].r >= pulses[i].maxR || pulses[i].alpha < 0.015) {
            pulses.splice(i, 1);
          }
        }

        // 1. Blit cached background + radar + 16x16 inactive LED wells
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(cachedBase, 0, 0);

        // 2. Volumetric ambient light pools (additive blending fuses overlapping stem hues)
        ctx.save();
        ctx.globalCompositeOperation = isDark ? 'lighter' : 'source-over';

        const coreRad = minDim * (0.36 + bass * 0.18 + fm * 0.12);
        const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreRad);
        coreGrad.addColorStop(0, rgba(ambientRgb, isDark ? 0.14 + fm * 0.16 + bass * 0.1 : 0.07));
        coreGrad.addColorStop(1, rgba(ambientRgb, 0));
        ctx.fillStyle = coreGrad;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < STEM_IDS.length; i++) {
          const id = STEM_IDS[i];
          const sp = stemPos[id];
          const px = sp.x * w;
          const py = sp.y * h;
          const depthBoost = 0.85 + (sp.z + 1) * 0.2;
          const rad = minDim * (0.3 + sp.lvl * 0.22 + (id === 'voice1' ? fm * 0.12 : 0)) * depthBoost;
          const c = stemRgbs[id];
          const peak = (isDark ? 0.36 : 0.25) * (0.65 + sp.lvl * 0.65) * (orb.enabled ? 1 : 0.72);
          const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
          g.addColorStop(0, rgba(c, peak));
          g.addColorStop(0.42, rgba(c, peak * 0.38));
          g.addColorStop(1, rgba(c, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3. Stereo L/R balance rim arcs
        const clampedBias = Math.max(-1, Math.min(1, panBias * 0.65));
        const arcR = minDim * 0.47;
        ctx.lineWidth = Math.max(2, minDim * 0.011);
        ctx.lineCap = 'round';
        const leftGlow = Math.max(0.15, 0.38 - clampedBias * 0.45 + bass * 0.25);
        const rightGlow = Math.max(0.15, 0.38 + clampedBias * 0.45 + high * 0.25);
        ctx.strokeStyle = rgba(stemRgbs.cluster1, leftGlow * (isDark ? 0.85 : 0.65));
        ctx.beginPath();
        ctx.arc(cx, cy, arcR, Math.PI * 0.72, Math.PI * 1.28);
        ctx.stroke();
        ctx.strokeStyle = rgba(stemRgbs.cluster3, rightGlow * (isDark ? 0.85 : 0.65));
        ctx.beginPath();
        ctx.arc(cx, cy, arcR, -Math.PI * 0.28, Math.PI * 0.28);
        ctx.stroke();

        // 4. Expanding audio-reactive pulse rings
        for (let i = 0; i < pulses.length; i++) {
          const pr = pulses[i];
          ctx.strokeStyle = rgba(pr.color, pr.alpha);
          ctx.lineWidth = Math.max(1, minDim * 0.009 * (1 - pr.r / pr.maxR));
          ctx.beginPath();
          ctx.arc(pr.x * w, pr.y * h, pr.r * minDim, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 5. Inter-stem harmonic filaments
        for (let i = 0; i < STEM_IDS.length; i++) {
          const aId = STEM_IDS[i];
          const a = stemPos[aId];
          for (let j = i + 1; j < STEM_IDS.length; j++) {
            const bId = STEM_IDS[j];
            const b = stemPos[bId];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (dist > 0.62) continue;
            const prox = 1 - dist / 0.62;
            const alpha = prox * (0.24 + mid * 0.24 + fm * 0.16) * (isDark ? 1 : 0.65);
            const g = ctx.createLinearGradient(a.x * w, a.y * h, b.x * w, b.y * h);
            g.addColorStop(0, rgba(stemRgbs[aId], alpha));
            g.addColorStop(1, rgba(stemRgbs[bId], alpha));
            ctx.strokeStyle = g;
            ctx.lineWidth = Math.max(1, minDim * 0.006 * (0.6 + prox));
            ctx.beginPath();
            ctx.moveTo(a.x * w, a.y * h);
            ctx.lineTo(b.x * w, b.y * h);
            ctx.stroke();
          }
        }

        // 6. Batched comet ribbons (3 tapered bands per stem instead of 60 strokes)
        ctx.lineJoin = 'round';
        for (let si = 0; si < STEM_IDS.length; si++) {
          const id = STEM_IDS[si];
          const trail = trailsRef.current[id];
          const n = trail.length;
          if (n < 2) continue;
          const c = stemRgbs[id];
          const pTail = trail[0];
          const pHead = trail[n - 1];
          const ribGrad = ctx.createLinearGradient(pTail.x * w, pTail.y * h, pHead.x * w, pHead.y * h);
          ribGrad.addColorStop(0, rgba(c, 0));
          ribGrad.addColorStop(0.5, rgba(c, isDark ? 0.34 : 0.26));
          ribGrad.addColorStop(1, rgba(c, isDark ? 0.85 : 0.65));

          ctx.beginPath();
          ctx.moveTo(trail[0].x * w, trail[0].y * h);
          for (let i = 1; i < n; i++) {
            ctx.lineTo(trail[i].x * w, trail[i].y * h);
          }
          // Soft outer ribbon glow
          ctx.strokeStyle = ribGrad;
          ctx.lineWidth = minDim * 0.026;
          ctx.globalAlpha = isDark ? 0.32 : 0.2;
          ctx.stroke();
          // Crisp bright ribbon core
          ctx.lineWidth = Math.max(1.2, minDim * 0.0085);
          ctx.globalAlpha = 1;
          ctx.stroke();
        }
        ctx.restore();

        // 7. Illuminated 16x16 active LED overlay (true weighted RGB normalization preserves pure saturated hue)
        ledR.fill(0);
        ledG.fill(0);
        ledB.fill(0);
        ledW.fill(0);
        ledA.fill(0);

        const pad = minDim * 0.045;
        const gridW = w - pad * 2;
        const gridH = h - pad * 2;
        const cellW = gridW / GRID;
        const cellH = gridH / GRID;
        const cellSz = Math.min(cellW, cellH) * 0.76;

        for (let si = 0; si < STEM_IDS.length; si++) {
          const id = STEM_IDS[si];
          const c = stemRgbs[id];
          const trail = trailsRef.current[id];
          for (let ti = 0; ti < trail.length; ti++) {
            const pt = trail[ti];
            const u = (ti + 1) / trail.length;
            const gx = Math.round(pt.x * (GRID - 1));
            const gy = Math.round(pt.y * (GRID - 1));
            if (gx >= 0 && gx < GRID && gy >= 0 && gy < GRID) {
              const idx = gy * GRID + gx;
              const wgt = u * u * 0.36;
              ledR[idx] += c.r * wgt;
              ledG[idx] += c.g * wgt;
              ledB[idx] += c.b * wgt;
              ledW[idx] += wgt;
              ledA[idx] = Math.min(1, ledA[idx] + wgt);
            }
          }

          const sp = stemPos[id];
          const fx = sp.x * (GRID - 1);
          const fy = sp.y * (GRID - 1);
          const energy = 0.7 + sp.lvl * 0.45;
          const gx0 = Math.max(0, Math.floor(fx - 2));
          const gx1 = Math.min(GRID - 1, Math.ceil(fx + 2));
          const gy0 = Math.max(0, Math.floor(fy - 2));
          const gy1 = Math.min(GRID - 1, Math.ceil(fy + 2));
          for (let gy = gy0; gy <= gy1; gy++) {
            for (let gx = gx0; gx <= gx1; gx++) {
              const d2 = (gx - fx) * (gx - fx) + (gy - fy) * (gy - fy);
              if (d2 > 4.2) continue;
              const falloff = Math.exp(-d2 * 0.96) * energy;
              const idx = gy * GRID + gx;
              ledR[idx] += c.r * falloff;
              ledG[idx] += c.g * falloff;
              ledB[idx] += c.b * falloff;
              ledW[idx] += falloff;
              ledA[idx] = Math.min(1, ledA[idx] + falloff * 0.92);
            }
          }
        }

        for (let gy = 0; gy < GRID; gy++) {
          for (let gx = 0; gx < GRID; gx++) {
            const idx = gy * GRID + gx;
            const a = ledA[idx];
            const weight = ledW[idx];
            if (a <= 0.08 || weight <= 0.001) continue;
            const px = pad + gx * cellW + (cellW - cellSz) * 0.5;
            const py = pad + gy * cellH + (cellH - cellSz) * 0.5;
            const rr = Math.min(255, Math.round(ledR[idx] / weight));
            const gg = Math.min(255, Math.round(ledG[idx] / weight));
            const bb = Math.min(255, Math.round(ledB[idx] / weight));

            if (isDark && a > 0.25) {
              ctx.fillStyle = `rgba(${rr},${gg},${bb},${((a - 0.18) * 0.3).toFixed(2)})`;
              ctx.fillRect(px - cellSz * 0.2, py - cellSz * 0.2, cellSz * 1.4, cellSz * 1.4);
            }
            ctx.fillStyle = `rgba(${rr},${gg},${bb},${Math.min(isDark ? 0.94 : 0.88, 0.16 + a * (isDark ? 0.78 : 0.72)).toFixed(2)})`;
            ctx.fillRect(px, py, cellSz, cellSz);

            if (a > 0.68) {
              const pip = cellSz * 0.34;
              ctx.fillStyle = `rgba(255,252,245,${Math.min(0.76, (a - 0.64) * 1.4).toFixed(2)})`;
              ctx.fillRect(px + (cellSz - pip) * 0.5, py + (cellSz - pip) * 0.5, pip, pip);
            }
          }
        }

        // 8. Luminous Stem Focal Orbs + Diffraction Glints + Interactive Reticle
        const hovered = hoveredStemRef.current;
        const dragged = draggingStemRef.current;
        for (let i = 0; i < STEM_IDS.length; i++) {
          const id = STEM_IDS[i];
          const sp = stemPos[id];
          const px = sp.x * w;
          const py = sp.y * h;
          const c = stemRgbs[id];
          const isFocus = hovered === id || dragged === id;
          const depthScale = 0.85 + (sp.z + 1) * 0.2;
          const orbR = minDim * (isFocus ? 0.03 : 0.021 + sp.lvl * 0.008) * depthScale;

          ctx.save();
          ctx.globalCompositeOperation = isDark ? 'lighter' : 'source-over';
          const haloR = orbR * (isFocus ? 4.4 : 3.2);
          const hg = ctx.createRadialGradient(px, py, 0, px, py, haloR);
          hg.addColorStop(0, rgba(c, isDark ? 0.94 : 0.74));
          hg.addColorStop(0.45, rgba(c, isDark ? 0.35 : 0.22));
          hg.addColorStop(1, rgba(c, 0));
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(px, py, haloR, 0, Math.PI * 2);
          ctx.fill();

          if (isDark && (isFocus || sp.lvl > 0.42)) {
            const flareLen = orbR * (isFocus ? 4.6 : 2.9 + sp.lvl * 1.4);
            ctx.strokeStyle = rgba(c, isFocus ? 0.78 : 0.42);
            ctx.lineWidth = Math.max(1, minDim * 0.005);
            ctx.beginPath();
            ctx.moveTo(px - flareLen, py);
            ctx.lineTo(px + flareLen, py);
            ctx.moveTo(px, py - flareLen);
            ctx.lineTo(px, py + flareLen);
            ctx.stroke();
          }
          ctx.restore();

          ctx.fillStyle = '#fffaf2';
          ctx.beginPath();
          ctx.arc(px, py, orbR * 0.56, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = rgba(c, 0.96);
          ctx.lineWidth = Math.max(1.2, minDim * 0.007);
          ctx.beginPath();
          ctx.arc(px, py, orbR * 0.78, 0, Math.PI * 2);
          ctx.stroke();

          if (isFocus) {
            ctx.save();
            ctx.strokeStyle = rgba(c, 0.8);
            ctx.setLineDash([3, 3]);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px, 0);
            ctx.lineTo(px, h);
            ctx.moveTo(0, py);
            ctx.lineTo(w, py);
            ctx.stroke();
            ctx.setLineDash([]);

            const panTxt = sp.x < 0.48 ? `L${Math.round((0.5 - sp.x) * 200)}` : sp.x > 0.52 ? `R${Math.round((sp.x - 0.5) * 200)}` : 'C';
            const tag = `${STEM_META[id].short} · ${panTxt}`;
            const fontSize = Math.max(10, Math.round(minDim * 0.052));
            ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
            const tw = ctx.measureText(tag).width + 10;
            const th = fontSize + 6;
            const tx = Math.min(w - tw - 4, Math.max(4, px - tw / 2));
            const ty = py > h * 0.25 ? py - orbR * 2.2 - th : py + orbR * 2.2;
            ctx.fillStyle = isDark ? 'rgba(12,10,9,0.9)' : 'rgba(255,252,247,0.94)';
            ctx.strokeStyle = rgba(c, 0.8);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(tx, ty, tw, th, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = isDark ? '#f5efe6' : '#1b1815';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(tag, tx + tw / 2, ty + th / 2 + 0.5);
            ctx.restore();
          }
        }

        // 9. Subtle optical glass sheen across top corner
        const sheen = ctx.createLinearGradient(0, 0, w * 0.65, h * 0.5);
        sheen.addColorStop(0, isDark ? 'rgba(255,250,242,0.065)' : 'rgba(255,255,255,0.22)');
        sheen.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, w, h * 0.5);
      }

      raf = window.requestAnimationFrame(render);
    };

    raf = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, []);

  const findNearestStem = (nx: number, ny: number): StemId => {
    const coords = lastCoordsRef.current;
    let best: StemId = 'voice1';
    let bestDist = Infinity;
    for (const id of STEM_IDS) {
      const px = coords ? (coords[id].x + 1) * 0.5 : orbiter.manualPositions[id].x;
      const py = coords ? (coords[id].y + 1) * 0.5 : orbiter.manualPositions[id].y;
      const d = Math.hypot(px - nx, py - ny);
      if (d < bestDist) {
        bestDist = d;
        best = id;
      }
    }
    return best;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / rect.height));
    const best = findNearestStem(nx, ny);
    draggingStemRef.current = best;
    hoveredStemRef.current = best;
    emitPulse(nx, ny, PALETTES[paletteId].stems[best], 0.45, 0.85);
    e.currentTarget.setPointerCapture(e.pointerId);
    onChange({
      manualPositions: {
        ...orbiter.manualPositions,
        [best]: { x: nx, y: ny },
      },
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / rect.height));
    const stem = draggingStemRef.current;
    if (!stem) {
      hoveredStemRef.current = findNearestStem(nx, ny);
      return;
    }
    onChange({
      manualPositions: {
        ...orbiter.manualPositions,
        [stem]: { x: nx, y: ny },
      },
    });
  };

  const handlePointerUp = () => {
    draggingStemRef.current = null;
  };

  const handlePointerLeave = () => {
    if (!draggingStemRef.current) hoveredStemRef.current = null;
  };

  const activePal = PALETTES[paletteId];

  return (
    <div className="flex flex-col h-full gap-1.5">
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => onChange({ enabled: !orbiter.enabled })}
            aria-label="Toggle Orbiter"
            aria-pressed={orbiter.enabled}
            className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors shrink-0 ${
              orbiter.enabled
                ? 'border-[var(--monk-accent)] text-[var(--monk-accent)]'
                : 'border-[var(--monk-border-strong)] text-[var(--monk-text-dim)]'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
          </button>
          <span className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-[var(--monk-text)] truncate">
            Orbiter
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1" role="group" aria-label="Orbiter light palette">
            {PALETTE_ORDER.map((id) => {
              const p = PALETTES[id];
              const active = id === paletteId;
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={`${p.label} palette`}
                  aria-pressed={active}
                  title={`${p.label} lights`}
                  onClick={() => {
                    setPaletteId(id);
                    emitPulse(0.5, 0.5, p.swatch, 0.72, 0.72);
                  }}
                  className={`w-2.5 h-2.5 rounded-full transition-transform ${
                    active ? 'scale-125 ring-1 ring-offset-1 ring-offset-[var(--monk-bg)] ring-[var(--monk-text)]' : 'opacity-65 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: p.swatch }}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={onExpand3D}
            className="text-[10px] font-medium px-2 py-0.5 rounded border border-[var(--monk-border-strong)] text-[var(--monk-text-muted)] hover:text-[var(--monk-text)] hover:border-[var(--monk-accent)] transition-colors whitespace-nowrap"
          >
            3D Stage
          </button>
        </div>
      </div>

      <select
        aria-label="Orbiter trajectory mode"
        value={orbiter.mode}
        onChange={(e) => {
          onChange({ mode: e.target.value as OrbiterState['mode'] });
          emitPulse(0.5, 0.5, activePal.ringColor, 0.68, 0.65);
        }}
        className="w-full h-7 px-2 rounded bg-[var(--monk-well)] border border-[var(--monk-border)] text-[11px] font-medium uppercase tracking-[0.05em] text-[var(--monk-text)] focus-visible:outline-2 focus-visible:outline-[var(--monk-accent)]"
      >
        {ORBITER_MODES.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>

      <div
        ref={containerRef}
        className="relative flex-1 min-h-[146px] rounded-md overflow-hidden border border-[var(--monk-border-strong)] bg-[var(--monk-well)]"
      >
        <canvas
          ref={canvasRef}
          data-testid="orbiter-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          className="w-full h-full block cursor-crosshair touch-none"
        />
      </div>

      <div className="flex items-center justify-between px-0.5">
        {STEM_IDS.map((id) => (
          <button
            key={id}
            type="button"
            title={`Locate ${STEM_META[id].label}`}
            onClick={() => {
              const c = lastCoordsRef.current?.[id];
              const px = c ? (c.x + 1) * 0.5 : 0.5;
              const py = c ? (c.y + 1) * 0.5 : 0.5;
              hoveredStemRef.current = id;
              emitPulse(px, py, activePal.stems[id], 0.52, 0.85);
              window.setTimeout(() => {
                if (hoveredStemRef.current === id && !draggingStemRef.current) {
                  hoveredStemRef.current = null;
                }
              }, 900);
            }}
            className="flex items-center gap-1 text-[9px] font-mono-num text-[var(--monk-text-muted)] hover:text-[var(--monk-text)] transition-colors"
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{
                backgroundColor: activePal.stems[id],
                boxShadow: `0 0 6px ${activePal.stems[id]}`,
              }}
            />
            <span>{STEM_META[id].short}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1 pt-0.5">
        <Knob
          label="Depth"
          size="sm"
          value={orbiter.depth}
          defaultValue={0.75}
          accent
          onChange={(depth) => onChange({ depth })}
        />
        <Knob
          label="Rate"
          size="sm"
          value={orbiter.rate}
          defaultValue={0.35}
          displayValue={`${(0.04 + orbiter.rate * 0.65).toFixed(2)}Hz`}
          onChange={(rate) => onChange({ rate })}
        />
        <Knob
          label="3D Air"
          size="sm"
          value={orbiter.air3d}
          defaultValue={0.58}
          onChange={(air3d) => onChange({ air3d })}
        />
      </div>
    </div>
  );
}
