import { DOGS, THRESHOLDS, WORLD } from '../config/balance';
import { nextRandom } from './rng';
import type { DogId, DogState, Needs, SocialKind } from './types';

export const DOG_INFO: Record<DogId, { name: string; trait: string }> = {
  toby: { name: 'Toby', trait: 'juguetón' },
  luna: { name: 'Luna', trait: 'tímida' },
  coco: { name: 'Coco', trait: 'mayor y tranquilo' },
};

export function createDogs(): DogState[] {
  return [
    {
      id: 'toby',
      x: 200,
      y: 430,
      targetX: 200,
      targetY: 430,
      energy: 100,
      cooldown: 0,
      trust: 0,
      socialReady: 0,
    },
    {
      id: 'luna',
      x: 820,
      y: 370,
      targetX: 820,
      targetY: 370,
      energy: 100,
      cooldown: 0,
      trust: 0,
      socialReady: 0,
    },
    {
      id: 'coco',
      x: 650,
      y: 470,
      targetX: 650,
      targetY: 470,
      energy: 70,
      cooldown: 0,
      trust: 0,
      socialReady: 0,
    },
  ];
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
  if (dog.id === 'coco') return WORLD.dogSpeed * 0.5;
  if (dog.id === 'toby') return WORLD.dogSpeed * 1.4;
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
