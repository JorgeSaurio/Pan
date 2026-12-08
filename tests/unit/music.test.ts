import { describe, expect, it } from 'vitest';
import {
  BAR_EIGHTHS,
  BARS_PER_LOOP,
  BARS_PER_SECTION,
  FORM,
  midiToFrequency,
  notesForBar,
  sectionAt,
} from '../../src/audio/music';

describe('música', () => {
  it('es determinista y se repite al completar la forma', () => {
    expect(notesForBar(5)).toEqual(notesForBar(5));
    expect(notesForBar(3)).toEqual(notesForBar(3 + BARS_PER_LOOP));
  });

  it('recorre todas las secciones en orden', () => {
    FORM.forEach((section, i) => expect(sectionAt(i * BARS_PER_SECTION)).toBe(section));
    expect(sectionAt(-1)).toBe(FORM[FORM.length - 1]);
  });

  it('todas las notas caen dentro del compás y en un registro amable', () => {
    for (let bar = 0; bar < BARS_PER_LOOP; bar++) {
      for (const n of notesForBar(bar)) {
        expect(n.at).toBeGreaterThanOrEqual(0);
        expect(n.at).toBeLessThan(BAR_EIGHTHS);
        expect(n.midi).toBeGreaterThanOrEqual(36);
        expect(n.midi).toBeLessThanOrEqual(90);
        expect(n.vel).toBeGreaterThan(0);
        expect(n.vel).toBeLessThanOrEqual(1);
      }
    }
  });

  it('las secciones crecen en densidad y la melodía solo aparece después de la calma', () => {
    const count = (s: number) => notesForBar(s * BARS_PER_SECTION).length;
    expect(count(0)).toBeLessThan(count(1));
    expect(count(1)).toBeLessThan(count(3));
    expect(notesForBar(0).some((n) => n.voice === 'melody')).toBe(false);
    expect(notesForBar(2 * BARS_PER_SECTION).some((n) => n.voice === 'melody')).toBe(true);
  });

  it('convierte MIDI a frecuencia', () => {
    expect(midiToFrequency(69)).toBe(440);
    expect(midiToFrequency(81)).toBeCloseTo(880);
  });
});
