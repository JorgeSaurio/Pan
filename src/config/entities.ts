/**
 * Fuente única de verdad del CONTENIDO y las reglas por entidad del juego.
 *
 * Añadir un perrito o una persona debería tocar solo este archivo (y, como mucho,
 * la paleta visual). Tipos, validación de guardado, render y HUD iteran estos datos
 * en lugar de tener ramas cableadas por id.
 */
import { THRESHOLDS } from './balance';
import { HUMAN_IDS, type DogId, type HumanId, type SocialKind } from './ids';

/* ---------------------------------------------------------------- Personas */

export type HumanSpecialty = 'feeding' | 'walks' | 'comfort';

export interface HumanLook {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  elder: boolean;
}

export interface HumanEntity {
  id: HumanId;
  name: string;
  role: string;
  bonus: string;
  /** Acción en la que esta persona rinde más (bono de vínculo y de puntos). */
  specialty: HumanSpecialty;
  lines: readonly string[];
  look: HumanLook;
}

export const HUMANS: Record<HumanId, HumanEntity> = {
  sofia: {
    id: 'sofia',
    name: 'Sofía',
    role: 'Comida y agua',
    bonus: '+10 % de puntos al alimentar y dar agua',
    specialty: 'feeding',
    lines: [
      'El agua fresca siempre tiene que estar disponible.',
      'Mejor porciones medidas que el plato siempre lleno.',
      'La comida de las personas puede hacerle daño: chocolate, uva y cebolla, nunca.',
    ],
    look: { skin: '#8d5a3b', hair: '#2b1d14', shirt: '#2a9d8f', pants: '#264653', elder: false },
  },
  tomas: {
    id: 'tomas',
    name: 'Tomás',
    role: 'Paseos',
    bonus: 'Paseos más largos',
    specialty: 'walks',
    lines: [
      'Con arnés y correa, el paseo es seguro para todos.',
      'Dejar que olfatee también es parte del paseo: así conoce el mundo.',
      'En días de calor, mejor pasear temprano o al atardecer.',
    ],
    look: { skin: '#f1c9a5', hair: '#c46b2d', shirt: '#e9c46a', pants: '#3d405b', elder: false },
  },
  rosa: {
    id: 'rosa',
    name: 'Abuela Rosa',
    role: 'Juego y descanso',
    bonus: 'Pan se duerme más rápido',
    specialty: 'comfort',
    lines: [
      'Un perrito adulto duerme entre 12 y 14 horas al día.',
      'Una camita tranquila y abrigada le ayuda a descansar.',
      'Jugar un rato cada día la mantiene sana y contenta.',
    ],
    look: { skin: '#c68e63', hair: '#d9d9d9', shirt: '#b5838d', pants: '#6d597a', elder: true },
  },
};

/** Quién es el especialista de una acción (para repartir el bono de vínculo). */
export function specialistFor(kind: HumanSpecialty): HumanId {
  const found = HUMAN_IDS.find((id) => HUMANS[id].specialty === kind);
  return found ?? (HUMAN_IDS[0] as HumanId);
}

/* ---------------------------------------------------------------- Perritos */

export interface DogLook {
  body: string;
  accent: string;
  ear: string;
  size: number;
  floppy: boolean;
}

/**
 * Reglas de aceptación por perrito, expresadas como datos.
 * `undefined` = la regla no aplica a ese perrito.
 */
export interface DogRules {
  /** Si es false, el perrito nunca corre. */
  canRun: boolean;
  /** Energía mínima para saludar / jugar / correr. */
  energyForGreet?: number;
  energyForPlay?: number;
  energyForRun?: number;
  /** Confianza mínima (solo perritos que la necesitan) para jugar / correr. */
  trustForPlay?: number;
  trustForRun?: number;
  /** Tope de confianza; su presencia activa la mecánica de confianza. */
  trustMax?: number;
  /** Gana esta confianza al saludar y al resto de acciones. */
  trustGainGreet?: number;
  trustGainPerAction?: number;
  /** Se mantiene a distancia de Pan hasta que confía lo suficiente para jugar. */
  keepsDistanceUntilTrust?: boolean;
}

export interface DogEntity {
  id: DogId;
  name: string;
  trait: string;
  speedFactor: number;
  spawn: { x: number; y: number; energy: number };
  look: DogLook;
  rules: DogRules;
  /** Mensajes educativos; el nombre del perrito se antepone solo al mostrarlos. */
  tips: {
    cooldown: string;
    exhaustedPan: string;
    cannotRun?: string;
    trustForPlay?: string;
    trustForRun?: string;
    notEnoughEnergyGreet?: string;
    notEnoughEnergyPlay?: string;
  };
}

export const DOG_ENTITIES: Record<DogId, DogEntity> = {
  toby: {
    id: 'toby',
    name: 'Toby',
    trait: 'juguetón',
    speedFactor: 1.4,
    spawn: { x: 200, y: 430, energy: 100 },
    look: { body: '#a0662f', accent: '#f1e2c8', ear: '#6e4220', size: 1.05, floppy: true },
    rules: { canRun: true, energyForGreet: 20, energyForPlay: 20 },
    tips: {
      cooldown: 'acaba de jugar. Los perros también necesitan pausas.',
      exhaustedPan: 'Pan está agotada. Mejor que descanse antes de jugar.',
      notEnoughEnergyGreet: 'está cansado. Hasta el perro más juguetón necesita descansar.',
      notEnoughEnergyPlay: 'está cansado. Hasta el perro más juguetón necesita descansar.',
    },
  },
  luna: {
    id: 'luna',
    name: 'Luna',
    trait: 'tímida',
    speedFactor: 1,
    spawn: { x: 820, y: 370, energy: 100 },
    look: { body: '#9aa3b5', accent: '#eef1f6', ear: '#6b7487', size: 0.85, floppy: false },
    rules: {
      canRun: true,
      trustForPlay: 2,
      trustForRun: 4,
      trustMax: 10,
      trustGainGreet: 1,
      trustGainPerAction: 0.5,
      keepsDistanceUntilTrust: true,
    },
    tips: {
      cooldown: 'acaba de jugar. Los perros también necesitan pausas.',
      exhaustedPan: 'Pan está agotada. Mejor que descanse antes de jugar.',
      trustForPlay:
        'es tímida. Primero salúdala con calma varias veces para que tome confianza.',
      trustForRun: 'todavía no se siente segura para correr. Respeta su ritmo.',
    },
  },
  coco: {
    id: 'coco',
    name: 'Coco',
    trait: 'mayor y tranquilo',
    speedFactor: 0.5,
    spawn: { x: 650, y: 470, energy: 70 },
    look: { body: '#e0b25c', accent: '#f6e7c5', ear: '#b9873a', size: 1.15, floppy: true },
    rules: { canRun: false, energyForGreet: 15, energyForPlay: 50 },
    tips: {
      cooldown: 'acaba de jugar. Los perros también necesitan pausas.',
      exhaustedPan: 'Pan está agotada. Mejor que descanse antes de jugar.',
      cannotRun: 'es mayor: prefiere paseos tranquilos. Correr podría dolerle las articulaciones.',
      notEnoughEnergyPlay: 'quiere descansar. Un saludo suave le basta por ahora.',
      notEnoughEnergyGreet: 'está durmiendo la siesta. Déjalo descansar.',
    },
  },
  coral: {
    id: 'coral',
    name: 'Coral',
    trait: 'amante del agua',
    speedFactor: 1,
    spawn: { x: 300, y: 450, energy: 100 },
    look: { body: '#e8825b', accent: '#fff1e0', ear: '#b85a38', size: 1, floppy: true },
    rules: { canRun: true, energyForGreet: 20, energyForPlay: 20 },
    tips: {
      cooldown: 'acaba de jugar. Los perros también necesitan pausas.',
      exhaustedPan: 'Pan está agotada. Mejor que descanse antes de jugar.',
      notEnoughEnergyGreet: 'está nadando en el mar. Espera a que vuelva a la arena.',
      notEnoughEnergyPlay: 'está nadando en el mar. Espera a que vuelva a la arena.',
    },
  },
  marea: {
    id: 'marea',
    name: 'Marea',
    trait: 'serena y mayor',
    speedFactor: 0.5,
    spawn: { x: 700, y: 460, energy: 75 },
    look: { body: '#8fa6b8', accent: '#e8f1f6', ear: '#5f7686', size: 1.18, floppy: true },
    rules: { canRun: false, energyForPlay: 40 },
    tips: {
      cooldown: 'acaba de jugar. Los perros también necesitan pausas.',
      exhaustedPan: 'Pan está agotada. Mejor que descanse antes de jugar.',
      cannotRun: 'es mayorita: corre con calma por la orilla, no carreras.',
      notEnoughEnergyPlay: 'prefiere descansar un rato a la orilla antes de jugar.',
    },
  },
  copito: {
    id: 'copito',
    name: 'Copito',
    trait: 'pequeño y travieso',
    speedFactor: 1.2,
    spawn: { x: 250, y: 450, energy: 100 },
    look: { body: '#f2f0ea', accent: '#ffffff', ear: '#d8d3c8', size: 0.7, floppy: false },
    rules: { canRun: true, energyForRun: 30 },
    tips: {
      cooldown: 'acaba de jugar. Los perros también necesitan pausas.',
      exhaustedPan: 'Pan está agotada. Mejor que descanse antes de jugar.',
      notEnoughEnergyPlay: 'es pequeño y ya está agotado de tanto correr.',
    },
  },
  canela: {
    id: 'canela',
    name: 'Canela',
    trait: 'dulce y sociable',
    speedFactor: 1,
    spawn: { x: 640, y: 430, energy: 95 },
    look: { body: '#c98a52', accent: '#f7e6c9', ear: '#9c663a', size: 0.95, floppy: true },
    rules: { canRun: true },
    tips: {
      cooldown: 'ya jugó hace un momento: le gusta un respiro entre juegos.',
      exhaustedPan: 'Pan está agotada. Mejor que descanse antes de jugar.',
    },
  },
};

/** ¿Acepta este perrito la interacción? Nunca se fuerza: si no quiere, hay un consejo. */
export function dogWillingness(
  dog: { id: DogId; energy: number; cooldown: number; trust: number },
  kind: SocialKind,
  panRest: number,
): { ok: true } | { ok: false; tip: string } {
  const entity = DOG_ENTITIES[dog.id];
  const { rules, tips } = entity;
  const name = entity.name;
  if (dog.cooldown > 0) return { ok: false, tip: `${name} ${tips.cooldown}` };
  if (kind !== 'greet' && panRest < THRESHOLDS.exhaustedBelow) {
    return { ok: false, tip: tips.exhaustedPan };
  }
  if (kind === 'run' && !rules.canRun && tips.cannotRun) {
    return { ok: false, tip: `${name} ${tips.cannotRun}` };
  }
  if (kind === 'play' && rules.trustForPlay !== undefined && dog.trust < rules.trustForPlay) {
    if (tips.trustForPlay) return { ok: false, tip: `${name} ${tips.trustForPlay}` };
  }
  if (kind === 'run' && rules.trustForRun !== undefined && dog.trust < rules.trustForRun) {
    if (tips.trustForRun) return { ok: false, tip: `${name} ${tips.trustForRun}` };
  }
  const energyNeeded =
    kind === 'greet'
      ? rules.energyForGreet
      : kind === 'run'
        ? rules.energyForRun
        : (rules.energyForPlay ?? rules.energyForGreet);
  if (energyNeeded !== undefined && dog.energy < energyNeeded) {
    const tip = kind === 'greet' ? tips.notEnoughEnergyGreet : tips.notEnoughEnergyPlay;
    if (tip) return { ok: false, tip: `${name} ${tip}` };
  }
  return { ok: true };
}
