use nih_plug::prelude::*;
use std::f32::consts::TAU;
use std::num::NonZeroU32;
use std::sync::Arc;

const NUM_VOICES: usize = 16;
const NUM_DRONES: usize = 3;

#[derive(Enum, PartialEq, Eq, Clone, Copy, Debug)]
pub enum MicroScale {
    #[name = "Maqam Bayati"]
    MaqamBayati,
    #[name = "Maqam Hijaz"]
    MaqamHijaz,
    #[name = "Just Intonation"]
    JustIntonation,
    #[name = "Pythagorean"]
    Pythagorean,
    #[name = "Harmonic Series"]
    HarmonicSeries,
    #[name = "Hirajoshi"]
    Hirajoshi,
    #[name = "17-EDO"]
    Edo17,
    #[name = "12-TET"]
    Tet12,
}

impl MicroScale {
    pub fn cents_table(self) -> &'static [f32] {
        match self {
            MicroScale::MaqamBayati => &[0.0, 150.0, 300.0, 500.0, 700.0, 800.0, 1000.0],
            MicroScale::MaqamHijaz => &[0.0, 100.0, 400.0, 500.0, 700.0, 800.0, 1100.0],
            MicroScale::JustIntonation => &[0.0, 111.73, 203.91, 315.64, 386.31, 498.04, 701.96, 813.69, 884.36, 996.09, 1088.27],
            MicroScale::Pythagorean => &[0.0, 90.22, 203.91, 294.13, 407.82, 498.04, 611.73, 701.96, 792.18, 905.87, 996.09, 1109.78],
            MicroScale::HarmonicSeries => &[0.0, 203.91, 386.31, 551.32, 701.96, 840.53, 968.83, 1088.27],
            MicroScale::Hirajoshi => &[0.0, 200.0, 300.0, 700.0, 800.0],
            MicroScale::Edo17 => &[0.0, 70.59, 211.76, 352.94, 494.12, 635.29, 705.88, 847.06, 988.24, 1058.82],
            MicroScale::Tet12 => &[0.0, 100.0, 200.0, 300.0, 400.0, 500.0, 600.0, 700.0, 800.0, 900.0, 1000.0, 1100.0],
        }
    }
}

/// Quantize a MIDI note number to the nearest degree in the active microtonal scale.
pub fn microtonal_midi_to_freq(note: u8, root_semitone: i32, scale: MicroScale) -> f32 {
    let rel = (note as i32 - root_semitone).rem_euclid(12) as f32 * 100.0;
    let octave = (note as i32 - root_semitone).div_euclid(12) as f32;
    let table = scale.cents_table();
    let mut best_cents = 0.0_f32;
    let mut best_diff = f32::MAX;
    for &deg in table {
        let diff = (deg - rel).abs();
        if diff < best_diff {
            best_diff = diff;
            best_cents = deg;
        }
    }
    let midi_float = (root_semitone as f32) + octave * 12.0 + best_cents / 100.0;
    440.0 * 2.0_f32.powf((midi_float - 69.0) / 12.0)
}

#[derive(Params)]
pub struct MonkParams {
    #[id = "master"]
    pub master: FloatParam,
    #[id = "scale"]
    pub scale: EnumParam<MicroScale>,
    #[id = "root"]
    pub root_note: IntParam,
    #[id = "drone_lvl"]
    pub drone_level: FloatParam,
    #[id = "drone_detune"]
    pub drone_detune: FloatParam,
    #[id = "voice_lvl"]
    pub voice_level: FloatParam,
    #[id = "fm_index"]
    pub fm_index: FloatParam,
    #[id = "fm_ratio"]
    pub fm_ratio: FloatParam,
    #[id = "attack"]
    pub attack: FloatParam,
    #[id = "release"]
    pub release: FloatParam,
    #[id = "cutoff"]
    pub filter_cutoff: FloatParam,
    #[id = "res"]
    pub filter_res: FloatParam,
    #[id = "orb_depth"]
    pub orbiter_depth: FloatParam,
    #[id = "orb_rate"]
    pub orbiter_rate: FloatParam,
    #[id = "rev_mix"]
    pub reverb_mix: FloatParam,
    #[id = "rev_decay"]
    pub reverb_decay: FloatParam,
}

impl Default for MonkParams {
    fn default() -> Self {
        Self {
            master: FloatParam::new("Master", 0.72, FloatRange::Linear { min: 0.0, max: 1.0 })
                .with_smoother(SmoothingStyle::Linear(12.0))
                .with_unit("%")
                .with_value_to_string(formatters::v2s_f32_percentage(0)),
            scale: EnumParam::new("Microtonal Scale", MicroScale::MaqamBayati),
            root_note: IntParam::new("Root Note", 7, IntRange::Linear { min: 0, max: 11 }),
            drone_level: FloatParam::new("Drone Level", 0.34, FloatRange::Linear { min: 0.0, max: 1.0 })
                .with_smoother(SmoothingStyle::Linear(20.0))
                .with_value_to_string(formatters::v2s_f32_percentage(0)),
            drone_detune: FloatParam::new("Drone Detune", 0.28, FloatRange::Linear { min: 0.0, max: 1.0 })
                .with_value_to_string(formatters::v2s_f32_percentage(0)),
            voice_level: FloatParam::new("Voice 1 Level", 0.7, FloatRange::Linear { min: 0.0, max: 1.0 })
                .with_smoother(SmoothingStyle::Linear(10.0))
                .with_value_to_string(formatters::v2s_f32_percentage(0)),
            fm_index: FloatParam::new("FM Index", 1.8, FloatRange::Skewed { min: 0.0, max: 8.0, factor: 0.5 }),
            fm_ratio: FloatParam::new("FM Ratio", 2.0, FloatRange::Linear { min: 0.5, max: 6.0 }),
            attack: FloatParam::new("Attack", 0.08, FloatRange::Skewed { min: 0.004, max: 2.5, factor: 0.35 })
                .with_unit(" s"),
            release: FloatParam::new("Release", 1.4, FloatRange::Skewed { min: 0.05, max: 6.0, factor: 0.35 })
                .with_unit(" s"),
            filter_cutoff: FloatParam::new("Filter Cutoff", 2600.0, FloatRange::Skewed { min: 120.0, max: 16000.0, factor: 0.3 })
                .with_unit(" Hz"),
            filter_res: FloatParam::new("Resonance", 0.22, FloatRange::Linear { min: 0.0, max: 0.9 }),
            orbiter_depth: FloatParam::new("Orbiter Depth", 0.65, FloatRange::Linear { min: 0.0, max: 1.0 }),
            orbiter_rate: FloatParam::new("Orbiter Rate", 0.16, FloatRange::Skewed { min: 0.02, max: 2.0, factor: 0.4 })
                .with_unit(" Hz"),
            reverb_mix: FloatParam::new("Reverb Mix", 0.42, FloatRange::Linear { min: 0.0, max: 1.0 })
                .with_value_to_string(formatters::v2s_f32_percentage(0)),
            reverb_decay: FloatParam::new("Reverb Decay", 0.78, FloatRange::Linear { min: 0.15, max: 0.94 }),
        }
    }
}

#[derive(Clone, Copy)]
struct Voice {
    active: bool,
    releasing: bool,
    note: u8,
    channel: u8,
    velocity: f32,
    freq: f32,
    env: f32,
    carrier_phase: f32,
    mod_phase: f32,
    age: u64,
}

impl Default for Voice {
    fn default() -> Self {
        Self {
            active: false,
            releasing: false,
            note: 0,
            channel: 0,
            velocity: 0.0,
            freq: 220.0,
            env: 0.0,
            carrier_phase: 0.0,
            mod_phase: 0.0,
            age: 0,
        }
    }
}

struct DelayLine {
    buf: Vec<f32>,
    idx: usize,
    lp: f32,
}

impl DelayLine {
    fn new(len: usize) -> Self {
        Self { buf: vec![0.0; len.max(16)], idx: 0, lp: 0.0 }
    }

    fn process(&mut self, input: f32, feedback: f32, damp: f32) -> f32 {
        let out = self.buf[self.idx];
        self.lp = self.lp * damp + out * (1.0 - damp);
        self.buf[self.idx] = (input + self.lp * feedback).clamp(-2.0, 2.0);
        self.idx += 1;
        if self.idx >= self.buf.len() {
            self.idx = 0;
        }
        out
    }

    fn reset(&mut self) {
        self.buf.fill(0.0);
        self.idx = 0;
        self.lp = 0.0;
    }
}

pub struct MonkVst3 {
    params: Arc<MonkParams>,
    sample_rate: f32,
    voices: [Voice; NUM_VOICES],
    drone_phases: [f32; NUM_DRONES],
    orbiter_phase: f32,
    voice_counter: u64,
    lp_l: f32,
    lp_r: f32,
    band_l: f32,
    band_r: f32,
    reverb_lines: [DelayLine; 4],
}

impl Default for MonkVst3 {
    fn default() -> Self {
        Self {
            params: Arc::new(MonkParams::default()),
            sample_rate: 48_000.0,
            voices: [Voice::default(); NUM_VOICES],
            drone_phases: [0.0; NUM_DRONES],
            orbiter_phase: 0.0,
            voice_counter: 0,
            lp_l: 0.0,
            lp_r: 0.0,
            band_l: 0.0,
            band_r: 0.0,
            reverb_lines: [
                DelayLine::new(1687),
                DelayLine::new(2251),
                DelayLine::new(2909),
                DelayLine::new(3677),
            ],
        }
    }
}

impl MonkVst3 {
    fn allocate_voice(&mut self, note: u8, channel: u8, velocity: f32, freq: f32) {
        let mut target_idx = 0;
        let mut found_free = false;
        let mut oldest_age = u64::MAX;

        for (i, v) in self.voices.iter().enumerate() {
            if !v.active {
                target_idx = i;
                found_free = true;
                break;
            }
            if v.age < oldest_age {
                oldest_age = v.age;
                target_idx = i;
            }
        }

        if !found_free {
            // Re-use oldest active voice smoothly
        }

        self.voice_counter = self.voice_counter.wrapping_add(1);
        self.voices[target_idx] = Voice {
            active: true,
            releasing: false,
            note,
            channel,
            velocity,
            freq,
            env: 0.0,
            carrier_phase: 0.0,
            mod_phase: 0.0,
            age: self.voice_counter,
        };
    }

    fn release_voice(&mut self, note: u8, channel: u8) {
        for v in &mut self.voices {
            if v.active && !v.releasing && v.note == note && v.channel == channel {
                v.releasing = true;
            }
        }
    }

    fn svf_lowpass(x: f32, lp: &mut f32, band: &mut f32, f: f32, q_damp: f32) -> f32 {
        let hp = x - *lp - q_damp * *band;
        *band = (*band + f * hp).clamp(-4.0, 4.0);
        *lp = (*lp + f * *band).clamp(-4.0, 4.0);
        *lp
    }
}

impl Plugin for MonkVst3 {
    const NAME: &'static str = "Monk";
    const VENDOR: &'static str = "Monk Audio";
    const URL: &'static str = "https://github.com/monk-audio/monk";
    const EMAIL: &'static str = "hello@monksynth.io";
    const VERSION: &'static str = env!("CARGO_PKG_VERSION");

    const AUDIO_IO_LAYOUTS: &'static [AudioIOLayout] = &[AudioIOLayout {
        main_input_channels: None,
        main_output_channels: NonZeroU32::new(2),
        aux_input_ports: &[],
        aux_output_ports: &[],
    }];

    const MIDI_INPUT: MidiConfig = MidiConfig::Basic;
    const SAMPLE_ACCURATE_AUTOMATION: bool = true;

    type SysExMessage = ();
    type BackgroundTask = ();

    fn params(&self) -> Arc<dyn Params> {
        self.params.clone()
    }

    fn initialize(
        &mut self,
        _audio_io_layout: &AudioIOLayout,
        buffer_config: &BufferConfig,
        _context: &mut impl InitContext<Self>,
    ) -> bool {
        self.sample_rate = buffer_config.sample_rate.max(8_000.0);
        let scale = self.sample_rate / 48_000.0;
        self.reverb_lines = [
            DelayLine::new((1687.0 * scale) as usize),
            DelayLine::new((2251.0 * scale) as usize),
            DelayLine::new((2909.0 * scale) as usize),
            DelayLine::new((3677.0 * scale) as usize),
        ];
        true
    }

    fn reset(&mut self) {
        self.voices = [Voice::default(); NUM_VOICES];
        self.drone_phases = [0.0; NUM_DRONES];
        self.lp_l = 0.0;
        self.lp_r = 0.0;
        self.band_l = 0.0;
        self.band_r = 0.0;
        for line in &mut self.reverb_lines {
            line.reset();
        }
    }

    fn process(
        &mut self,
        buffer: &mut Buffer,
        _aux: &mut AuxiliaryBuffers,
        context: &mut impl ProcessContext<Self>,
    ) -> ProcessStatus {
        let mut next_event = context.next_event();
        let sr = self.sample_rate;
        let inv_sr = 1.0 / sr;

        for (sample_idx, channel_samples) in buffer.iter_samples().enumerate() {
            while let Some(event) = next_event {
                if event.timing() > sample_idx as u32 {
                    break;
                }
                match event {
                    NoteEvent::NoteOn { note, channel, velocity, .. } => {
                        let scale = self.params.scale.value();
                        let root = self.params.root_note.value();
                        let freq = microtonal_midi_to_freq(note, root, scale);
                        self.allocate_voice(note, channel, velocity, freq);
                    }
                    NoteEvent::NoteOff { note, channel, .. } => {
                        self.release_voice(note, channel);
                    }
                    _ => {}
                }
                next_event = context.next_event();
            }

            let master = self.params.master.smoothed.next();
            let drone_lvl = self.params.drone_level.smoothed.next();
            let drone_detune = self.params.drone_detune.value();
            let voice_lvl = self.params.voice_level.smoothed.next();
            let fm_index = self.params.fm_index.value();
            let fm_ratio = self.params.fm_ratio.value();
            let atk = 1.0 / (self.params.attack.value() * sr).max(1.0);
            let rel = 1.0 / (self.params.release.value() * sr).max(1.0);
            let cutoff = self.params.filter_cutoff.value();
            let res = self.params.filter_res.value();
            let orb_depth = self.params.orbiter_depth.value();
            let orb_rate = self.params.orbiter_rate.value();
            let rev_mix = self.params.reverb_mix.value();
            let rev_decay = self.params.reverb_decay.value();
            let root_note = self.params.root_note.value() as f32;
            let root_freq = 440.0 * 2.0_f32.powf(((root_note + 36.0) - 69.0) / 12.0);

            // Spatial orbiter slow L/R motion
            self.orbiter_phase = (self.orbiter_phase + orb_rate * inv_sr) % 1.0;
            let orb_pan = (self.orbiter_phase * TAU).sin() * orb_depth;
            let pan_l = ((1.0 - orb_pan) * 0.5).clamp(0.0, 1.0).sqrt();
            let pan_r = ((1.0 + orb_pan) * 0.5).clamp(0.0, 1.0).sqrt();

            // 3-voice harmonic drone cluster (sub, fifth, octave shimmer)
            let ratios = [1.0, 1.498_307 * (1.0 + drone_detune * 0.008), 2.0 * (1.0 - drone_detune * 0.006)];
            let mut drone_l = 0.0_f32;
            let mut drone_r = 0.0_f32;
            if drone_lvl > 0.0005 {
                for i in 0..NUM_DRONES {
                    self.drone_phases[i] = (self.drone_phases[i] + root_freq * ratios[i] * inv_sr) % 1.0;
                    let s = (self.drone_phases[i] * TAU).sin() * (0.45 / (i as f32 * 0.4 + 1.0));
                    let spread = (i as f32 - 1.0) * 0.45;
                    drone_l += s * (0.7 - spread * 0.5);
                    drone_r += s * (0.7 + spread * 0.5);
                }
                drone_l *= drone_lvl * 0.35;
                drone_r *= drone_lvl * 0.35;
            }

            // 16-voice polyphonic microtonal FM Voice 1
            let mut voice_sum = 0.0_f32;
            for v in &mut self.voices {
                if !v.active {
                    continue;
                }
                if v.releasing {
                    v.env -= rel;
                    if v.env <= 0.0001 {
                        v.active = false;
                        v.env = 0.0;
                        continue;
                    }
                } else {
                    v.env = (v.env + atk).min(1.0);
                }
                v.mod_phase = (v.mod_phase + v.freq * fm_ratio * inv_sr) % 1.0;
                let modulator = (v.mod_phase * TAU).sin() * fm_index * v.env;
                v.carrier_phase = (v.carrier_phase + v.freq * inv_sr) % 1.0;
                let carrier = (v.carrier_phase * TAU + modulator).sin();
                voice_sum += carrier * v.env * v.velocity * 0.28;
            }

            let mix_l = drone_l * pan_l + voice_sum * voice_lvl * (0.5 + 0.5 * pan_r);
            let mix_r = drone_r * pan_r + voice_sum * voice_lvl * (0.5 + 0.5 * pan_l);

            // Stereo resonant filter
            let f = (2.0 * (std::f32::consts::PI * cutoff * inv_sr).sin()).clamp(0.01, 0.85);
            let q_damp = (1.0 - res).clamp(0.08, 1.0);
            let flt_l = Self::svf_lowpass(mix_l, &mut self.lp_l, &mut self.band_l, f, q_damp);
            let flt_r = Self::svf_lowpass(mix_r, &mut self.lp_r, &mut self.band_r, f, q_damp);

            // 4-line stereo ambient reverb tail
            let rev_in = (flt_l + flt_r) * 0.5;
            let r0 = self.reverb_lines[0].process(rev_in, rev_decay * 0.96, 0.38);
            let r1 = self.reverb_lines[1].process(-rev_in * 0.85, rev_decay * 0.92, 0.42);
            let r2 = self.reverb_lines[2].process(r0 * 0.5 + flt_l * 0.4, rev_decay * 0.94, 0.36);
            let r3 = self.reverb_lines[3].process(r1 * 0.5 + flt_r * 0.4, rev_decay * 0.9, 0.44);

            let wet_l = (r0 + r2) * 0.5;
            let wet_r = (r1 + r3) * 0.5;

            let out_l = ((flt_l * (1.0 - rev_mix) + wet_l * rev_mix) * master).tanh();
            let out_r = ((flt_r * (1.0 - rev_mix) + wet_r * rev_mix) * master).tanh();

            let mut ch_iter = channel_samples.into_iter();
            if let Some(s) = ch_iter.next() {
                *s = out_l;
            }
            if let Some(s) = ch_iter.next() {
                *s = out_r;
            }
        }

        ProcessStatus::KeepAlive
    }
}

impl ClapPlugin for MonkVst3 {
    const CLAP_ID: &'static str = "io.monksynth.monk";
    const CLAP_DESCRIPTION: Option<&'static str> = Some("Microtonal ambient synthesizer with harmonic drone clusters, FM voice, and spatial orbiter");
    const CLAP_MANUAL_URL: Option<&'static str> = Some(Self::URL);
    const CLAP_SUPPORT_URL: Option<&'static str> = Some(Self::URL);
    const CLAP_FEATURES: &'static [ClapFeature] = &[
        ClapFeature::Instrument,
        ClapFeature::Synthesizer,
        ClapFeature::Stereo,
    ];
}

impl Vst3Plugin for MonkVst3 {
    const VST3_CLASS_ID: [u8; 16] = *b"MonkMicroAmbSyn!";
    const VST3_SUBCATEGORIES: &'static [Vst3SubCategory] = &[
        Vst3SubCategory::Instrument,
        Vst3SubCategory::Synth,
        Vst3SubCategory::Stereo,
    ];
}

nih_export_clap!(MonkVst3);
nih_export_vst3!(MonkVst3);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn microtonal_pitch_returns_finite_positive_hz() {
        for scale in [
            MicroScale::MaqamBayati,
            MicroScale::MaqamHijaz,
            MicroScale::JustIntonation,
            MicroScale::Hirajoshi,
            MicroScale::Edo17,
            MicroScale::Tet12,
        ] {
            let f = microtonal_midi_to_freq(60, 0, scale);
            assert!(f.is_finite() && f > 50.0 && f < 2000.0);
        }
    }

    #[test]
    fn bayati_neutral_second_differs_from_12tet() {
        let bayati = microtonal_midi_to_freq(62, 0, MicroScale::MaqamBayati);
        let tet = microtonal_midi_to_freq(62, 0, MicroScale::Tet12);
        assert!((bayati - tet).abs() > 1.0);
    }
}
