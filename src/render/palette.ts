/** Paleta cálida del juego y colores de Pan tomados de sus fotos de referencia. */
import {
  DOG_ENTITIES,
  HUMANS,
  type DogEntity,
  type HumanEntity,
} from '../config/entities';
import { DOG_IDS, HUMAN_IDS, type DogId, type HumanId } from '../config/ids';

export const PAN_COLORS = {
  white: '#f8f6f2',
  ticking: '#a7a6ad',
  black: '#1d1a1a',
  tan: '#c8823d',
  earInner: '#b9765c',
  nose: '#141111',
  eye: '#3a2414',
  tongue: '#f08a9b',
  harness: '#d8322e',
  harnessDark: '#9e1f1c',
  shadow: 'rgba(0,0,0,0.18)',
  beads: ['#e94f64', '#f6c445', '#4fb0e9', '#7bc86c', '#b07be0', '#f39a3d'],
} as const;

export const SCENE_COLORS = {
  wall: '#f6e6cc',
  wallStripe: '#efd9b8',
  floor: '#c98a4b',
  floorLine: '#a96d35',
  shelf: '#d9a066',
  bedFrame: '#8a5a3b',
  bedCushion: '#e2584f',
  blanket: '#f4e9d7',
  bowl: '#c0392b',
  food: '#8d5a2b',
  waterBowl: '#2f7fd1',
  water: '#8fd3ff',
  grass: '#7cc46a',
  grassDark: '#5fa653',
  path: '#e3cfa1',
  skyDay: ['#9fd8ff', '#e8f6ff'],
  skyNight: ['#1d2556', '#3b4a8a'],
  trunk: '#7a5232',
  leaves: '#4f9a4a',
  hill: '#9bd18a',
  sand: '#f2d9a0',
  sandWet: '#d9b877',
  sea: '#2f9dd1',
  seaDeep: '#1f6f9e',
  foam: '#eafaff',
} as const;

/** Looks visuales derivados de la fuente única de entidades (config/entities). */
export const HUMAN_LOOKS: Record<HumanId, HumanEntity['look']> = Object.fromEntries(
  HUMAN_IDS.map((id) => [id, HUMANS[id].look]),
) as Record<HumanId, HumanEntity['look']>;

export const DOG_LOOKS: Record<DogId, DogEntity['look']> = Object.fromEntries(
  DOG_IDS.map((id) => [id, DOG_ENTITIES[id].look]),
) as Record<DogId, DogEntity['look']>;
