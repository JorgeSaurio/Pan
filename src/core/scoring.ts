import {
  EFFECTS,
  EXEMPLARY_SECONDS,
  HUMAN_BONUS,
  POINTS,
  SNACK,
  THRESHOLDS,
  ZERO_PENALTY_INTERVAL,
} from '../config/balance';
import { HUMANS } from '../config/entities';
import type { GameState, HumanId, Needs } from './types';
import { MAIN_NEED_KEYS } from './types';

/** Suma puntos sin permitir que el puntaje baje de 0. */
export function addScore(score: number, delta: number): number {
  return Math.max(0, Math.round(score + delta));
}

function specialtyPoints(base: number, human: HumanId): number {
  const applies = HUMANS[human].specialty === 'feeding';
  return applies ? Math.round(base * HUMAN_BONUS.feedPointsMultiplier) : base;
}

export type FeedOutcome = 'ok' | 'notHungry' | 'overfed';

export function feedOutcome(needs: Needs): FeedOutcome {
  if (needs.hunger > THRESHOLDS.overfedAbove) return 'overfed';
  if (needs.hunger >= THRESHOLDS.hungryBelow) return 'notHungry';
  return 'ok';
}

export function feedPoints(outcome: FeedOutcome, human: HumanId): number {
  if (outcome === 'overfed') return POINTS.overfeedPenalty;
  if (outcome === 'notHungry') return 0;
  return specialtyPoints(POINTS.feed, human);
}

export function waterPoints(needs: Needs, human: HumanId): number {
  return needs.thirst < THRESHOLDS.thirstyBelow ? specialtyPoints(POINTS.water, human) : 0;
}

export type PlayOutcome = 'ok' | 'exhausted' | 'notNeeded';

export function playOutcome(needs: Needs): PlayOutcome {
  if (needs.rest < THRESHOLDS.exhaustedBelow) return 'exhausted';
  return needs.exercise < THRESHOLDS.exerciseNeededBelow ? 'ok' : 'notNeeded';
}

export function playPoints(outcome: PlayOutcome): number {
  if (outcome === 'exhausted') return POINTS.exhaustedPlayPenalty;
  return outcome === 'ok' ? POINTS.play : 0;
}

/** El paseo da puntos solo si Pan lo necesita (como la comida y el agua). */
export function walkPoints(needs: Needs): number {
  return needs.walk < THRESHOLDS.walkNeededBelow ? POINTS.walk : 0;
}

export function sleepPoints(needs: Needs): number {
  return needs.rest < THRESHOLDS.tiredBelow ? POINTS.sleep : 0;
}

type ZeroTimers = GameState['zeroTimers'];

/** Acumula tiempo con necesidades en 0 y devuelve la penalización correspondiente. */
export function zeroPenalty(
  timers: ZeroTimers,
  needs: Needs,
  dt: number,
): { timers: ZeroTimers; delta: number } {
  const next = { ...timers };
  let delta = 0;
  for (const key of Object.keys(next) as (keyof ZeroTimers)[]) {
    if (needs[key] <= 0) {
      next[key] += dt;
      while (next[key] >= ZERO_PENALTY_INTERVAL) {
        next[key] -= ZERO_PENALTY_INTERVAL;
        delta += POINTS.zeroNeedPenalty;
      }
    } else {
      next[key] = 0;
    }
  }
  return { timers: next, delta };
}

/** Bono de cuidado ejemplar: las barras básicas sobre el umbral durante un minuto. */
export function exemplaryProgress(
  timer: number,
  needs: Needs,
  dt: number,
): { timer: number; delta: number } {
  const allGood = MAIN_NEED_KEYS.every((k) => needs[k] > THRESHOLDS.exemplaryAbove);
  if (!allGood) return { timer: 0, delta: 0 };
  const next = timer + dt;
  if (next >= EXEMPLARY_SECONDS) return { timer: 0, delta: POINTS.exemplary };
  return { timer: next, delta: 0 };
}

/**
 * Comida acumulada que pueden aportar los premios en un mismo día de juego.
 * El 10 % de la comida diaria; redondeado hacia abajo para no pasarse del tope.
 */
export function snackDailyFoodCap(): number {
  return Math.floor(SNACK.dailyFoodUnits * SNACK.dailyFoodFraction);
}

/**
 * Un premio nunca debe sumar más del 10 % de la comida diaria. Devuelve la
 * necesidad de hambre que el premio puede rellenar realmente (puede ser 0 si ya
 * se usó todo el cupo del día). `foodUsedToday` es la comida ya aportada por
 * premios en el día en curso.
 */
export function snackHungerGain(foodUsedToday: number): number {
  const remaining = Math.max(0, snackDailyFoodCap() - foodUsedToday);
  return Math.min(EFFECTS.snack.hunger, remaining);
}
