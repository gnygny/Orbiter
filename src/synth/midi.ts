import type { MidiDeviceInfo } from './types';

export interface MidiCallbacks {
  onNoteOn: (midiNote: number, velocity: number) => void;
  onNoteOff: (midiNote: number) => void;
  onPitchBend: (normalized: number) => void; // -1..1
  onModWheel: (normalized: number) => void; // 0..1
  onAftertouch: (normalized: number) => void; // 0..1
  onDevicesChange: (devices: MidiDeviceInfo[]) => void;
}

export class MonkMidiController {
  private access: MIDIAccess | null = null;
  private selectedInputId: string | 'all' = 'all';
  private callbacks: MidiCallbacks;

  constructor(callbacks: MidiCallbacks) {
    this.callbacks = callbacks;
  }

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  }

  public async connect(): Promise<{ ok: boolean; error?: string; devices: MidiDeviceInfo[] }> {
    if (!this.isSupported()) {
      return { ok: false, error: 'Web MIDI is not supported in this browser. Try Chrome, Edge, or Brave.', devices: [] };
    }
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.access.onstatechange = () => this.bindInputs();
      const devices = this.bindInputs();
      return { ok: true, devices };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'MIDI permission denied.', devices: [] };
    }
  }

  public setSelectedInput(id: string | 'all'): void {
    this.selectedInputId = id;
    this.bindInputs();
  }

  private bindInputs(): MidiDeviceInfo[] {
    if (!this.access) return [];
    const list: MidiDeviceInfo[] = [];
    this.access.inputs.forEach((input) => {
      list.push({
        id: input.id,
        name: input.name || 'MIDI Device',
        manufacturer: input.manufacturer || 'Generic',
      });
      const active = this.selectedInputId === 'all' || input.id === this.selectedInputId;
      input.onmidimessage = active ? (ev) => this.handleMessage(ev) : null;
    });
    this.callbacks.onDevicesChange(list);
    return list;
  }

  private handleMessage(ev: MIDIMessageEvent): void {
    const data = ev.data;
    if (!data || data.length < 2) return;
    const status = data[0] & 0xf0;
    const d1 = data[1];
    const d2 = data[2] ?? 0;

    if (status === 0x90 && d2 > 0) {
      this.callbacks.onNoteOn(d1, d2 / 127);
    } else if (status === 0x80 || (status === 0x90 && d2 === 0)) {
      this.callbacks.onNoteOff(d1);
    } else if (status === 0xe0) {
      const value14 = (d2 << 7) | d1;
      this.callbacks.onPitchBend((value14 - 8192) / 8192);
    } else if (status === 0xb0 && (d1 === 1 || d1 === 74)) {
      this.callbacks.onModWheel(d2 / 127);
    } else if (status === 0xd0) {
      this.callbacks.onAftertouch(d1 / 127);
    }
  }

  public disconnect(): void {
    if (!this.access) return;
    this.access.inputs.forEach((input) => {
      input.onmidimessage = null;
    });
  }
}
