/**
 * Composición original para «Pan y su manada».
 *
 * Toma recursos generales del minimalismo (arpegios en grupos de 3+3+2, armonía que cambia
 * lentamente, capas que entran y salen por secciones), pero la progresión, las melodías y la
 * forma son propias. Tonalidad: re mayor con giros a si menor.
 *
 * Todo es puro y determinista: dado un número de compás, devuelve sus notas.
 */

export type Voice = 'bass' | 'arp' | 'melody';

export interface NoteEvent {
  voice: Voice;
  /** Inicio dentro del compás, en corcheas (puede ser fraccionario). */
  at: number;
  midi: number;
  /** Duración en corcheas. */
  dur: number;
  /** Intensidad relativa, de 0 a 1. */
  vel: number;
}

/** Duración de una corchea en segundos (negra = 75 por minuto). */
export const EIGHTH_SECONDS = 0.4;
export const BAR_EIGHTHS = 8;
export const BAR_SECONDS = EIGHTH_SECONDS * BAR_EIGHTHS;
/** Cada acorde dura dos compases. */
const BARS_PER_CHORD = 2;

interface Chord {
  name: string;
  bass: number;
  /** Cuatro notas para el arpegio, de grave a agudo. */
  arp: readonly [number, number, number, number];
  /** Melodía de los dos compases del acorde: [inicio, nota, duración] en corcheas. */
  melody: readonly (readonly [number, number, number])[];
}

const PROGRESSION: readonly Chord[] = [
  {
    name: 'Dmaj7',
    bass: 38,
    arp: [62, 66, 69, 73],
    melody: [
      [0, 76, 6],
      [6, 78, 4],
      [10, 81, 6],
    ],
  },
  {
    name: 'Bm9',
    bass: 47,
    arp: [61, 62, 66, 69],
    melody: [
      [0, 78, 8],
      [8, 74, 8],
    ],
  },
  {
    name: 'Gmaj7',
    bass: 43,
    arp: [62, 66, 67, 71],
    melody: [
      [0, 79, 6],
      [6, 78, 4],
      [10, 74, 6],
    ],
  },
  {
    name: 'Asus4',
    bass: 45,
    arp: [62, 64, 69, 74],
    melody: [
      [0, 76, 12],
      [12, 73, 4],
    ],
  },
  {
    name: 'F#m7',
    bass: 42,
    arp: [61, 64, 66, 69],
    melody: [
      [0, 73, 6],
      [6, 76, 4],
      [10, 78, 6],
    ],
  },
  {
    name: 'Bm(add9)',
    bass: 47,
    arp: [61, 62, 66, 71],
    melody: [
      [0, 81, 8],
      [8, 78, 8],
    ],
  },
  {
    name: 'Em9',
    bass: 40,
    arp: [59, 62, 66, 67],
    melody: [
      [0, 83, 6],
      [6, 81, 4],
      [10, 79, 6],
    ],
  },
  {
    name: 'A7',
    bass: 45,
    arp: [61, 64, 67, 69],
    melody: [
      [0, 76, 8],
      [8, 73, 4],
      [12, 69, 4],
    ],
  },
];

/**
 * Secciones de la forma. Cada una recorre la progresión completa (16 compases).
 * - calma:    bajo y arpegio escaso, solo en los acentos 3+3+2.
 * - pulso:    arpegio completo de corcheas.
 * - canto:    arpegio y melodía.
 * - plenitud: arpegio en semicorcheas, melodía y bajo doblado.
 * - regreso:  arpegio descendente y melodía una octava abajo, más íntimo.
 */
export const FORM = ['calma', 'pulso', 'canto', 'plenitud', 'regreso'] as const;
export type Section = (typeof FORM)[number];

export const BARS_PER_SECTION = PROGRESSION.length * BARS_PER_CHORD;
export const BARS_PER_LOOP = BARS_PER_SECTION * FORM.length;

/** Patrones de arpegio (índices del acorde) agrupados 3+3+2. */
const PATTERN_UP = [0, 1, 2, 0, 1, 2, 3, 1] as const;
const PATTERN_WAVE = [0, 1, 2, 3, 2, 1, 3, 2] as const;
const PATTERN_DOWN = [3, 2, 1, 3, 2, 1, 0, 2] as const;
/** Acentos de la agrupación 3+3+2. */
const ACCENTS = new Set([0, 3, 6]);

export function sectionAt(bar: number): Section {
  const index = Math.floor(
    (((bar % BARS_PER_LOOP) + BARS_PER_LOOP) % BARS_PER_LOOP) / BARS_PER_SECTION,
  );
  return FORM[index] ?? 'calma';
}

function chordAt(bar: number): { chord: Chord; half: number } {
  const inSection = ((bar % BARS_PER_SECTION) + BARS_PER_SECTION) % BARS_PER_SECTION;
  const chord = PROGRESSION[Math.floor(inSection / BARS_PER_CHORD)] ?? PROGRESSION[0];
  if (!chord) throw new Error('Progresión vacía');
  return { chord, half: inSection % BARS_PER_CHORD };
}

function arpeggio(
  chord: Chord,
  pattern: readonly number[],
  step: number,
  octaveUp: boolean,
  vel: number,
): NoteEvent[] {
  const notes: NoteEvent[] = [];
  const count = BAR_EIGHTHS / step;
  for (let i = 0; i < count; i++) {
    const idx = pattern[i % pattern.length] ?? 0;
    const midi = (chord.arp[idx] ?? chord.arp[0]) + (octaveUp && i % 2 === 1 ? 12 : 0);
    const accent = ACCENTS.has(i % BAR_EIGHTHS);
    notes.push({
      voice: 'arp',
      at: i * step,
      midi,
      dur: step * 1.5,
      vel: accent ? vel : vel * 0.7,
    });
  }
  return notes;
}

function melody(chord: Chord, half: number, transpose: number, vel: number): NoteEvent[] {
  const start = half * BAR_EIGHTHS;
  return chord.melody
    .filter(([at]) => at >= start && at < start + BAR_EIGHTHS)
    .map(([at, midi, dur]) => ({
      voice: 'melody',
      at: at - start,
      midi: midi + transpose,
      dur,
      vel,
    }));
}

/** Notas de un compás dado (el número crece sin límite; la forma se repite). */
export function notesForBar(bar: number): NoteEvent[] {
  const section = sectionAt(bar);
  const { chord, half } = chordAt(bar);
  const notes: NoteEvent[] = [];

  // Bajo: nota larga al inicio de cada acorde; en el segundo compás, un eco suave.
  if (half === 0) notes.push({ voice: 'bass', at: 0, midi: chord.bass, dur: 16, vel: 0.9 });
  else if (section !== 'calma')
    notes.push({ voice: 'bass', at: 4, midi: chord.bass + 12, dur: 4, vel: 0.35 });
  if (section === 'plenitud' && half === 0) {
    notes.push({ voice: 'bass', at: 0, midi: chord.bass + 7, dur: 16, vel: 0.4 });
  }

  switch (section) {
    case 'calma':
      notes.push(...arpeggio(chord, PATTERN_UP, 1, false, 0.55).filter((n) => ACCENTS.has(n.at)));
      break;
    case 'pulso':
      notes.push(...arpeggio(chord, half === 0 ? PATTERN_UP : PATTERN_WAVE, 1, false, 0.6));
      break;
    case 'canto':
      notes.push(...arpeggio(chord, PATTERN_WAVE, 1, false, 0.5));
      notes.push(...melody(chord, half, 0, 0.75));
      break;
    case 'plenitud':
      notes.push(...arpeggio(chord, PATTERN_UP, 0.5, true, 0.45));
      notes.push(...melody(chord, half, 0, 0.85));
      break;
    case 'regreso':
      notes.push(...arpeggio(chord, PATTERN_DOWN, 1, false, 0.5));
      notes.push(...melody(chord, half, -12, 0.6));
      break;
  }
  return notes;
}

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}
