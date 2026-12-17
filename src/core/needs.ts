import {
  DECAY_PER_SECOND,
  HAPPINESS_FOLLOW_RATE,
  NEED_MAX,
  NEED_MIN,
  NIGHT_REST_DECAY_MULTIPLIER,
  NIGHT_START,
} from '../config/balance';
import type { Activity, Mood, NeedKey, Needs } from './types';

export function clampNeed(value: number): number {
  if (Number.isNaN(value)) return NEED_MIN;
  return Math.min(NEED_MAX, Math.max(NEED_MIN, value));
}

export function applyDelta(needs: Needs, delta: Partial<Record<NeedKey, number>>): Needs {
  const next = { ...needs };
  for (const key of Object.keys(delta) as NeedKey[]) {
    next[key] = clampNeed(next[key] + (delta[key] ?? 0));
  }
  return next;
}

export function isNight(dayPhase: number): boolean {
  return dayPhase >= NIGHT_START;
}

/** Baja las necesidades con el tiempo. El descanso sube si Pan duerme (se maneja aparte). */
export function decayNeeds(needs: Needs, dt: number, night: boolean, activity: Activity): Needs {
  const restRate =
    activity === 'sleeping' ? 0 : DECAY_PER_SECOND.rest * (night ? NIGHT_REST_DECAY_MULTIPLIER : 1);
  // Mientras duerme, el hambre y la sed bajan a la mitad del ritmo.
  const bodyFactor = activity === 'sleeping' ? 0.5 : 1;
  return applyDelta(needs, {
    hunger: -DECAY_PER_SECOND.hunger * bodyFactor * dt,
    thirst: -DECAY_PER_SECOND.thirst * bodyFactor * dt,
    walk: -DECAY_PER_SECOND.walk * bodyFactor * dt,
    exercise: -DECAY_PER_SECOND.exercise * bodyFactor * dt,
    rest: -restRate * dt,
    bladder: -DECAY_PER_SECOND.bladder * bodyFactor * dt,
    bowels: -DECAY_PER_SECOND.bowels * bodyFactor * dt,
  });
}

/** Promedio de las necesidades básicas: hacia ahí tiende la felicidad. */
export function happinessTarget(needs: Needs): number {
  return (needs.hunger + needs.thirst + needs.walk + needs.exercise + needs.rest) / 5;
}

export function updateHappiness(needs: Needs, dt: number): Needs {
  const target = happinessTarget(needs);
  const factor = Math.min(1, HAPPINESS_FOLLOW_RATE * dt);
  return { ...needs, happiness: clampNeed(needs.happiness + (target - needs.happiness) * factor) };
}

/** Estado de ánimo visible de Pan, derivado de sus necesidades. */
export function computeMood(needs: Needs, activity: Activity, night: boolean): Mood {
  if (activity === 'sleeping') return 'durmiendo';
  const lowest = Math.min(
    needs.hunger,
    needs.thirst,
    needs.walk,
    needs.exercise,
    needs.rest,
    needs.bladder,
    needs.bowels,
  );
  if (lowest < 15 || needs.happiness < 30) return 'triste';
  if (needs.rest < 25 || (night && needs.rest < 45)) return 'con sueño';
  if (needs.rest < 40) return 'cansada';
  if (needs.hunger < 35) return 'hambrienta';
  if (needs.thirst < 35) return 'sedienta';
  if (needs.bladder < 25 || needs.bowels < 25) return 'incómoda';
  if (needs.exercise < 35 || needs.walk < 35) return 'aburrida';
  return needs.happiness >= 60 ? 'feliz' : 'tranquila';
}
