/**
 * A soft click when a move lands (M2.5): off by default, switched on on the
 * lab page, remembered in the browser. Made by the browser itself (a short
 * burst of filtered noise), so there is no sound file to load.
 */
import { browserStorage, type KeyValueStorage } from '../storage/localStorageStore';

export const SOUND_KEY = 'cubecode.handmode.click.v1';

export function loadClick(storage: KeyValueStorage | null = browserStorage()): boolean {
  try {
    return storage?.getItem(SOUND_KEY) === 'on';
  } catch {
    return false;
  }
}

export function saveClick(on: boolean, storage: KeyValueStorage | null = browserStorage()): void {
  try {
    storage?.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // Kept for this visit only.
  }
}

type AudioContextClass = typeof AudioContext;

/** Plays the click; the audio is set up the first time, which browsers allow only after a click or a key. */
export class Clicker {
  private context: AudioContext | null = null;
  private noise: AudioBuffer | null = null;

  /** Make the audio ready (call from a click, such as switching the sound on). */
  prepare(): void {
    if (this.context) {
      void this.context.resume();
      return;
    }
    const Context = (window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext) as AudioContextClass | undefined;
    if (!Context) return;
    this.context = new Context();
    const length = Math.round(this.context.sampleRate * 0.03);
    this.noise = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }

  /** A short, soft click. */
  click(): void {
    const context = this.context;
    if (!context || !this.noise || context.state !== 'running') return;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2200;
    filter.Q.value = 1.2;
    const gain = context.createGain();
    gain.gain.value = 0.35;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
  }

  close(): void {
    void this.context?.close();
    this.context = null;
  }
}
