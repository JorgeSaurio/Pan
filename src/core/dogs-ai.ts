import { DOGS, THRESHOLDS, WORLD } from '../config/balance';
import { nextRandom } from './rng';
import { DOGS_BY_SCENE, type DogId, type DogState, type Needs, type Scene, type SocialKind } from './types';

export const DOG_INFO: Record<DogId, { name: string; trait: string }> = {
  toby: { name: 'Toby', trait: 'juguetón' },
  luna: { name: 'Luna', trait: 'tímida' },
  coco: { name: 'Coco', trait: 'mayor y tranquilo' },
  coral: { name: 'Coral', trait: 'amante del agua' },
  marea: { name: 'Marea', trait: 'serena y mayor' },
  copito: { name: 'Copito', trait: 'pequeño y travieso' },
  canela: { name: 'Canela', trait: 'dulce y sociable' },
};

/** Posición inicial de cada perrito en su escenario (solo se ve el del escenario actual). */
const DOG_SPAWN: Record<DogId, { x: number; y: number; energy: number }> = {
  toby: { x: 200, y: 430, energy: 100 },
  luna: { x: 820, y: 370, energy: 100 },
  coco: { x: 650, y: 470, energy: 70 },
  coral: { x: 300, y: 450, energy: 100 },
  marea: { x: 700, y: 460, energy: 75 },
  copito: { x: 250, y: 450, energy: 100 },
  canela: { x: 640, y: 430, energy: 95 },
};

export function createDogs(): DogState[] {
  return (Object.keys(DOG_SPAWN) as DogId[]).map((id) => {
    const s = DOG_SPAWN[id];
    return {
      id,
      x: s.x,
      y: s.y,
      targetX: s.x,
      targetY: s.y,
      energy: s.energy,
      cooldown: 0,
      trust: 0,
      socialReady: 0,
    };
  });
}

/** Ids de los perros que habitan un escenario. */
export function sceneDogIds(scene: Scene): readonly DogId[] {
  return DOGS_BY_SCENE[scene];
}

/** Subconjunto de perros visibles/interactuables en un escenario. */
export function dogsInScene(dogs: readonly DogState[], scene: Scene): DogState[] {
  const ids = DOGS_BY_SCENE[scene];
  return dogs.filter((d) => ids.includes(d.id));
}

export type Willingness = { ok: true } | { ok: false; tip: string };

/** Decide si un perrito acepta la interacción. Nunca se fuerza: si no quiere, se explica por qué. */
export function willingness(dog: DogState, kind: SocialKind, panNeeds: Needs): Willingness {
  const name = DOG_INFO[dog.id].name;
  if (dog.cooldown > 0) {
    return { ok: false, tip: `${name} acaba de jugar. Los perros también necesitan pausas.` };
  }
  if (kind !== 'greet' && panNeeds.rest < THRESHOLDS.exhaustedBelow) {
    return { ok: false, tip: 'Pan está agotada. Mejor que descanse antes de jugar.' };
  }
  switch (dog.id) {
    case 'toby':
      if (dog.energy < DOGS.toby.minEnergy) {
        return {
          ok: false,
          tip: 'Toby está cansado. Hasta el perro más juguetón necesita descansar.',
        };
      }
      return { ok: true };
    case 'luna':
      if (kind === 'play' && dog.trust < DOGS.luna.trustForPlay) {
        return {
          ok: false,
          tip: 'Luna es tímida. Primero salúdala con calma varias veces para que tome confianza.',
        };
      }
      if (kind === 'run' && dog.trust < DOGS.luna.trustForRun) {
        return {
          ok: false,
          tip: 'Luna todavía no se siente segura para correr. Respeta su ritmo.',
        };
      }
      return { ok: true };
    case 'coco':
      if (kind === 'run') {
        return {
          ok: false,
          tip: 'Coco es mayor: prefiere paseos tranquilos. Correr podría dolerle las articulaciones.',
        };
      }
      if (kind === 'play' && dog.energy < DOGS.coco.minEnergyPlay) {
        return { ok: false, tip: 'Coco quiere descansar. Un saludo suave le basta por ahora.' };
      }
      if (dog.energy < DOGS.coco.minEnergyGreet) {
        return { ok: false, tip: 'Coco está durmiendo la siesta. Déjalo descansar.' };
      }
      return { ok: true };
    case 'coral':
      if (dog.energy < DOGS.coral.minEnergy) {
        return { ok: false, tip: 'Coral está nadando en el mar. Espera a que vuelva a la arena.' };
      }
      return { ok: true };
    case 'marea':
      if (kind === 'run') {
        return {
          ok: false,
          tip: 'Marea es mayorita: corre con calma por la orilla, no carreras.',
        };
      }
      if (kind === 'play' && dog.energy < DOGS.marea.minEnergyPlay) {
        return { ok: false, tip: 'Marea prefiere descansar un rato a la orilla antes de jugar.' };
      }
      return { ok: true };
    case 'copito':
      if (kind === 'run' && dog.energy < DOGS.copito.minEnergyRun) {
        return { ok: false, tip: 'Copito es pequeño y ya está agotado de tanto correr.' };
      }
      return { ok: true };
    case 'canela':
      if (dog.cooldown > 0) {
        return { ok: false, tip: 'Canela ya jugó hace un momento: le gusta un respiro entre juegos.' };
      }
      return { ok: true };
  }
}

export function applyInteraction(dog: DogState, kind: SocialKind): DogState {
  const trust =
    dog.id === 'luna'
      ? Math.min(DOGS.luna.trustMax, dog.trust + (kind === 'greet' ? 1 : 0.5))
      : dog.trust;
  return {
    ...dog,
    energy: Math.max(0, dog.energy - DOGS.cost[kind]),
    cooldown: DOGS.cooldownSeconds,
    trust,
  };
}

export function nearestDog(dogs: readonly DogState[], x: number, y: number): DogState | undefined {
  let best: DogState | undefined;
  let bestDist = Infinity;
  for (const dog of dogs) {
    const d = Math.hypot(dog.x - x, dog.y - y);
    if (d < bestDist) {
      best = dog;
      bestDist = d;
    }
  }
  return best;
}

function speedFor(dog: DogState): number {
  if (dog.id === 'coco' || dog.id === 'marea') return WORLD.dogSpeed * 0.5;
  if (dog.id === 'toby') return WORLD.dogSpeed * 1.4;
  if (dog.id === 'copito') return WORLD.dogSpeed * 1.2;
  return WORLD.dogSpeed;
}

/** Movimiento simple de deambular. Luna se mantiene a distancia hasta que confía. */
export function updateDogs(
  dogs: readonly DogState[],
  dt: number,
  seed: number,
  panX: number,
): { dogs: DogState[]; seed: number } {
  let s = seed;
  const next = dogs.map((dog) => {
    let { targetX, targetY } = dog;
    const dist = Math.hypot(targetX - dog.x, targetY - dog.y);
    if (dist < 4) {
      let r1: number;
      let r2: number;
      [r1, s] = nextRandom(s);
      [r2, s] = nextRandom(s);
      targetX = WORLD.dogMinX + r1 * (WORLD.dogMaxX - WORLD.dogMinX);
      targetY = WORLD.groundTop + 20 + r2 * (WORLD.groundBottom - WORLD.groundTop - 20);
      if (dog.id === 'luna' && dog.trust < DOGS.luna.trustForPlay) {
        // Mantiene distancia: elige el lado opuesto a Pan.
        targetX = panX < WORLD.width / 2 ? Math.max(targetX, 620) : Math.min(targetX, 340);
      }
    }
    const step = Math.min(dist, speedFor(dog) * dt);
    const angle = Math.atan2(targetY - dog.y, targetX - dog.x);
    return {
      ...dog,
      x: dist > 0 ? dog.x + Math.cos(angle) * step : dog.x,
      y: dist > 0 ? dog.y + Math.sin(angle) * step : dog.y,
      targetX,
      targetY,
      energy: Math.min(DOGS.energyMax, dog.energy + DOGS.energyRecoveryPerSecond * dt),
      cooldown: Math.max(0, dog.cooldown - dt),
      socialReady: Math.max(0, dog.socialReady - dt),
    };
  });
  return { dogs: next, seed: s };
}
