/** Paleta cálida del juego y colores de Pan tomados de sus fotos de referencia. */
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

export const HUMAN_LOOKS = {
  sofia: { skin: '#8d5a3b', hair: '#2b1d14', shirt: '#2a9d8f', pants: '#264653', elder: false },
  tomas: { skin: '#f1c9a5', hair: '#c46b2d', shirt: '#e9c46a', pants: '#3d405b', elder: false },
  rosa: { skin: '#c68e63', hair: '#d9d9d9', shirt: '#b5838d', pants: '#6d597a', elder: true },
} as const;

export const DOG_LOOKS = {
  toby: { body: '#a0662f', accent: '#f1e2c8', ear: '#6e4220', size: 1.05, floppy: true },
  luna: { body: '#9aa3b5', accent: '#eef1f6', ear: '#6b7487', size: 0.85, floppy: false },
  coco: { body: '#e0b25c', accent: '#f6e7c5', ear: '#b9873a', size: 1.15, floppy: true },
  coral: { body: '#e8825b', accent: '#fff1e0', ear: '#b85a38', size: 1.0, floppy: true },
  marea: { body: '#8fa6b8', accent: '#e8f1f6', ear: '#5f7686', size: 1.18, floppy: true },
  copito: { body: '#f2f0ea', accent: '#ffffff', ear: '#d8d3c8', size: 0.7, floppy: false },
  canela: { body: '#c98a52', accent: '#f7e6c9', ear: '#9c663a', size: 0.95, floppy: true },
} as const;
