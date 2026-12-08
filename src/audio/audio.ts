import type { SoundName } from '../core/types';
import { BAR_SECONDS, EIGHTH_SECONDS, midiToFrequency, notesForBar, type NoteEvent } from './music';

/**
 * Audio sintetizado con Web Audio: sin archivos externos, sonidos suaves y de volumen bajo.
 * El contexto se crea tras una interacción del usuario (requisito de los navegadores).
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  /** Entrada del bus de música (pasa por filtro y reverberación). */
  private musicBus: GainNode | null = null;
  private musicTimer: ReturnType<typeof setTimeout> | null = null;
  private nextBarTime = 0;
  private bar = 0;
  private musicVolume = 0.3;
  private sfxVolume = 0.6;
  private muted = false;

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
    this.musicBus = this.buildMusicBus(this.ctx, this.musicGain);
    this.applyVolumes();
  }

  /** Filtro cálido + reverberación sintética (ruido con caída exponencial, sin archivos). */
  private buildMusicBus(ctx: AudioContext, out: GainNode): GainNode {
    const input = ctx.createGain();
    const warm = ctx.createBiquadFilter();
    warm.type = 'lowpass';
    warm.frequency.value = 2600;
    warm.Q.value = 0.4;
    const seconds = 2.8;
    const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    for (let ch = 0; ch < impulse.numberOfChannels; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
      }
    }
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    const dry = ctx.createGain();
    dry.gain.value = 0.8;
    input.connect(warm);
    warm.connect(dry).connect(out);
    warm.connect(reverb).connect(wet).connect(out);
    return input;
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

  /** Piano suave: triángulo + armónico en seno, ataque rápido y caída larga. */
  private piano(note: NoteEvent, start: number, peak: number): void {
    if (!this.ctx || !this.musicBus) return;
    const freq = midiToFrequency(note.midi);
    const ring = Math.max(1.2, note.dur * EIGHTH_SECONDS * 1.6);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(peak, start + 0.012);
    env.gain.exponentialRampToValueAtTime(peak * 0.35, start + 0.25);
    env.gain.exponentialRampToValueAtTime(0.0005, start + ring);
    env.connect(this.musicBus);
    const partials: [OscillatorType, number, number][] = [
      ['triangle', 1, 1],
      ['sine', 2, 0.25],
      ['sine', 3, 0.08],
    ];
    for (const [type, mult, level] of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mult, start);
      g.gain.value = level;
      osc.connect(g).connect(env);
      osc.start(start);
      osc.stop(start + ring + 0.05);
    }
  }

  /** Bajo cálido y sostenido, con ataque lento. */
  private bass(note: NoteEvent, start: number, peak: number): void {
    if (!this.ctx || !this.musicBus) return;
    const dur = note.dur * EIGHTH_SECONDS;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToFrequency(note.midi), start);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(peak, start + 0.35);
    env.gain.setTargetAtTime(0, start + dur * 0.8, dur * 0.15);
    osc.connect(env).connect(this.musicBus);
    osc.start(start);
    osc.stop(start + dur + 0.5);
  }

  private scheduleBar(bar: number, barStart: number): void {
    for (const note of notesForBar(bar)) {
      const start = barStart + note.at * EIGHTH_SECONDS;
      if (note.voice === 'bass') this.bass(note, start, 0.55 * note.vel);
      else if (note.voice === 'melody') this.piano(note, start, 0.4 * note.vel);
      else this.piano(note, start, 0.22 * note.vel);
    }
  }

  /** Programa la música compás a compás con anticipación; al reanudar sigue donde quedó. */
  startMusic(): void {
    if (!this.ctx || this.musicTimer !== null) return;
    // Si se reanuda rápido, continúa después de lo ya programado en vez de superponerlo.
    this.nextBarTime = Math.max(this.nextBarTime, this.ctx.currentTime + 0.15);
    const schedule = (): void => {
      if (!this.ctx) return;
      while (this.nextBarTime < this.ctx.currentTime + 1) {
        // En silencio no se crean osciladores; la pieza avanza igual para no perder el hilo.
        if (!this.muted) this.scheduleBar(this.bar, this.nextBarTime);
        this.nextBarTime += BAR_SECONDS;
        this.bar++;
      }
      this.musicTimer = setTimeout(schedule, 250);
    };
    schedule();
  }

  stopMusic(): void {
    if (this.musicTimer !== null) clearTimeout(this.musicTimer);
    this.musicTimer = null;
  }
}
