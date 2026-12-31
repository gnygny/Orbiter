import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_SCALES = [
  'maqam-bayati', 'maqam-rast', 'maqam-hijaz', 'maqam-saba', 'maqam-nahawand', 'maqam-kurd',
  'just-intonation', 'just-minor', 'pythagorean', 'harmonic-series', 'meantone',
  'hirajoshi', 'insen', 'iwato', 'slendro', 'pelog', 'raga-bhairav',
  'dorian', 'lydian', 'phrygian-dom', 'whole-tone', '12-tet', '17-edo',
];

const ALLOWED_CLUSTER_ENGINES = [
  'Analog Drone', 'Singing Bowl', 'Pipe Organ', 'Tape Strings', 'Vocal Choir',
  'Reed Harmonium', 'Hollow Flute', 'Bowed Glass', 'Tape Haze', 'Sub Pulse',
];

const ALLOWED_VOICE1_ENGINES = [
  'Felt Piano', 'Glass Bell', 'Bowed Cello', 'Breath Flute', 'Plucked Harp', 'Nylon Koto',
  'Tape Kalimba', 'Pump Organ', 'Wood Marimba', 'Music Box', 'Crystal Pad', 'FM Brass',
  'Steel Tongue', 'Soft Rhodes', 'Analog Lead', 'Sitar Drone',
];

const ALLOWED_TEXTURES = [
  'Velvet Static', 'Shimmer Mist', 'Night Rain', 'Vinyl Crackle', 'Harmonic Sparkles',
  'Wind Chimes', 'Warm Tape', 'Cathedral Air', 'Sub Rumble', 'Ice Glass',
  'Ocean Surf', 'Temple Bells', 'Desert Dust', 'Aurora Hum', 'Forest Dusk', 'Cosmic Drift',
];

const ALLOWED_ORBITERS = ['Spiral', '3D Orbit', 'Pendulum', 'Breathe', 'Drift', 'Scatter'];

app.post('/api/generate-preset', async (req, res) => {
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt || prompt.length < 3) {
    res.status(400).json({ error: 'Please describe the sound you want to design.' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'AI sound generator is not configured with a Gemini API key yet.' });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are a master acoustic synthesizer sound designer for Monk, a microtonal ambient machine with 3 harmonic drone clusters, an expressive FM Voice 1, a tonal Atmosphere bed, dual filters, a 16x16 spatial orbiter, and 4 FX slots (chorus, delay, cloud, reverb). Return a JSON patch recipe matching the user prompt mood.',
      input: `Design a Monk ambient synthesizer preset for: "${prompt.slice(0, 400)}"`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Evocative 2-3 word preset name' },
            description: { type: 'string', description: 'One concise evocative sentence describing the patch' },
            scaleId: { type: 'string', enum: ALLOWED_SCALES },
            rootNote: { type: 'integer', minimum: 0, maximum: 11 },
            bpm: { type: 'integer', minimum: 48, maximum: 136 },
            orbiterMode: { type: 'string', enum: ALLOWED_ORBITERS },
            cluster1Engine: { type: 'string', enum: ALLOWED_CLUSTER_ENGINES },
            cluster2Engine: { type: 'string', enum: ALLOWED_CLUSTER_ENGINES },
            cluster3Engine: { type: 'string', enum: ALLOWED_CLUSTER_ENGINES },
            voice1Engine: { type: 'string', enum: ALLOWED_VOICE1_ENGINES },
            voice1Shape: { type: 'number', minimum: 0, maximum: 1 },
            voice1Tone: { type: 'number', minimum: 0, maximum: 1 },
            voice1Attack: { type: 'number', minimum: 0, maximum: 1 },
            voice1Release: { type: 'number', minimum: 0, maximum: 1 },
            atmosphereTexture: { type: 'string', enum: ALLOWED_TEXTURES },
            atmosphereLevel: { type: 'number', minimum: 0, maximum: 1 },
            filterCut: { type: 'number', minimum: 0.15, maximum: 0.95 },
            filterRes: { type: 'number', minimum: 0.05, maximum: 0.7 },
            shimmerMix: { type: 'number', minimum: 0, maximum: 0.9 },
            reverbMix: { type: 'number', minimum: 0.1, maximum: 0.95 },
            delayMix: { type: 'number', minimum: 0, maximum: 0.75 },
            arpEnabled: { type: 'boolean' },
            harmonize: { type: 'boolean' },
          },
          required: [
            'name', 'description', 'scaleId', 'rootNote', 'bpm', 'orbiterMode',
            'cluster1Engine', 'cluster2Engine', 'cluster3Engine', 'voice1Engine',
            'voice1Shape', 'voice1Tone', 'voice1Attack', 'voice1Release',
            'atmosphereTexture', 'atmosphereLevel', 'filterCut', 'filterRes',
            'shimmerMix', 'reverbMix', 'delayMix', 'arpEnabled', 'harmonize',
          ],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'The model returned an empty preset recipe. Please try again.' });
      return;
    }
    const recipe = JSON.parse(raw);
    res.json({ recipe });
  } catch (err) {
    console.error('Gemini preset generation error:', err);
    const message = err instanceof Error ? err.message : 'Unable to generate sound preset right now.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Monk Studio server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
