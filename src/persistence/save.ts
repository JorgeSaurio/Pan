import { z } from 'zod';
import { DOG_IDS, HUMAN_IDS, type HumanId } from '../config/ids';
import type { GameState } from '../core/types';
import { createDogs } from '../core/dogs-ai';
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

/** Un valor booleano por cada perro, derivado de DOG_IDS (única fuente de verdad). */
const dogsMetSchema = z.object(
  Object.fromEntries(DOG_IDS.map((id) => [id, z.boolean()])) as Record<
    (typeof DOG_IDS)[number],
    z.ZodBoolean
  >,
);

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
  barksInRow: z.number().int().min(0).max(1e9).default(0),
  barkCooldown: nonNeg.default(0),
  barkIdle: nonNeg.default(0),
});

export const gameStateSchema = z.object({
  needs: z.object({
    hunger: need,
    thirst: need,
    walk: need,
    exercise: need,
    rest: need,
    happiness: need,
    // Necesidades fisiológicas (agregadas después): default para guardados previos.
    bladder: need.default(80),
    bowels: need.default(80),
  }),
  score: count,
  scene: z.enum(['house', 'park', 'beach', 'paradise']),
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
    bladder: nonNeg.default(0),
    bowels: nonNeg.default(0),
  }),
  exemplaryTimer: nonNeg,
  stats: z.object({
    feeds: perHuman(count),
    walks: perHuman(count),
    naps: perHuman(count),
    licks: perHuman(count),
    careActions: perHuman(count),
    dogsMet: dogsMetSchema,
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
  snackFoodToday: nonNeg.default(0),
  snackDay: count.default(0),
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
 * Migra guardados de versiones anteriores:
 *  - Sin `pan.by` (antes de 402b407): una actividad en curso se carga terminada,
 *    para no volver a acreditar siestas/vínculo al completarse.
 *  - Con solo 3 perros (antes de la ampliación multi-escenario): se completan los
 *    perros nuevas en su posición inicial y su `dogsMet`, para no invalidar la partida.
 */
export function migrate(inner: unknown): unknown {
  if (typeof inner !== 'object' || inner === null) return inner;
  const obj = inner as Record<string, unknown>;
  let next: Record<string, unknown> = obj;

  const pan = obj['pan'];
  if (typeof pan === 'object' && pan !== null && !('by' in pan)) {
    next = {
      ...next,
      pan: { ...pan, activity: 'idle', activityLeft: 0, activityTotal: 0, partner: null },
    };
  }

  // Necesidades fisiológicas (pipí/popó): guardados previos no las tienen.
  const needs = next['needs'];
  if (typeof needs === 'object' && needs !== null) {
    const n = needs as Record<string, unknown>;
    if (!('bladder' in n) || !('bowels' in n)) {
      next = { ...next, needs: { ...n, bladder: n['bladder'] ?? 80, bowels: n['bowels'] ?? 80 } };
    }
  }
  const zeroTimers = next['zeroTimers'];
  if (typeof zeroTimers === 'object' && zeroTimers !== null) {
    const z = zeroTimers as Record<string, unknown>;
    if (!('bladder' in z) || !('bowels' in z)) {
      next = {
        ...next,
        zeroTimers: { ...z, bladder: z['bladder'] ?? 0, bowels: z['bowels'] ?? 0 },
      };
    }
  }

  const dogs = next['dogs'];
  if (Array.isArray(dogs) && dogs.length < DOG_IDS.length) {
    const presentIds = new Set(
      dogs.map((d) => (typeof d === 'object' && d !== null ? (d as { id?: unknown }).id : null)),
    );
    const merged = [...dogs];
    for (const fresh of createDogs()) {
      if (!presentIds.has(fresh.id)) merged.push(fresh);
    }
    const stats = next['stats'];
    if (typeof stats === 'object' && stats !== null) {
      const dogsMet = (stats as { dogsMet?: unknown }).dogsMet;
      if (typeof dogsMet === 'object' && dogsMet !== null) {
        const filled: Record<string, boolean> = { ...(dogsMet as Record<string, boolean>) };
        for (const id of DOG_IDS) if (!(id in filled)) filled[id] = false;
        next = { ...next, stats: { ...stats, dogsMet: filled } };
      }
    }
    next = { ...next, dogs: merged };
  }

  return next;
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
