import { z } from 'zod';
import { DOG_IDS, HUMAN_IDS, type DogId, type HumanId } from '../config/ids';
import type { GameState } from '../core/types';
import { sha256Hex } from './sha256';

// Modo `jitless`: zod no usa `new Function`/eval. La CSP estricta del build
// (`script-src 'self'`, sin `unsafe-eval`) bloquearía el JIT de zod en Firefox/Safari.
// Debe fijarse ANTES de construir cualquier esquema. Se configura aquí (además de en
// options.ts) para no depender del orden de imports: este módulo puede cargarse primero.
z.config({ jitless: true });

export { sha256Hex };

/**
 * Guardado local validado.
 * El checksum SHA-256 (síncrono, ver sha256.ts) detecta corrupción accidental (datos truncados o editados por error).
 * NO protege contra trampas deliberadas: todo ocurre en el cliente y cualquiera puede recalcularlo.
 */

export const SAVE_KEY = 'pan-y-su-manada:save';
export const SCHEMA_VERSION = 1;
/** Tamaño máximo aceptado para el guardado (evita procesar datos enormes). */
const MAX_SAVE_BYTES = 64 * 1024;

const need = z.number().finite().min(0).max(100);
const nonNeg = z.number().finite().min(0).max(1e9);
const count = z.number().int().min(0).max(1e9);
const humanEnum = z.enum(HUMAN_IDS);
const dogEnum = z.enum(DOG_IDS);
const perHuman = <T extends z.ZodTypeAny>(schema: T) =>
  z.object(Object.fromEntries(HUMAN_IDS.map((h) => [h, schema])) as { [K in HumanId]: T });
const coord = z.number().finite().min(-100).max(2000);

const dogSchema = z.object({
  id: dogEnum,
  x: coord,
  y: coord,
  targetX: coord,
  targetY: coord,
  energy: need,
  cooldown: nonNeg,
  trust: z.number().finite().min(0).max(10),
  // Campos agregados después: con valor por defecto, los guardados anteriores siguen cargando.
  socialReady: nonNeg.default(0),
});

export const gameStateSchema = z.object({
  needs: z.object({
    hunger: need,
    thirst: need,
    walk: need,
    exercise: need,
    rest: need,
    happiness: need,
  }),
  score: count,
  scene: z.enum(['house', 'park']),
  activeHuman: humanEnum,
  bonds: perHuman(need),
  pan: z.object({
    x: coord,
    y: coord,
    facing: z.union([z.literal(1), z.literal(-1)]),
    activity: z.enum([
      'idle',
      'eating',
      'drinking',
      'walking',
      'playing',
      'sleeping',
      'socializing',
    ]),
    activityLeft: nonNeg,
    activityTotal: nonNeg,
    partner: dogEnum.nullable(),
    lickLeft: nonNeg,
    by: humanEnum.default('sofia'),
    reward: count.default(0),
  }),
  dogs: z.array(dogSchema).length(DOG_IDS.length),
  dayPhase: z.number().finite().min(0).max(1),
  elapsed: nonNeg,
  zeroTimers: z.object({
    hunger: nonNeg,
    thirst: nonNeg,
    walk: nonNeg,
    exercise: nonNeg,
    rest: nonNeg,
  }),
  exemplaryTimer: nonNeg,
  stats: z.object({
    feeds: perHuman(count),
    walks: perHuman(count),
    naps: perHuman(count),
    licks: perHuman(count),
    careActions: perHuman(count),
    dogsMet: z.object(
      Object.fromEntries(DOG_IDS.map((d) => [d, z.boolean()])) as { [K in DogId]: z.ZodBoolean },
    ),
    socials: count,
    exemplary: count,
  }),
  milestones: z
    .array(
      z
        .string()
        .max(40)
        .regex(/^[a-z0-9-]+$/),
    )
    .max(50),
  rngSeed: z.number().int(),
});

const envelopeSchema = z.object({
  version: z.literal(SCHEMA_VERSION),
  checksum: z.string().regex(/^[0-9a-f]{64}$/),
  data: z.string().max(MAX_SAVE_BYTES),
});

export function serialize(state: GameState): string {
  const data = JSON.stringify(state);
  const checksum = sha256Hex(data);
  return JSON.stringify({ version: SCHEMA_VERSION, checksum, data });
}

export type LoadResult =
  { status: 'ok'; state: GameState } | { status: 'empty' } | { status: 'corrupt'; reason: string };

/**
 * Migra guardados anteriores a 402b407 (sin pan.by). Ese código acreditaba siestas y vínculo
 * al EMPEZAR la actividad, así que una actividad en curso se carga terminada (Pan libre),
 * para no volver a acreditarla al completarse.
 */
export function migrate(inner: unknown): unknown {
  if (typeof inner !== 'object' || inner === null) return inner;
  const pan = (inner as { pan?: unknown }).pan;
  if (typeof pan !== 'object' || pan === null || 'by' in pan) return inner;
  return {
    ...inner,
    pan: { ...pan, activity: 'idle', activityLeft: 0, activityTotal: 0, partner: null },
  };
}

export function deserialize(raw: string | null): LoadResult {
  if (raw === null || raw === '') return { status: 'empty' };
  if (raw.length > MAX_SAVE_BYTES * 2) return { status: 'corrupt', reason: 'tamaño excesivo' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 'corrupt', reason: 'formato inválido' };
  }
  const envelope = envelopeSchema.safeParse(parsed);
  if (!envelope.success) return { status: 'corrupt', reason: 'estructura o versión inválida' };
  const checksum = sha256Hex(envelope.data.data);
  if (checksum !== envelope.data.checksum)
    return { status: 'corrupt', reason: 'checksum no coincide' };
  let inner: unknown;
  try {
    inner = JSON.parse(envelope.data.data);
  } catch {
    return { status: 'corrupt', reason: 'datos internos inválidos' };
  }
  const state = gameStateSchema.safeParse(migrate(inner));
  if (!state.success) return { status: 'corrupt', reason: 'datos fuera de rango' };
  return { status: 'ok', state: state.data };
}

/** Acceso a almacenamiento tolerante a errores (modo privado, cuota llena, etc.). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Guarda de forma síncrona, para que alcance a escribirse aunque la página se esté cerrando. */
export function saveGame(store: KeyValueStore, state: GameState): boolean {
  try {
    store.setItem(SAVE_KEY, serialize(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(store: KeyValueStore): LoadResult {
  let raw: string | null;
  try {
    raw = store.getItem(SAVE_KEY);
  } catch {
    return { status: 'empty' };
  }
  const result = deserialize(raw);
  if (result.status === 'corrupt') {
    try {
      store.removeItem(SAVE_KEY);
    } catch {
      /* sin acceso al almacenamiento: no hay nada más que hacer */
    }
  }
  return result;
}
