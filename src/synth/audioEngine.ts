import { computeOrbiterCoords } from './presets';
import { getClusterFrequencies, getScaleDegreeFreq, resolveMicrotonalPitch } from './scales';
import type {
  AudioTelemetry,
  ClusterEngine,
  FilterModel,
  FxSlot,
  MonkPatch,
  StemId,
  Voice1Engine,
} from './types';
import { encodeWav24Bit } from './wavEncoder';

interface ClusterOscVoice {
  osc: OscillatorNode;
  subOsc: OscillatorNode;
  gain: GainNode;
  panner: StereoPannerNode;
}

interface ClusterBus {
  voices: ClusterOscVoice[];
  filter: BiquadFilterNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  gain: GainNode;
  panner: StereoPannerNode;
  fxSend: GainNode;
  analyser: AnalyserNode;
  meterBuf: Float32Array;
}

interface ActiveVoice {
  id: string;
  carrier: OscillatorNode;
  mod: OscillatorNode;
  modGain: GainNode;
  sub: OscillatorNode;
  subGain: GainNode;
  filter: BiquadFilterNode;
  env: GainNode;
  startedAt: number;
  freq: number;
  baseModDepth: number;
  autoPress: boolean;
}

interface StemRecorder {
  leftChunks: Float32Array[];
  rightChunks: Float32Array[];
  processor: ScriptProcessorNode;
  gain: GainNode;
}

const CLUSTER_WAVE_MAP: Record<ClusterEngine, { main: OscillatorType; sub: OscillatorType; detune: number; filterQ: number }> = {
  'Analog Drone': { main: 'sawtooth', sub: 'triangle', detune: 8, filterQ: 2.2 },
  'Singing Bowl': { main: 'sine', sub: 'sine', detune: 2.2, filterQ: 6.5 },
  'Pipe Organ': { main: 'triangle', sub: 'sawtooth', detune: 4.5, filterQ: 1.5 },
  'Tape Strings': { main: 'sawtooth', sub: 'sawtooth', detune: 11, filterQ: 1.8 },
  'Vocal Choir': { main: 'sawtooth', sub: 'triangle', detune: 9.5, filterQ: 4.2 },
  'Reed Harmonium': { main: 'square', sub: 'triangle', detune: 5.5, filterQ: 2.5 },
  'Hollow Flute': { main: 'sine', sub: 'triangle', detune: 3, filterQ: 1.2 },
  'Bowed Glass': { main: 'triangle', sub: 'sine', detune: 6, filterQ: 5.2 },
  'Tape Haze': { main: 'sawtooth', sub: 'square', detune: 14, filterQ: 1.4 },
  'Sub Pulse': { main: 'sine', sub: 'triangle', detune: 2.5, filterQ: 1.8 },
};

const VOICE1_FM_MAP: Record<
  Voice1Engine,
  { carrier: OscillatorType; mod: OscillatorType; ratio: number; index: number; filterMult: number }
> = {
  'Felt Piano': { carrier: 'triangle', mod: 'sine', ratio: 1, index: 1.1, filterMult: 3.2 },
  'Glass Bell': { carrier: 'sine', mod: 'sine', ratio: 3.5, index: 2.8, filterMult: 7.0 },
  'Bowed Cello': { carrier: 'sawtooth', mod: 'triangle', ratio: 1, index: 0.7, filterMult: 2.8 },
  'Breath Flute': { carrier: 'sine', mod: 'triangle', ratio: 2, index: 0.65, filterMult: 3.5 },
  'Plucked Harp': { carrier: 'triangle', mod: 'sine', ratio: 2, index: 1.6, filterMult: 5.0 },
  'Nylon Koto': { carrier: 'sawtooth', mod: 'sine', ratio: 3, index: 1.9, filterMult: 5.2 },
  'Tape Kalimba': { carrier: 'sine', mod: 'sine', ratio: 2.75, index: 1.4, filterMult: 4.8 },
  'Pump Organ': { carrier: 'sawtooth', mod: 'square', ratio: 0.5, index: 0.9, filterMult: 3.0 },
  'Wood Marimba': { carrier: 'sine', mod: 'sine', ratio: 4, index: 1.5, filterMult: 4.2 },
  'Music Box': { carrier: 'sine', mod: 'sine', ratio: 5, index: 2.2, filterMult: 8.0 },
  'Crystal Pad': { carrier: 'triangle', mod: 'sine', ratio: 2.01, index: 1.8, filterMult: 5.5 },
  'FM Brass': { carrier: 'sawtooth', mod: 'sawtooth', ratio: 1, index: 2.9, filterMult: 4.5 },
  'Steel Tongue': { carrier: 'sine', mod: 'sine', ratio: 2.41, index: 1.6, filterMult: 5.2 },
  'Soft Rhodes': { carrier: 'sine', mod: 'sine', ratio: 1, index: 1.35, filterMult: 3.8 },
  'Analog Lead': { carrier: 'sawtooth', mod: 'triangle', ratio: 1.5, index: 1.4, filterMult: 4.8 },
  'Sitar Drone': { carrier: 'sawtooth', mod: 'sawtooth', ratio: 2.5, index: 2.6, filterMult: 6.2 },
};

const MAX_POLYPHONY = 16;

export class MonkAudioEngine {
  private ctx: AudioContext | null = null;
  private patch: MonkPatch | null = null;
  private running = false;

  // Buses
  private masterGain: GainNode | null = null;
  private masterComp: DynamicsCompressorNode | null = null;
  private masterMerger: ChannelMergerNode | null = null;
  private masterSplitter: ChannelSplitterNode | null = null;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;
  private analyserMain: AnalyserNode | null = null;
  private filterL: BiquadFilterNode | null = null;
  private filterR: BiquadFilterNode | null = null;

  private clusters: ClusterBus[] = [];
  private voiceBus: GainNode | null = null;
  private voicePanner: StereoPannerNode | null = null;
  private voiceFxSend: GainNode | null = null;
  private voiceAnalyser: AnalyserNode | null = null;

  private atmoBus: GainNode | null = null;
  private atmoFilter: BiquadFilterNode | null = null;
  private atmoPanner: StereoPannerNode | null = null;
  private atmoFxSend: GainNode | null = null;
  private atmoAnalyser: AnalyserNode | null = null;
  private atmoLfo: OscillatorNode | null = null;
  private atmoLfoGain: GainNode | null = null;

  // FX chain bus
  private fxInput: GainNode | null = null;
  private fxOutput: GainNode | null = null;
  private fxNodes: Map<FxSlot['id'], { in: GainNode; out: GainNode; wet: GainNode; dry: GainNode; update: (s: FxSlot, ctx: AudioContext) => void }> = new Map();
  private fxOrderKey = '';

  // Voices & timers
  private activeVoices = new Map<string, ActiveVoice>();
  private latchedIds = new Set<string>();
  private heldFreqs: string[] = [];
  private tickTimer: number | null = null;
  private arpAccumMs = 0;
  private arpStep = 0;
  private chordAccumMs = 0;
  private chordIndex = 0;
  private performAccumMs = 0;
  private sparkleAccumMs = 0;
  private startTimeSec = 0;

  // Analyser scratch buffers (zero GC)
  private freqBuf = new Uint8Array(256);
  private waveBuf = new Uint8Array(256);
  private bufL = new Float32Array(256);
  private bufR = new Float32Array(256);
  private voiceMeterBuf = new Float32Array(128);
  private atmoMeterBuf = new Float32Array(128);
  private spectrumOut = new Float32Array(64);
  private waveformOut = new Float32Array(64);
  private lastFreq = 220;
  private lastCents = 0;
  private lastNoteLabel = 'D3';
  private liveFmEnergy = 0;

  // 24-bit WAV & stem recorder state
  private isRecording = false;
  private recStartMs = 0;
  private recorders = new Map<'master' | StemId, StemRecorder>();
  private recordedBlobs: Partial<Record<'master' | StemId, ArrayBuffer>> = {};
  private onRecordUpdate: ((info: { recording: boolean; elapsedSec: number; hasTake: boolean }) => void) | null = null;

  public setOnRecordUpdate(cb: (info: { recording: boolean; elapsedSec: number; hasTake: boolean }) => void): void {
    this.onRecordUpdate = cb;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public async ensureStarted(patch: MonkPatch): Promise<void> {
    this.patch = patch;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.buildGraph(this.ctx, patch);
      this.startTimeSec = this.ctx.currentTime;
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    if (!this.running) {
      this.running = true;
      this.startLoop();
    }
    this.applyPatch(patch);
  }

  public pauseAudio(): void {
    this.running = false;
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    this.releaseAllVoices(true);
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  private createNoiseBuffer(ctx: AudioContext, type: 'pink' | 'brown' | 'white' | 'vinyl'): AudioBuffer {
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        if (type === 'white') {
          data[i] = white * 0.28;
        } else if (type === 'vinyl') {
          const crackle = Math.random() > 0.9987 ? (Math.random() * 2 - 1) * 0.85 : 0;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 0.9 + crackle;
        } else if (type === 'brown') {
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 1.4;
        } else {
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
        }
      }
    }
    return buffer;
  }

  private createCathedralImpulse(ctx: AudioContext, seconds = 4.2, decay = 2.6): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        // Subtle velvet pre-delay swell
        const swell = i < ctx.sampleRate * 0.045 ? i / (ctx.sampleRate * 0.045) : 1;
        data[i] = (Math.random() * 2 - 1) * env * swell * 0.65;
      }
    }
    return impulse;
  }

  private buildGraph(ctx: AudioContext, patch: MonkPatch): void {
    // Master output chain
    this.masterComp = ctx.createDynamicsCompressor();
    this.masterComp.threshold.value = -10;
    this.masterComp.knee.value = 14;
    this.masterComp.ratio.value = 3.2;
    this.masterComp.attack.value = 0.015;
    this.masterComp.release.value = 0.25;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = patch.master * 0.6;

    this.analyserMain = ctx.createAnalyser();
    this.analyserMain.fftSize = 512;
    this.analyserMain.smoothingTimeConstant = 0.82;

    this.masterSplitter = ctx.createChannelSplitter(2);
    this.analyserL = ctx.createAnalyser();
    this.analyserR = ctx.createAnalyser();
    this.analyserL.fftSize = 256;
    this.analyserR.fftSize = 256;

    // Dual Stereo Filters
    this.filterL = ctx.createBiquadFilter();
    this.filterR = ctx.createBiquadFilter();
    this.masterMerger = ctx.createChannelMerger(2);

    const drySplitter = ctx.createChannelSplitter(2);
    drySplitter.connect(this.filterL, 0);
    drySplitter.connect(this.filterR, 1);
    this.filterL.connect(this.masterMerger, 0, 0);
    this.filterR.connect(this.masterMerger, 0, 1);

    this.masterMerger.connect(this.masterComp);
    this.masterComp.connect(this.masterGain);
    this.masterGain.connect(this.analyserMain);
    this.analyserMain.connect(this.masterSplitter);
    this.masterSplitter.connect(this.analyserL, 0);
    this.masterSplitter.connect(this.analyserR, 1);
    this.analyserMain.connect(ctx.destination);

    // 4-slot FX Chain Bus
    this.fxInput = ctx.createGain();
    this.fxOutput = ctx.createGain();
    this.fxOutput.connect(drySplitter);
    this.buildFxModules(ctx);
    this.rewireFxChain(patch.fxChain);

    // Build 3 Harmonic Drone Clusters (6 voices each = 18 oscillators)
    this.clusters = patch.clusters.map((cluster) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1200;
      filter.Q.value = 2;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0;
      lfo.connect(lfoGain);

      const gain = ctx.createGain();
      gain.gain.value = cluster.enabled ? cluster.level * 0.24 : 0;
      lfoGain.connect(gain.gain);
      lfo.start();

      const panner = ctx.createStereoPanner();
      const fxSend = ctx.createGain();
      fxSend.gain.value = cluster.fxSend;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;

      filter.connect(gain);
      gain.connect(panner);
      panner.connect(analyser);
      analyser.connect(drySplitter);
      gain.connect(fxSend);
      fxSend.connect(this.fxInput!);

      const voices: ClusterOscVoice[] = Array.from({ length: 6 }, (_, vi) => {
        const osc = ctx.createOscillator();
        const subOsc = ctx.createOscillator();
        const vGain = ctx.createGain();
        const vPan = ctx.createStereoPanner();
        vPan.pan.value = ((vi / 5) * 2 - 1) * 0.6;
        vGain.gain.value = 0.08;

        osc.connect(vGain);
        subOsc.connect(vGain);
        vGain.connect(vPan);
        vPan.connect(filter);
        osc.start();
        subOsc.start();

        return { osc, subOsc, gain: vGain, panner: vPan };
      });

      return {
        voices,
        filter,
        lfo,
        lfoGain,
        gain,
        panner,
        fxSend,
        analyser,
        meterBuf: new Float32Array(128),
      };
    });

    // Voice 1 bus
    this.voiceBus = ctx.createGain();
    this.voiceBus.gain.value = patch.voice1.level * 0.72;
    this.voicePanner = ctx.createStereoPanner();
    this.voiceFxSend = ctx.createGain();
    this.voiceFxSend.gain.value = patch.voice1.fxSend;
    this.voiceAnalyser = ctx.createAnalyser();
    this.voiceAnalyser.fftSize = 256;

    this.voiceBus.connect(this.voicePanner);
    this.voicePanner.connect(this.voiceAnalyser);
    this.voiceAnalyser.connect(drySplitter);
    this.voiceBus.connect(this.voiceFxSend);
    this.voiceFxSend.connect(this.fxInput);

    // Living Atmosphere bed (layered filtered noise + subtle modulation)
    this.atmoBus = ctx.createGain();
    this.atmoBus.gain.value = patch.atmosphere.enabled ? patch.atmosphere.level * 0.35 : 0;
    this.atmoFilter = ctx.createBiquadFilter();
    this.atmoFilter.type = 'bandpass';
    this.atmoFilter.frequency.value = 880;
    this.atmoFilter.Q.value = 1.4;

    this.atmoLfo = ctx.createOscillator();
    this.atmoLfo.type = 'sine';
    this.atmoLfo.frequency.value = 0.12;
    this.atmoLfoGain = ctx.createGain();
    this.atmoLfoGain.gain.value = 260;
    this.atmoLfo.connect(this.atmoLfoGain);
    this.atmoLfoGain.connect(this.atmoFilter.frequency);
    this.atmoLfo.start();

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.createNoiseBuffer(ctx, 'pink');
    noiseSrc.loop = true;
    noiseSrc.connect(this.atmoFilter);
    noiseSrc.start();

    const vinylSrc = ctx.createBufferSource();
    vinylSrc.buffer = this.createNoiseBuffer(ctx, 'vinyl');
    vinylSrc.loop = true;
    const vinylGain = ctx.createGain();
    vinylGain.gain.value = 0.15;
    vinylSrc.connect(vinylGain);
    vinylGain.connect(this.atmoFilter);
    vinylSrc.start();

    this.atmoPanner = ctx.createStereoPanner();
    this.atmoFxSend = ctx.createGain();
    this.atmoFxSend.gain.value = patch.atmosphere.fxSend;
    this.atmoAnalyser = ctx.createAnalyser();
    this.atmoAnalyser.fftSize = 256;

    this.atmoFilter.connect(this.atmoBus);
    this.atmoBus.connect(this.atmoPanner);
    this.atmoPanner.connect(this.atmoAnalyser);
    this.atmoAnalyser.connect(drySplitter);
    this.atmoBus.connect(this.atmoFxSend);
    this.atmoFxSend.connect(this.fxInput);
  }

  private buildFxModules(ctx: AudioContext): void {
    // 1. Vintage Chorus
    const chIn = ctx.createGain();
    const chOut = ctx.createGain();
    const chDry = ctx.createGain();
    const chWet = ctx.createGain();
    const chDelay = ctx.createDelay(0.1);
    chDelay.delayTime.value = 0.022;
    const chLfo = ctx.createOscillator();
    chLfo.type = 'sine';
    chLfo.frequency.value = 0.6;
    const chDepth = ctx.createGain();
    chDepth.gain.value = 0.005;
    chLfo.connect(chDepth);
    chDepth.connect(chDelay.delayTime);
    chLfo.start();
    chIn.connect(chDry);
    chDry.connect(chOut);
    chIn.connect(chDelay);
    chDelay.connect(chWet);
    chWet.connect(chOut);
    this.fxNodes.set('chorus', {
      in: chIn,
      out: chOut,
      wet: chWet,
      dry: chDry,
      update: (s, c) => {
        const t = c.currentTime;
        chWet.gain.setTargetAtTime(s.enabled ? s.mix : 0, t, 0.04);
        chDry.gain.setTargetAtTime(s.enabled ? 1 - s.mix * 0.3 : 1, t, 0.04);
        chLfo.frequency.setTargetAtTime(0.15 + s.param1 * 3.8, t, 0.06);
        chDepth.gain.setTargetAtTime(0.001 + s.param2 * 0.011, t, 0.06);
      },
    });

    // 2. Ping-Pong Tape Echo
    const dlIn = ctx.createGain();
    const dlOut = ctx.createGain();
    const dlDry = ctx.createGain();
    const dlWet = ctx.createGain();
    const dlL = ctx.createDelay(2.0);
    const dlR = ctx.createDelay(2.0);
    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    const dlTone = ctx.createBiquadFilter();
    dlTone.type = 'lowpass';
    dlTone.frequency.value = 2600;
    const dlPanL = ctx.createStereoPanner();
    dlPanL.pan.value = -0.7;
    const dlPanR = ctx.createStereoPanner();
    dlPanR.pan.value = 0.7;
    dlIn.connect(dlDry);
    dlDry.connect(dlOut);
    dlIn.connect(dlTone);
    dlTone.connect(dlL);
    dlL.connect(fbL);
    fbL.connect(dlR);
    dlR.connect(fbR);
    fbR.connect(dlL);
    dlL.connect(dlPanL);
    dlR.connect(dlPanR);
    dlPanL.connect(dlWet);
    dlPanR.connect(dlWet);
    dlWet.connect(dlOut);
    this.fxNodes.set('delay', {
      in: dlIn,
      out: dlOut,
      wet: dlWet,
      dry: dlDry,
      update: (s, c) => {
        const t = c.currentTime;
        const bpm = this.patch?.bpm ?? 82;
        const syncedTime = (60 / bpm) * (s.param1 < 0.35 ? 0.5 : s.param1 < 0.65 ? 0.75 : 1);
        const dt = s.sync ? Math.min(1.8, syncedTime) : 0.12 + s.param1 * 1.1;
        dlL.delayTime.setTargetAtTime(dt, t, 0.08);
        dlR.delayTime.setTargetAtTime(dt * 0.75, t, 0.08);
        const fb = Math.min(0.82, s.param2 * 0.8);
        fbL.gain.setTargetAtTime(fb, t, 0.05);
        fbR.gain.setTargetAtTime(fb, t, 0.05);
        dlWet.gain.setTargetAtTime(s.enabled ? s.mix : 0, t, 0.04);
        dlDry.gain.setTargetAtTime(1, t, 0.04);
      },
    });

    // 3. Shimmer Cloud (modulated lush feedback network with optional Freeze)
    const clIn = ctx.createGain();
    const clOut = ctx.createGain();
    const clDry = ctx.createGain();
    const clWet = ctx.createGain();
    const clConv = ctx.createConvolver();
    clConv.buffer = this.createCathedralImpulse(ctx, 5.2, 1.85);
    const clFbDelay = ctx.createDelay(1.5);
    clFbDelay.delayTime.value = 0.42;
    const clFb = ctx.createGain();
    clFb.gain.value = 0.35;
    const clHp = ctx.createBiquadFilter();
    clHp.type = 'highpass';
    clHp.frequency.value = 480;
    clIn.connect(clDry);
    clDry.connect(clOut);
    clIn.connect(clHp);
    clHp.connect(clConv);
    clConv.connect(clWet);
    clConv.connect(clFbDelay);
    clFbDelay.connect(clFb);
    clFb.connect(clConv);
    clWet.connect(clOut);
    this.fxNodes.set('cloud', {
      in: clIn,
      out: clOut,
      wet: clWet,
      dry: clDry,
      update: (s, c) => {
        const t = c.currentTime;
        const freeze = (s.param3 ?? 0) > 0.5;
        clWet.gain.setTargetAtTime(s.enabled ? s.mix * 0.85 : 0, t, 0.06);
        clDry.gain.setTargetAtTime(1, t, 0.06);
        clFb.gain.setTargetAtTime(freeze ? 0.72 : 0.12 + s.param2 * 0.45, t, 0.1);
        clFbDelay.delayTime.setTargetAtTime(0.18 + s.param1 * 0.65, t, 0.1);
      },
    });

    // 4. Cathedral Reverb
    const rvIn = ctx.createGain();
    const rvOut = ctx.createGain();
    const rvDry = ctx.createGain();
    const rvWet = ctx.createGain();
    const rvConv = ctx.createConvolver();
    rvConv.buffer = this.createCathedralImpulse(ctx, 4.6, 2.35);
    const rvDamp = ctx.createBiquadFilter();
    rvDamp.type = 'lowpass';
    rvDamp.frequency.value = 4200;
    rvIn.connect(rvDry);
    rvDry.connect(rvOut);
    rvIn.connect(rvDamp);
    rvDamp.connect(rvConv);
    rvConv.connect(rvWet);
    rvWet.connect(rvOut);
    this.fxNodes.set('reverb', {
      in: rvIn,
      out: rvOut,
      wet: rvWet,
      dry: rvDry,
      update: (s, c) => {
        const t = c.currentTime;
        rvDamp.frequency.setTargetAtTime(900 + (1 - s.param2) * 8500, t, 0.08);
        rvWet.gain.setTargetAtTime(s.enabled ? s.mix * 0.95 : 0, t, 0.06);
        rvDry.gain.setTargetAtTime(1, t, 0.06);
      },
    });
  }

  private rewireFxChain(chain: FxSlot[]): void {
    if (!this.fxInput || !this.fxOutput) return;
    const key = chain.map((s) => s.id).join('>');
    if (key === this.fxOrderKey) return;
    this.fxOrderKey = key;

    this.fxInput.disconnect();
    this.fxNodes.forEach((n) => n.out.disconnect());

    let cursor: AudioNode = this.fxInput;
    for (const slot of chain) {
      const node = this.fxNodes.get(slot.id);
      if (node) {
        cursor.connect(node.in);
        cursor = node.out;
      }
    }
    cursor.connect(this.fxOutput);
  }

  private filterTypeFromModel(model: FilterModel): BiquadFilterType {
    switch (model) {
      case 'Highpass':
        return 'highpass';
      case 'Bandpass':
      case 'Formant':
        return 'bandpass';
      case 'Wood Body':
        return 'peaking';
      default:
        return 'lowpass';
    }
  }

  public applyPatch(patch: MonkPatch): void {
    this.patch = patch;
    if (!this.ctx || !this.masterGain || !this.filterL || !this.filterR) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    this.masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, patch.master)) * 0.58, t, 0.04);

    // Dual filters + keyboard expression filter strip
    const cutMod = (patch.keyboard.filterStrip - 0.5) * 0.4;
    const cutL = Math.max(0.03, Math.min(0.99, patch.filters.cutL + cutMod));
    const cutR = patch.filters.linked ? cutL : Math.max(0.03, Math.min(0.99, patch.filters.cutR + cutMod));
    const freqL = 85 * Math.pow(190, cutL);
    const freqR = 85 * Math.pow(190, cutR) * (1 + (patch.filters.spread - 0.5) * 0.12);

    this.filterL.type = this.filterTypeFromModel(patch.filters.modelL);
    this.filterR.type = this.filterTypeFromModel(patch.filters.modelR);
    this.filterL.frequency.setTargetAtTime(freqL, t, 0.04);
    this.filterR.frequency.setTargetAtTime(freqR, t, 0.04);
    this.filterL.Q.setTargetAtTime(0.6 + patch.filters.resL * 9.5, t, 0.04);
    this.filterR.Q.setTargetAtTime(0.6 + patch.filters.resR * 9.5, t, 0.04);
    this.filterL.gain.setTargetAtTime(patch.filters.warmth * 5, t, 0.05);
    this.filterR.gain.setTargetAtTime(patch.filters.warmth * 5, t, 0.05);

    // Harmonic clusters
    const chordOffsets = [0, 3, 4, 2];
    const chordStep = patch.harmonize ? chordOffsets[this.chordIndex % chordOffsets.length] : 0;

    patch.clusters.forEach((cState, idx) => {
      const bus = this.clusters[idx];
      if (!bus) return;
      const spec = CLUSTER_WAVE_MAP[cState.engine];
      const freqs = getClusterFrequencies(
        patch.keyboard.rootNote,
        patch.keyboard.octave,
        cState.tune,
        patch.scaleId,
        patch.customEdo,
        cState.voicing,
        chordStep,
      );

      const levelTarget = cState.enabled ? cState.level * 0.22 : 0;
      bus.gain.gain.setTargetAtTime(levelTarget, t, 0.08);
      bus.fxSend.gain.setTargetAtTime(cState.fxSend * 0.9, t, 0.05);
      bus.filter.frequency.setTargetAtTime(200 * Math.pow(36, cState.timbre), t, 0.06);
      bus.filter.Q.setTargetAtTime(spec.filterQ, t, 0.06);

      // Cluster envelope mode via LFO
      if (cState.mode === 'HOLD') {
        bus.lfoGain.gain.setTargetAtTime(0, t, 0.08);
      } else if (cState.mode === 'SWELL') {
        bus.lfo.frequency.setTargetAtTime(0.11 + idx * 0.03, t, 0.1);
        bus.lfoGain.gain.setTargetAtTime(levelTarget * 0.52, t, 0.1);
      } else if (cState.mode === 'BREATHE') {
        bus.lfo.frequency.setTargetAtTime(0.24 + idx * 0.05, t, 0.1);
        bus.lfoGain.gain.setTargetAtTime(levelTarget * 0.36, t, 0.1);
      } else {
        bus.lfo.frequency.setTargetAtTime(patch.bpm / 60, t, 0.06);
        bus.lfoGain.gain.setTargetAtTime(levelTarget * 0.62, t, 0.06);
      }

      const pitchBendRatio = Math.pow(2, (patch.keyboard.pitchStrip * 2) / 12);
      bus.voices.forEach((v, vi) => {
        if (v.osc.type !== spec.main) v.osc.type = spec.main;
        if (v.subOsc.type !== spec.sub) v.subOsc.type = spec.sub;
        const driftCents = (Math.sin(idx * 2 + vi * 1.7) * patch.drift * 9) + (vi % 2 === 0 ? -spec.detune : spec.detune) * cState.spread * 0.5;
        v.osc.frequency.setTargetAtTime(freqs[vi] * pitchBendRatio, t, 0.08);
        v.subOsc.frequency.setTargetAtTime(freqs[vi] * 0.5 * pitchBendRatio, t, 0.08);
        v.osc.detune.setTargetAtTime(driftCents, t, 0.08);
        v.subOsc.detune.setTargetAtTime(-driftCents * 0.5, t, 0.08);
        const fLevel = cState.mutes[vi] ? 0 : cState.faders[vi] * 0.18;
        v.gain.gain.setTargetAtTime(fLevel, t, 0.05);
        v.panner.pan.setTargetAtTime((((vi / 5) * 2 - 1) * 0.85 * cState.spread) + cState.pan * 0.35, t, 0.06);
      });
    });

    // Voice 1 bus
    if (this.voiceBus && this.voiceFxSend) {
      this.voiceBus.gain.setTargetAtTime(patch.voice1.enabled ? patch.voice1.level * 0.72 : 0, t, 0.04);
      this.voiceFxSend.gain.setTargetAtTime(patch.voice1.fxSend * 0.9, t, 0.05);
    }

    // Atmosphere bus
    if (this.atmoBus && this.atmoFilter && this.atmoLfo && this.atmoLfoGain && this.atmoFxSend) {
      this.atmoBus.gain.setTargetAtTime(patch.atmosphere.enabled ? patch.atmosphere.level * 0.36 : 0, t, 0.08);
      this.atmoFilter.frequency.setTargetAtTime(220 * Math.pow(24, patch.atmosphere.tone), t, 0.08);
      this.atmoFilter.Q.setTargetAtTime(0.6 + patch.atmosphere.color * 6.0, t, 0.08);
      this.atmoLfo.frequency.setTargetAtTime(0.05 + patch.atmosphere.motion * 0.85, t, 0.1);
      this.atmoLfoGain.gain.setTargetAtTime(patch.atmosphere.motion * 550, t, 0.1);
      this.atmoFxSend.gain.setTargetAtTime(patch.atmosphere.fxSend, t, 0.08);
    }

    // FX chain order + parameters
    this.rewireFxChain(patch.fxChain);
    for (const slot of patch.fxChain) {
      this.fxNodes.get(slot.id)?.update(slot, ctx);
    }
  }

  public noteOn(id: string, continuousSemitones: number, velocity = 0.85, pressExpr = 0.5): void {
    if (!this.patch || !this.ctx || !this.voiceBus) return;
    if (!this.patch.voice1.enabled) return;

    const p = this.patch;
    const octaveOffset = p.voice1.octave === 16 ? -1 : p.voice1.octave === 4 ? 1 : 0;
    const resolved = resolveMicrotonalPitch(
      continuousSemitones,
      p.keyboard.rootNote,
      p.keyboard.octave + octaveOffset,
      p.scaleId,
      p.customEdo,
      p.keyboard.lockKey,
      p.keyboard.microtone,
    );

    const bend = Math.pow(2, (p.keyboard.pitchStrip * 2) / 12);
    const freq = resolved.freq * bend;
    this.lastFreq = freq;
    this.lastCents = resolved.centsOffset;
    this.lastNoteLabel = resolved.noteLabel;

    // Retrigger existing voice with same id smoothly
    const existing = this.activeVoices.get(id);
    if (existing) {
      const t = this.ctx.currentTime;
      const glideSec = Math.max(0.008, p.voice1.glide * 0.35);
      existing.carrier.frequency.setTargetAtTime(freq, t, glideSec);
      existing.mod.frequency.setTargetAtTime(freq * VOICE1_FM_MAP[p.voice1.engine].ratio, t, glideSec);
      existing.sub.frequency.setTargetAtTime(freq * 0.5, t, glideSec);
      existing.freq = freq;
      const modBoost = p.keyboard.pressTarget === 'FM' ? 0.5 + pressExpr : 1;
      existing.modGain.gain.setTargetAtTime(existing.baseModDepth * modBoost, t, 0.04);
      const cutBoost = p.keyboard.pressTarget === 'TIMBRE' ? 0.5 + pressExpr : 1;
      existing.filter.frequency.setTargetAtTime(Math.min(18000, freq * 3.8 * cutBoost), t, 0.04);
      return;
    }

    // Voice stealing for 16-voice polyphony
    if (this.activeVoices.size >= MAX_POLYPHONY) {
      const oldestKey = this.activeVoices.keys().next().value;
      if (oldestKey) this.noteOff(oldestKey, true);
    }

    const ctx = this.ctx;
    const t = ctx.currentTime;
    const spec = VOICE1_FM_MAP[p.voice1.engine];

    const carrier = ctx.createOscillator();
    carrier.type = spec.carrier;
    carrier.frequency.setValueAtTime(freq, t);
    carrier.detune.setValueAtTime((Math.random() - 0.5) * p.voice1.unison * 16, t);

    const mod = ctx.createOscillator();
    mod.type = spec.mod;
    mod.frequency.setValueAtTime(freq * spec.ratio, t);

    const modGain = ctx.createGain();
    const baseModDepth = freq * spec.index * (0.15 + p.voice1.shape * 1.45);
    modGain.gain.setValueAtTime(baseModDepth * (0.5 + pressExpr * 0.8), t);
    modGain.gain.exponentialRampToValueAtTime(Math.max(1, baseModDepth * 0.45), t + 0.65);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq * 0.5, t);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(p.voice1.sub * 0.35, t);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(18000, Math.max(240, freq * spec.filterMult * (0.28 + p.voice1.tone * 1.65))), t);
    filter.Q.setValueAtTime(1.4 + pressExpr * 2.2, t);

    const env = ctx.createGain();
    const attack = 0.006 + p.voice1.attack * 1.25;
    const peak = Math.max(0.08, Math.min(0.42, velocity * 0.28));
    env.gain.setValueAtTime(0.0001, t);
    if (p.keyboard.autoPress === 'RISE') {
      env.gain.linearRampToValueAtTime(peak, t + Math.max(0.25, attack * 1.4));
    } else if (p.keyboard.autoPress === 'ARCH') {
      env.gain.linearRampToValueAtTime(peak, t + attack * 0.8 + 0.08);
      env.gain.exponentialRampToValueAtTime(peak * 0.42, t + attack + 0.85);
    } else {
      env.gain.linearRampToValueAtTime(peak, t + attack);
    }

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(env);
    env.connect(this.voiceBus);

    carrier.start(t);
    mod.start(t);
    sub.start(t);

    this.liveFmEnergy = Math.min(1, this.liveFmEnergy + 0.35 + p.voice1.shape * 0.55);

    this.activeVoices.set(id, {
      id,
      carrier,
      mod,
      modGain,
      sub,
      subGain,
      filter,
      env,
      startedAt: t,
      freq,
      baseModDepth,
      autoPress: p.keyboard.autoPress !== 'OFF',
    });

    if (p.keyboard.hold) {
      this.latchedIds.add(id);
    }
    this.heldFreqs.push(id);
  }

  public slideNote(id: string, continuousSemitones: number, pressExpr = 0.5): void {
    const voice = this.activeVoices.get(id);
    if (!voice || !this.ctx || !this.patch) return;
    const p = this.patch;
    const octaveOffset = p.voice1.octave === 16 ? -1 : p.voice1.octave === 4 ? 1 : 0;
    const resolved = resolveMicrotonalPitch(
      continuousSemitones,
      p.keyboard.rootNote,
      p.keyboard.octave + octaveOffset,
      p.scaleId,
      p.customEdo,
      p.keyboard.lockKey,
      p.keyboard.microtone,
    );
    const freq = resolved.freq * Math.pow(2, (p.keyboard.pitchStrip * 2) / 12);
    const t = this.ctx.currentTime;
    voice.carrier.frequency.setTargetAtTime(freq, t, 0.015 + p.voice1.glide * 0.12);
    voice.mod.frequency.setTargetAtTime(freq * VOICE1_FM_MAP[p.voice1.engine].ratio, t, 0.015 + p.voice1.glide * 0.12);
    voice.sub.frequency.setTargetAtTime(freq * 0.5, t, 0.015 + p.voice1.glide * 0.12);
    voice.freq = freq;
    voice.modGain.gain.setTargetAtTime(voice.baseModDepth * (0.4 + pressExpr * 1.1), t, 0.03);
    this.lastFreq = freq;
    this.lastCents = resolved.centsOffset;
    this.lastNoteLabel = resolved.noteLabel;
    this.liveFmEnergy = Math.min(1, this.liveFmEnergy + 0.14);
  }

  public noteOff(id: string, force = false): void {
    if (!force && this.patch?.keyboard.hold && this.latchedIds.has(id)) return;
    const voice = this.activeVoices.get(id);
    if (!voice || !this.ctx) return;

    this.activeVoices.delete(id);
    this.latchedIds.delete(id);
    this.heldFreqs = this.heldFreqs.filter((x) => x !== id);

    const t = this.ctx.currentTime;
    const rel = force ? 0.08 : 0.08 + (this.patch?.voice1.release ?? 0.4) * 2.8;
    voice.env.gain.cancelScheduledValues(t);
    voice.env.gain.setValueAtTime(Math.max(0.0001, voice.env.gain.value), t);
    voice.env.gain.exponentialRampToValueAtTime(0.0001, t + rel);

    const stopAt = t + rel + 0.06;
    try {
      voice.carrier.stop(stopAt);
      voice.mod.stop(stopAt);
      voice.sub.stop(stopAt);
    } catch {
      // already stopped
    }
    window.setTimeout(() => {
      voice.carrier.disconnect();
      voice.mod.disconnect();
      voice.sub.disconnect();
      voice.filter.disconnect();
      voice.env.disconnect();
    }, (rel + 0.12) * 1000);
  }

  public releaseAllVoices(force = true): void {
    Array.from(this.activeVoices.keys()).forEach((id) => this.noteOff(id, force));
    this.latchedIds.clear();
  }

  public triggerQuickChord(): void {
    if (!this.patch) return;
    const degrees = [0, 2, 4, 6];
    degrees.forEach((deg, idx) => {
      const id = `chord-${idx}-${Date.now()}`;
      this.noteOn(id, deg * 2, 0.72, 0.65);
      window.setTimeout(() => this.noteOff(id, true), 1800 + idx * 140);
    });
  }

  private triggerSparklePing(): void {
    if (!this.ctx || !this.atmoBus || !this.patch?.atmosphere.enabled) return;
    const tex = this.patch.atmosphere.texture;
    if (!['Harmonic Sparkles', 'Wind Chimes', 'Temple Bells', 'Ice Glass', 'Shimmer Mist'].includes(tex)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const deg = Math.floor(Math.random() * 10);
    const freq = getScaleDegreeFreq(
      this.patch.keyboard.rootNote,
      this.patch.keyboard.octave + 2,
      this.patch.scaleId,
      this.patch.customEdo,
      deg,
    );
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.09 * this.patch.atmosphere.level, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    osc.connect(g);
    g.connect(this.atmoBus);
    osc.start(t);
    osc.stop(t + 1.85);
  }

  private startLoop(): void {
    if (this.tickTimer !== null) window.clearInterval(this.tickTimer);
    const stepMs = 45;
    this.tickTimer = window.setInterval(() => {
      if (!this.running || !this.ctx || !this.patch) return;
      const p = this.patch;
      const elapsed = this.ctx.currentTime - this.startTimeSec;

      // Update spatial orbiter pan positions for all 5 stems
      if (p.orbiter.enabled) {
        const coords = computeOrbiterCoords(
          p.orbiter.mode,
          elapsed,
          p.orbiter.depth,
          p.orbiter.rate,
          p.orbiter.air3d,
          p.orbiter.manualPositions,
        );
        const t = this.ctx.currentTime;
        this.clusters[0]?.panner.pan.setTargetAtTime(coords.cluster1.x * 0.9, t, 0.06);
        this.clusters[1]?.panner.pan.setTargetAtTime(coords.cluster2.x * 0.9, t, 0.06);
        this.clusters[2]?.panner.pan.setTargetAtTime(coords.cluster3.x * 0.9, t, 0.06);
        this.voicePanner?.pan.setTargetAtTime(coords.voice1.x * 0.85, t, 0.06);
        this.atmoPanner?.pan.setTargetAtTime(coords.atmosphere.x * 0.95, t, 0.06);
      }

      // Auto-harmonizer 4-chord progression
      if (p.harmonize) {
        this.chordAccumMs += stepMs;
        const barMs = (60000 / Math.max(40, p.bpm)) * 8;
        if (this.chordAccumMs >= barMs) {
          this.chordAccumMs = 0;
          this.chordIndex = (this.chordIndex + 1) % 4;
          this.applyPatch(p);
        }
      }

      // Scale-locked 8-stage arpeggiator
      if (p.arp.enabled) {
        this.arpAccumMs += stepMs;
        const periodMs = p.arp.sync
          ? (60000 / Math.max(40, p.bpm)) * (p.arp.rate > 0.65 ? 0.25 : p.arp.rate > 0.35 ? 0.5 : 1)
          : 120 + (1 - p.arp.rate) * 680;
        if (this.arpAccumMs >= periodMs) {
          this.arpAccumMs = 0;
          const stages = Math.max(2, Math.min(8, p.arp.stages));
          if (p.arp.pattern === 'REV') {
            this.arpStep = (this.arpStep - 1 + stages) % stages;
          } else if (p.arp.pattern === 'RND') {
            this.arpStep = Math.floor(Math.random() * stages);
          } else {
            this.arpStep = (this.arpStep + 1) % stages;
          }

          const val = p.arp.steps[this.arpStep] ?? 0.5;
          if (val > 0.08 && (p.arp.target === 'VOICE 1 ARP' || p.arp.target === 'BOTH')) {
            const semitones = Math.round(val * 14) + p.arp.octaveRange * 12;
            const id = `arp-${this.arpStep}`;
            this.noteOn(id, semitones, 0.35 + val * 0.5 * p.arp.level, val);
            const dur = Math.max(120, periodMs * (0.65 + p.arp.slew * 1.1));
            window.setTimeout(() => this.noteOff(id, true), dur);
          }
        }
      }

      // Autonomous Living Perform mode
      if (p.perform) {
        this.performAccumMs += stepMs;
        if (this.performAccumMs >= 1450 + Math.random() * 1400) {
          this.performAccumMs = 0;
          const semi = Math.floor(Math.random() * 19);
          const id = `perf-${Date.now()}`;
          this.noteOn(id, semi, 0.45 + Math.random() * 0.35, 0.35 + Math.random() * 0.55);
          window.setTimeout(() => this.slideNote(id, semi + (Math.random() > 0.5 ? 2 : -1), 0.72), 620);
          window.setTimeout(() => this.noteOff(id, true), 1900 + Math.random() * 900);
        }
      }

      // Tonal atmosphere sparkles/chimes
      this.sparkleAccumMs += stepMs;
      if (this.sparkleAccumMs >= 680 + (1 - p.atmosphere.motion) * 1400) {
        this.sparkleAccumMs = 0;
        this.triggerSparklePing();
      }

      // Update recording elapsed timer
      if (this.isRecording && this.onRecordUpdate) {
        this.onRecordUpdate({
          recording: true,
          elapsedSec: (performance.now() - this.recStartMs) / 1000,
          hasTake: Object.keys(this.recordedBlobs).length > 0,
        });
      }
    }, stepMs);
  }

  private rms(node: AnalyserNode | null, buf: Float32Array): number {
    if (!node) return 0;
    node.getFloatTimeDomainData(buf as Float32Array<ArrayBuffer>);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    return Math.min(1, Math.sqrt(sum / buf.length) * 3.1);
  }

  public getTelemetry(): AudioTelemetry {
    const p = this.patch;
    const elapsed = this.ctx ? this.ctx.currentTime - this.startTimeSec : performance.now() / 1000;
    const stemCoords = p
      ? computeOrbiterCoords(
          p.orbiter.mode,
          elapsed,
          p.orbiter.depth,
          p.orbiter.rate,
          p.orbiter.air3d,
          p.orbiter.manualPositions,
        )
      : {
          cluster1: { x: -0.4, y: 0.2, z: 0 },
          cluster2: { x: 0.4, y: -0.1, z: 0.2 },
          cluster3: { x: 0, y: 0.5, z: -0.2 },
          voice1: { x: 0.1, y: 0, z: 0.4 },
          atmosphere: { x: -0.2, y: -0.4, z: -0.1 },
        };

    let bass = 0;
    let mid = 0;
    let high = 0;

    if (this.running && this.analyserMain) {
      this.analyserMain.getByteFrequencyData(this.freqBuf);
      this.analyserMain.getByteTimeDomainData(this.waveBuf);
      for (let i = 0; i < 64; i++) {
        // Log-ish mapping across FFT bins
        const bin = Math.min(this.freqBuf.length - 1, Math.floor(Math.pow(i / 63, 1.55) * 180));
        this.spectrumOut[i] = this.freqBuf[bin] / 255;
        this.waveformOut[i] = (this.waveBuf[i * 4] - 128) / 128;
      }
      for (let i = 0; i < 10; i++) bass += this.spectrumOut[i];
      for (let i = 10; i < 32; i++) mid += this.spectrumOut[i];
      for (let i = 32; i < 64; i++) high += this.spectrumOut[i];
      bass = Math.min(1, bass / 8);
      mid = Math.min(1, mid / 18);
      high = Math.min(1, high / 24);
    } else {
      // Subtle ambient breathing curve when paused so 3D stage stays alive & sculpted
      for (let i = 0; i < 64; i++) {
        const wave = 0.08 + 0.07 * Math.sin(elapsed * 1.1 + i * 0.24) + 0.04 * Math.cos(elapsed * 0.7 - i * 0.11);
        this.spectrumOut[i] = Math.max(0.02, wave * (1 - i / 95));
        this.waveformOut[i] = Math.sin(elapsed * 2.5 + i * 0.35) * 0.06;
      }
      bass = 0.16;
      mid = 0.12;
      high = 0.09;
    }

    this.liveFmEnergy = Math.max(mid * 0.35, this.liveFmEnergy * 0.93);

    return {
      activeVoices: this.activeVoices.size + (p?.clusters.filter((c) => c.enabled).length ?? 0) * 6,
      meterL: this.running ? this.rms(this.analyserL, this.bufL) : 0,
      meterR: this.running ? this.rms(this.analyserR, this.bufR) : 0,
      fmIndex: this.liveFmEnergy,
      bassEnergy: bass,
      midEnergy: mid,
      highEnergy: high,
      spectrum: this.spectrumOut,
      waveform: this.waveformOut,
      stemLevels: {
        cluster1: this.running ? this.rms(this.clusters[0]?.analyser ?? null, this.clusters[0]?.meterBuf ?? this.bufL) : 0,
        cluster2: this.running ? this.rms(this.clusters[1]?.analyser ?? null, this.clusters[1]?.meterBuf ?? this.bufL) : 0,
        cluster3: this.running ? this.rms(this.clusters[2]?.analyser ?? null, this.clusters[2]?.meterBuf ?? this.bufL) : 0,
        voice1: this.running ? this.rms(this.voiceAnalyser, this.voiceMeterBuf) : 0,
        atmosphere: this.running ? this.rms(this.atmoAnalyser, this.atmoMeterBuf) : 0,
      },
      stemCoords,
      arpStep: this.arpStep,
      lastFreq: this.lastFreq,
      lastCents: this.lastCents,
      lastNoteLabel: this.lastNoteLabel,
      chordIndex: this.chordIndex,
    };
  }

  // Real-time 24-bit WAV Recording for Master + all 5 Stems simultaneously
  public startRecording(): void {
    if (!this.ctx || !this.running) return;
    if (this.isRecording) return;

    this.recordedBlobs = {};
    this.recorders.clear();
    const ctx = this.ctx;
    const sources: Array<['master' | StemId, AudioNode | null]> = [
      ['master', this.analyserMain],
      ['cluster1', this.clusters[0]?.analyser ?? null],
      ['cluster2', this.clusters[1]?.analyser ?? null],
      ['cluster3', this.clusters[2]?.analyser ?? null],
      ['voice1', this.voiceAnalyser],
      ['atmosphere', this.atmoAnalyser],
    ];

    for (const [id, srcNode] of sources) {
      if (!srcNode) continue;
      const proc = ctx.createScriptProcessor(4096, 2, 2);
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;
      const leftChunks: Float32Array[] = [];
      const rightChunks: Float32Array[] = [];

      proc.onaudioprocess = (ev) => {
        if (!this.isRecording) return;
        leftChunks.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
        rightChunks.push(new Float32Array(ev.inputBuffer.getChannelData(1)));
      };

      srcNode.connect(proc);
      proc.connect(silentGain);
      silentGain.connect(ctx.destination);
      this.recorders.set(id, { leftChunks, rightChunks, processor: proc, gain: silentGain });
    }

    this.isRecording = true;
    this.recStartMs = performance.now();
    this.onRecordUpdate?.({ recording: true, elapsedSec: 0, hasTake: false });
  }

  public stopRecording(): Array<'master' | StemId> {
    if (!this.ctx || !this.isRecording) return [];
    this.isRecording = false;
    const sr = this.ctx.sampleRate;

    const ready: Array<'master' | StemId> = [];
    this.recorders.forEach((rec, id) => {
      rec.processor.disconnect();
      rec.gain.disconnect();
      const totalLen = rec.leftChunks.reduce((acc, c) => acc + c.length, 0);
      if (totalLen === 0) return;
      const left = new Float32Array(totalLen);
      const right = new Float32Array(totalLen);
      let off = 0;
      for (let i = 0; i < rec.leftChunks.length; i++) {
        left.set(rec.leftChunks[i], off);
        right.set(rec.rightChunks[i], off);
        off += rec.leftChunks[i].length;
      }
      this.recordedBlobs[id] = encodeWav24Bit(left, right, sr);
      ready.push(id);
    });
    this.recorders.clear();

    const elapsedSec = (performance.now() - this.recStartMs) / 1000;
    this.onRecordUpdate?.({ recording: false, elapsedSec, hasTake: ready.length > 0 });
    return ready;
  }

  public getRecordedWav(id: 'master' | StemId): ArrayBuffer | null {
    return this.recordedBlobs[id] ?? null;
  }

  public getAvailableStems(): Array<'master' | StemId> {
    return Object.keys(this.recordedBlobs) as Array<'master' | StemId>;
  }

  public getRecordingState(): boolean {
    return this.isRecording;
  }
}
