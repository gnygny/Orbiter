import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEdoScale,
  getClusterFrequencies,
  midiToHz,
  resolveMicrotonalPitch,
  SCALES,
} from './scales';
import {
  computeOrbiterCoords,
  createDefaultFxChain,
  FACTORY_PRESETS,
  INITIAL_PRESET,
  mutatePatch,
  reorderFxChain,
} from './presets';
import { encodeWav24Bit, safeFilename } from './wavEncoder';
import { PRESET_CATEGORIES } from './types';

test('contains 250 unique factory presets across all 6 categories', () => {
  assert.equal(FACTORY_PRESETS.length, 250);
  const ids = new Set(FACTORY_PRESETS.map((p) => p.id));
  const names = new Set(FACTORY_PRESETS.map((p) => p.name));
  assert.equal(ids.size, 250, 'All preset IDs must be unique');
  assert.equal(names.size, 250, 'All preset names must be unique');

  for (const cat of PRESET_CATEGORIES) {
    const count = FACTORY_PRESETS.filter((p) => p.category === cat).length;
    assert.ok(count >= 40, `Category ${cat} should have at least 40 presets, got ${count}`);
  }
});

test('microtonal scale math resolves pure A440 and Maqam Bayati quarter-tone', () => {
  assert.ok(Math.abs(midiToHz(69) - 440) < 0.001);
  assert.ok(Math.abs(midiToHz(60) - 261.6255) < 0.01);

  const locked = resolveMicrotonalPitch(1.4, 2, 3, 'maqam-bayati', 17, true, true);
  // Maqam Bayati 2nd degree is 150 cents (+50c above Eb)
  assert.equal(Math.abs(locked.centsOffset), 50);

  const edo17 = buildEdoScale(17);
  assert.ok(edo17.length >= 12);
  assert.equal(edo17[0], 0);
  assert.ok(edo17[edo17.length - 1] < 1200);

  const freqs = getClusterFrequencies(2, 2, 0, 'just-intonation', 17, 'FIFTHS', 0);
  assert.equal(freqs.length, 6);
  // Pure fifth ratio 3:2 = 1.4983..1.500 (just intonation 701.96c = 1.5 exactly!)
  assert.ok(Math.abs(freqs[1] / freqs[0] - 1.5) < 0.002);
});

test('all 24 microtonal scales are valid ascending arrays starting at 0', () => {
  assert.ok(SCALES.length >= 24);
  for (const s of SCALES) {
    assert.equal(s.cents[0], 0);
    for (let i = 1; i < s.cents.length; i++) {
      assert.ok(s.cents[i] > s.cents[i - 1], `Scale ${s.id} must be strictly ascending`);
      assert.ok(s.cents[i] < 1200, `Scale ${s.id} cents must stay under 1200`);
    }
  }
});

test('mutatePatch randomizes unlocked sections while preserving locked sections', () => {
  const mutated = mutatePatch(INITIAL_PRESET, 12345, { scale: true, fx: true });
  assert.equal(mutated.scaleId, INITIAL_PRESET.scaleId);
  assert.equal(mutated.bpm, INITIAL_PRESET.bpm);
  assert.deepEqual(mutated.fxChain, INITIAL_PRESET.fxChain);
  assert.notEqual(mutated.name, INITIAL_PRESET.name);
});

test('reorderFxChain moves slots cleanly without losing items', () => {
  const fx = createDefaultFxChain();
  const reordered = reorderFxChain(fx, 0, 3);
  assert.equal(reordered.length, 4);
  assert.equal(reordered[3].id, 'chorus');
  assert.equal(reordered[0].id, 'delay');
});

test('computeOrbiterCoords keeps all 5 stems bounded inside [-1, 1]', () => {
  const coords = computeOrbiterCoords(
    '3D Orbit',
    4.2,
    0.85,
    0.5,
    0.75,
    INITIAL_PRESET.orbiter.manualPositions,
  );
  for (const key of Object.keys(coords) as (keyof typeof coords)[]) {
    const p = coords[key];
    assert.ok(p.x >= -1 && p.x <= 1);
    assert.ok(p.y >= -1 && p.y <= 1);
    assert.ok(p.z >= -1 && p.z <= 1);
  }
});

test('encodeWav24Bit produces valid RIFF/WAVE 24-bit PCM header and byte size', () => {
  const sr = 44100;
  const frames = 256;
  const left = new Float32Array(frames).fill(0.25);
  const right = new Float32Array(frames).fill(-0.25);
  const buf = encodeWav24Bit(left, right, sr);
  assert.equal(buf.byteLength, 44 + frames * 2 * 3);

  const view = new DataView(buf);
  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  assert.equal(riff, 'RIFF');
  assert.equal(wave, 'WAVE');
  assert.equal(view.getUint32(24, true), sr);
  assert.equal(view.getUint16(34, true), 24);
  assert.equal(safeFilename('Solstice Cathedral #1!'), 'solstice-cathedral-1');
});
