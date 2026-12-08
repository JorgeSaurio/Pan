import type { SoundName } from '../core/types';

/**
 * Audio sintetizado con Web Audio: sin archivos externos, sonidos suaves y de volumen bajo.
 * El contexto se crea tras una interacción del usuario (requisito de los navegadores).
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: ReturnType<typeof setTimeout> | null = null;
  private nextNoteTime = 0;
  private noteIndex = 0;
  private musicVolume = 0.3;
  private sfxVolume = 0.6;
  private muted = false;

  /** Melodía tranquila en escala pentatónica (frecuencias en Hz; 0 = silencio). */
  private static readonly MELODY = [
    392, 440, 523, 440, 392, 330, 294, 0, 330, 392, 440, 392, 330, 294, 262, 0,
  ];
  private static readonly MAX_GAIN = 0.25;

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.sfxGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain.connect(this.ctx.destination);
    this.musicGain.connect(this.ctx.destination);
    this.applyVolumes();
  }

  setVolumes(music: number, sfx: number, muted: boolean): void {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain) return;
    const k = this.muted ? 0 : AudioEngine.MAX_GAIN;
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * k, this.ctx.currentTime, 0.05);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * k * 0.5, this.ctx.currentTime, 0.2);
  }

  private tone(
    freq: number,
    start: number,
    dur: number,
    type: OscillatorType,
    out: GainNode,
    peak = 1,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(peak, start + 0.03);
    env.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(env).connect(out);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  play(name: SoundName): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const out = this.sfxGain;
    switch (name) {
      case 'action':
        this.tone(660, t, 0.15, 'sine', out);
        this.tone(880, t + 0.08, 0.18, 'sine', out, 0.7);
        break;
      case 'lick':
        this.tone(1200, t, 0.08, 'triangle', out, 0.5);
        this.tone(1400, t + 0.1, 0.08, 'triangle', out, 0.5);
        break;
      case 'soft-no':
        this.tone(330, t, 0.25, 'sine', out, 0.6);
        this.tone(294, t + 0.15, 0.3, 'sine', out, 0.5);
        break;
      case 'milestone':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.1, 0.3, 'sine', out, 0.7));
        break;
      case 'yawn':
        this.tone(440, t, 0.6, 'sine', out, 0.4);
        this.tone(330, t + 0.3, 0.6, 'sine', out, 0.3);
        break;
      case 'bark':
        this.tone(520, t, 0.07, 'triangle', out, 0.6);
        this.tone(480, t + 0.12, 0.07, 'triangle', out, 0.5);
        break;
    }
  }

  startMusic(): void {
    if (!this.ctx || this.musicTimer !== null) return;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    const schedule = (): void => {
      if (!this.ctx || !this.musicGain) return;
      while (this.nextNoteTime < this.ctx.currentTime + 0.5) {
        const freq = AudioEngine.MELODY[this.noteIndex % AudioEngine.MELODY.length] ?? 0;
        if (freq > 0) this.tone(freq, this.nextNoteTime, 0.5, 'sine', this.musicGain, 0.6);
        this.nextNoteTime += 0.45;
        this.noteIndex++;
      }
      this.musicTimer = setTimeout(schedule, 200);
    };
    schedule();
  }

  stopMusic(): void {
    if (this.musicTimer !== null) clearTimeout(this.musicTimer);
    this.musicTimer = null;
  }
}
