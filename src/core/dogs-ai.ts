import { BARK, DOGS, WORLD } from '../config/balance';
import { DOG_ENTITIES, dogWillingness } from '../config/entities';
import { DOG_IDS, type DogId, type SocialKind } from '../config/ids';
import { nextRandom } from './rng';
import { DOGS_BY_SCENE, type DogState, type Needs, type Scene } from './types';

export const DOG_INFO = Object.fromEntries(
  DOG_IDS.map((id) => [id, { name: DOG_ENTITIES[id].name, trait: DOG_ENTITIES[id].trait }]),
) as Record<DogId, { name: string; trait: string }>;

export function createDogs(): DogState[] {
  return (Object.keys(DOG_ENTITIES) as DogId[]).map((id) => {
    const { spawn } = DOG_ENTITIES[id];
    return {
      id,
      x: spawn.x,
      y: spawn.y,
      targetX: spawn.x,
      targetY: spawn.y,
      energy: spawn.energy,
      cooldown: 0,
      trust: 0,
      socialReady: 0,
      barksInRow: 0,
      barkCooldown: 0,
      barkIdle: 0,
    };
  });
}

export type BarkResult =
  | { ok: true; dog: DogState }
  | { ok: false; reason: 'resting' | 'gap' | 'tired'; tip: string };

/**
 * ¿Puede el perrito ladrar ahora? Ladridos controlados: no se le puede forzar.
 * Respeta la racha (máx `maxInRow`), la pausa entre ladridos y el descanso.
 */
export function bark(dog: DogState): BarkResult {
  const name = DOG_INFO[dog.id].name;
  if (dog.barkCooldown > 0) {
    if (dog.barkCooldown > BARK.gapSeconds) {
      return {
        ok: false,
        reason: 'resting',
        tip: `${name} ya ladró bastante y necesita un descanso. Los perros también se cansan.`,
      };
    }
    return { ok: false, reason: 'gap', tip: `${name} acaba de ladrar. Dale un segundo antes de insistir.` };
  }
  if (dog.energy < BARK.minEnergy) {
    return { ok: false, reason: 'tired', tip: `${name} está cansado y prefiere descansar en silencio.` };
  }
  const barksInRow = dog.barksInRow + 1;
  const rested = barksInRow >= BARK.maxInRow;
  return {
    ok: true,
    dog: {
      ...dog,
      barksInRow,
      barkIdle: 0,
      barkCooldown: rested ? BARK.restSeconds : BARK.gapSeconds,
    },
  };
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
  return dogWillingness(dog, kind, panNeeds.rest);
}

export function applyInteraction(dog: DogState, kind: SocialKind): DogState {
  const rules = DOG_ENTITIES[dog.id].rules;
  const trust =
    rules.trustMax !== undefined
      ? Math.min(
          rules.trustMax,
          dog.trust + (kind === 'greet' ? (rules.trustGainGreet ?? 0) : (rules.trustGainPerAction ?? 0)),
        )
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
  return WORLD.dogSpeed * DOG_ENTITIES[dog.id].speedFactor;
}

/** Movimiento simple de deambular. Los perritos con `keepsDistanceUntilTrust` se alejan hasta confiar. */
export function updateDogs(
  dogs: readonly DogState[],
  dt: number,
  seed: number,
  panX: number,
): { dogs: DogState[]; seed: number } {
  let s = seed;
  const next = dogs.map((dog) => {
    const rules = DOG_ENTITIES[dog.id].rules;
    let { targetX, targetY } = dog;
    const dist = Math.hypot(targetX - dog.x, targetY - dog.y);
    if (dist < 4) {
      let r1: number;
      let r2: number;
      [r1, s] = nextRandom(s);
      [r2, s] = nextRandom(s);
      targetX = WORLD.dogMinX + r1 * (WORLD.dogMaxX - WORLD.dogMinX);
      targetY = WORLD.groundTop + 20 + r2 * (WORLD.groundBottom - WORLD.groundTop - 20);
      if (
        rules.keepsDistanceUntilTrust &&
        rules.trustForPlay !== undefined &&
        dog.trust < rules.trustForPlay
      ) {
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
      barkCooldown: Math.max(0, dog.barkCooldown - dt),
      barkIdle: Math.min(BARK.chainIdleSeconds + 1, dog.barkIdle + dt),
      // Si pasó suficiente tiempo sin ladrar, la racha se reinicia (se calma).
      barksInRow: dog.barkIdle + dt >= BARK.chainIdleSeconds ? 0 : dog.barksInRow,
    };
  });
  return { dogs: next, seed: s };
}
