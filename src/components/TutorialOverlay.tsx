import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

interface TutorialOverlayProps {
  open: boolean;
  onClose: () => void;
  onOpen3D: () => void;
  onTriggerChord: () => void;
}

const STEPS = [
  {
    title: '01. Start Audio & Play the Drone',
    body: 'Press Start Audio in the top right to awaken all three harmonic drone clusters (18 oscillators). Use the Master knob to set your level, or toggle Harmonize for automatic 4-chord progression morphing.',
    actionLabel: 'Audition Chord',
    actionKey: 'chord',
  },
  {
    title: '02. Sculpt the Three Harmonic Clusters',
    body: 'Cluster I, II, and III each hold 6 scale-locked voices across 10 acoustic and analog engines. Drag the vertical faders to balance overtones, click 1–6 to mute individual harmonics, and right-click any rotary knob to attach a custom LFO.',
  },
  {
    title: '03. Move Sound in the 16x16 Orbiter & 3D Stage',
    body: 'Drag directly inside the 16x16 LED matrix to reposition Cluster I–III, Voice 1, and Atmosphere in stereo space, or switch trajectories like Spiral and 3D Orbit. Click 3D Stage to watch FM modulation reshape live 3D geometry with shadows, reflections, and spotlights.',
    actionLabel: 'Open 3D Stage',
    actionKey: '3d',
  },
  {
    title: '04. Slide on the Fretless Microtonal Keybed',
    body: 'Slide horizontally across the bottom capacitive touchplate for seamless microtonal pitch glides, and slide vertically to modulate Timbre, FM depth, or Volume. Shift-click or right-click to pin lingering notes, and click Tune to pick from 24 Maqam, Just Intonation, or custom 5–31 EDO scales.',
  },
  {
    title: '05. Drag-and-Drop FX, Dice & AI Generator',
    body: 'Reorder Vintage Chorus, Tape Echo, Shimmer Cloud, and Cathedral Reverb by dragging slots in Studio FX. Click the Dice icon to mutate unlocked sections into surprising new sounds, browse 250 ready-made presets, or use AI Sound Designer to describe any patch in plain English.',
  },
  {
    title: '06. Record 24-Bit WAV Stems & Connect MIDI',
    body: 'Open Studio Tools to connect your USB/Bluetooth MIDI controller or record your performance directly to lossless 24-bit WAV — saving the Master mix alongside all five isolated stems (Clusters I–III, Voice 1, and Atmosphere).',
  },
];

export function TutorialOverlay({ open, onClose, onOpen3D, onTriggerChord }: TutorialOverlayProps) {
  const [step, setStep] = useState(0);
  if (!open) return null;

  const current = STEPS[step];

  return (
    <div className="fixed inset-x-0 bottom-5 z-50 flex justify-center px-4 pointer-events-none">
      <div
        role="dialog"
        aria-label="Beginner tutorial"
        className="pointer-events-auto w-full max-w-xl p-5 rounded-xl border border-[var(--monk-accent)] bg-[var(--monk-panel)] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--monk-accent)]">
              Interactive Guide · Step {step + 1} of {STEPS.length}
            </div>
            <h3 className="font-display text-base font-semibold text-[var(--monk-text)] mt-1">
              {current.title}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close tutorial"
            onClick={onClose}
            className="p-1 text-[var(--monk-text-muted)] hover:text-[var(--monk-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[var(--monk-text-muted)] mt-2.5">
          {current.body}
        </p>

        <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-[var(--monk-border)]">
          <div className="flex items-center gap-2">
            {current.actionKey === 'chord' && (
              <button
                type="button"
                onClick={onTriggerChord}
                className="px-3 py-1.5 rounded border border-[var(--monk-accent)] text-[11px] font-medium text-[var(--monk-accent)] hover:bg-[var(--monk-accent-soft)]"
              >
                {current.actionLabel}
              </button>
            )}
            {current.actionKey === '3d' && (
              <button
                type="button"
                onClick={() => {
                  onOpen3D();
                  onClose();
                }}
                className="px-3 py-1.5 rounded border border-[var(--monk-accent)] text-[11px] font-medium text-[var(--monk-accent)] hover:bg-[var(--monk-accent-soft)]"
              >
                {current.actionLabel}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded border border-[var(--monk-border-strong)] text-xs text-[var(--monk-text-muted)] hover:text-[var(--monk-text)] disabled:opacity-35"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Back
            </button>
            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="flex items-center gap-1 px-3 py-1.5 rounded bg-[var(--monk-accent)] text-white text-xs font-semibold hover:opacity-90"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded bg-[var(--monk-accent)] text-white text-xs font-semibold hover:opacity-90"
              >
                Start Playing
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
