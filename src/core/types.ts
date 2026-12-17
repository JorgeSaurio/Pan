import type { DogId, HumanId, SocialKind } from '../config/ids';

// Identificadores y uniones primitivas viven en config (fuente única). Se re-exportan
// aquí para que el resto del código siga importando los tipos desde core/types.
export { DOG_IDS, HUMAN_IDS, SOCIAL_KINDS } from '../config/ids';
export type { DogId, HumanId, SocialKind } from '../config/ids';

export const NEED_KEYS = [
  'hunger',
  'thirst',
  'walk',
  'exercise',
  'rest',
  'happiness',
  'bladder',
  'bowels',
] as const;
export type NeedKey = (typeof NEED_KEYS)[number];
export type Needs = Record<NeedKey, number>;

/** Necesidades fisiológicas que se alivian con la acción `relieve`. */
export const RELIEF_KEYS = ['bladder', 'bowels'] as const;
/** Necesidades "básicas" cuyo promedio alimenta la felicidad y el bono ejemplar. */
export const MAIN_NEED_KEYS = ['hunger', 'thirst', 'walk', 'exercise', 'rest'] as const;

/** Objeto con un valor por persona; centraliza la forma { sofia, tomas, rosa }. */
export function zeroPerHuman(): Record<HumanId, number> {
  return { sofia: 0, tomas: 0, rosa: 0 };
}

/** Perros originales del parque (la "manada" de siempre). */
export const PARK_DOG_IDS = ['toby', 'luna', 'coco'] as const;

/** Perros de la playa. */
export const BEACH_DOG_IDS = ['coral', 'marea'] as const;

/** Perros del paraíso perruno. */
export const PARADISE_DOG_IDS = ['copito', 'canela'] as const;

/** Escenarios visitables. Se desbloquean por puntaje (ver SCENES en config/balance). */
export type Scene = 'house' | 'park' | 'beach' | 'paradise';

/** Perros presentes en cada escenario (la casa no tiene perritos visibles). */
export const DOGS_BY_SCENE: Record<Scene, readonly DogId[]> = {
  house: [],
  park: PARK_DOG_IDS,
  beach: BEACH_DOG_IDS,
  paradise: PARADISE_DOG_IDS,
};

export type Activity =
  'idle' | 'eating' | 'drinking' | 'walking' | 'playing' | 'sleeping' | 'socializing';

export type Mood =
  | 'feliz'
  | 'tranquila'
  | 'hambrienta'
  | 'sedienta'
  | 'aburrida'
  | 'cansada'
  | 'con sueño'
  | 'durmiendo'
  | 'incómoda'
  | 'triste';

export interface PanState {
  x: number;
  y: number;
  facing: 1 | -1;
  activity: Activity;
  activityLeft: number;
  activityTotal: number;
  /** Perrito con el que socializa, si corresponde. */
  partner: DogId | null;
  /** Segundos restantes de la animación de lengüetazo. */
  lickLeft: number;
  /** Quién empezó la actividad en curso (se acredita a esa persona al terminar). */
  by: HumanId;
  /** Puntos que se otorgan solo si la actividad se completa. */
  reward: number;
}

export interface DogState {
  id: DogId;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  energy: number;
  cooldown: number;
  /** Solo relevante si el perrito tiene mecánica de confianza (Luna). */
  trust: number;
  /** Segundos hasta que socializar con este perrito vuelva a dar puntos. */
  socialReady: number;
  /** Ladridos seguidos en la racha actual (click sobre el perro). */
  barksInRow: number;
  /** Segundos hasta que pueda volver a ladrar (pausa entre ladridos o descanso). */
  barkCooldown: number;
  /** Segundos desde el último ladrido; reinicia la racha si pasa mucho tiempo. */
  barkIdle: number;
}

export interface Stats {
  feeds: Record<HumanId, number>;
  walks: Record<HumanId, number>;
  naps: Record<HumanId, number>;
  licks: Record<HumanId, number>;
  careActions: Record<HumanId, number>;
  dogsMet: Record<DogId, boolean>;
  socials: number;
  exemplary: number;
}

export interface GameState {
  needs: Needs;
  score: number;
  scene: Scene;
  activeHuman: HumanId;
  bonds: Record<HumanId, number>;
  pan: PanState;
  dogs: DogState[];
  /** Posición en el ciclo día/noche, de 0 a 1. */
  dayPhase: number;
  elapsed: number;
  zeroTimers: Record<Exclude<NeedKey, 'happiness'>, number>;
  exemplaryTimer: number;
  stats: Stats;
  milestones: string[];
  rngSeed: number;
  /** Comida (en unidades de hambre) aportada por premios en el día de juego actual. */
  snackFoodToday: number;
  /** Índice del día de juego al que corresponde `snackFoodToday` (se reinicia cada ciclo). */
  snackDay: number;
}

export type Action =
  | { type: 'feed' }
  | { type: 'water' }
  | { type: 'walk' }
  | { type: 'play' }
  | { type: 'sleep' }
  | { type: 'social'; dog: DogId | 'nearest'; kind: SocialKind }
  | { type: 'bark'; dog: DogId }
  | { type: 'switchHuman'; human?: HumanId }
  | { type: 'snack' }
  | { type: 'travel' }
  | { type: 'relieve' };

export type GameEvent =
  | { type: 'points'; delta: number; reason: string }
  | { type: 'tip'; text: string }
  | { type: 'info'; text: string }
  | { type: 'lick'; human: HumanId }
  | { type: 'milestone'; id: string }
  | { type: 'sound'; name: SoundName };

export type SoundName = 'action' | 'lick' | 'soft-no' | 'milestone' | 'yawn' | 'bark';

export interface StepInput {
  /** Dirección de movimiento de Pan, de −1 a 1 en cada eje. */
  moveX: number;
  moveY: number;
}

export interface Result {
  state: GameState;
  events: GameEvent[];
}
