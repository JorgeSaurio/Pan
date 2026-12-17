import { describe, expect, it } from 'vitest';
import { POINTS, SNACK } from '../../src/config/balance';
import {
  addScore,
  exemplaryProgress,
  feedOutcome,
  feedPoints,
  playOutcome,
  playPoints,
  sleepPoints,
  snackDailyFoodCap,
  snackHungerGain,
  waterPoints,
  zeroPenalty,
} from '../../src/core/scoring';
import type { Needs } from '../../src/core/types';

const n = (over: Partial<Needs> = {}): Needs => ({
  hunger: 50,
  thirst: 50,
  walk: 50,
  exercise: 50,
  rest: 50,
  happiness: 50,
  bladder: 80,
  bowels: 80,
  ...over,
});
const timers = { hunger: 0, thirst: 0, walk: 0, exercise: 0, rest: 0, bladder: 0, bowels: 0 };

describe('scoring', () => {
  it('el puntaje nunca baja de 0', () => {
    expect(addScore(3, -10)).toBe(0);
    expect(addScore(10, 5)).toBe(15);
  });

  it('comida: puntos solo con hambre, castigo por sobrealimentar', () => {
    expect(feedOutcome(n({ hunger: 50 }))).toBe('ok');
    expect(feedOutcome(n({ hunger: 80 }))).toBe('notHungry');
    expect(feedOutcome(n({ hunger: 95 }))).toBe('overfed');
    expect(feedPoints('ok', 'tomas')).toBe(POINTS.feed);
    expect(feedPoints('ok', 'sofia')).toBe(11);
    expect(feedPoints('notHungry', 'sofia')).toBe(0);
    expect(feedPoints('overfed', 'sofia')).toBe(POINTS.overfeedPenalty);
  });

  it('agua: puntos solo con sed', () => {
    expect(waterPoints(n({ thirst: 40 }), 'rosa')).toBe(POINTS.water);
    expect(waterPoints(n({ thirst: 40 }), 'sofia')).toBe(6);
    expect(waterPoints(n({ thirst: 90 }), 'rosa')).toBe(0);
  });

  it('correr agotada resta puntos', () => {
    expect(playOutcome(n({ rest: 10 }))).toBe('exhausted');
    expect(playOutcome(n({ rest: 50 }))).toBe('ok');
    expect(playPoints('ok')).toBe(POINTS.play);
    expect(playPoints('exhausted')).toBe(POINTS.exhaustedPlayPenalty);
  });

  it('dormir suma solo si está cansada', () => {
    expect(sleepPoints(n({ rest: 30 }))).toBe(POINTS.sleep);
    expect(sleepPoints(n({ rest: 60 }))).toBe(0);
  });

  it('penaliza cada 10 s con una necesidad en 0', () => {
    let t = timers;
    let total = 0;
    for (let i = 0; i < 25; i++) {
      const r = zeroPenalty(t, n({ hunger: 0 }), 1);
      t = r.timers;
      total += r.delta;
    }
    expect(total).toBe(POINTS.zeroNeedPenalty * 2);
    expect(zeroPenalty(t, n(), 1).timers.hunger).toBe(0);
  });

  it('bono de cuidado ejemplar tras 60 s con todo sobre 60', () => {
    const good = n({ hunger: 80, thirst: 80, walk: 80, exercise: 80, rest: 80, happiness: 80 });
    expect(exemplaryProgress(59, good, 0.5)).toEqual({ timer: 59.5, delta: 0 });
    expect(exemplaryProgress(59.8, good, 0.5)).toEqual({ timer: 0, delta: POINTS.exemplary });
    expect(exemplaryProgress(40, n(), 1)).toEqual({ timer: 0, delta: 0 });
  });

  it('el premio nunca supera el 10 % de la comida diaria', () => {
    const cap = snackDailyFoodCap();
    expect(cap).toBe(Math.floor(SNACK.dailyFoodUnits * SNACK.dailyFoodFraction));
    // Primer premio: aporta lo máximo por premio, salvo que el cupo sea menor.
    expect(snackHungerGain(0)).toBe(Math.min(cap, 4));
    // Agotado el cupo, no queda ganancia.
    expect(snackHungerGain(cap)).toBe(0);
    expect(snackHungerGain(cap + 100)).toBe(0);
    // A medio cupo, se limita al remanente.
    expect(snackHungerGain(cap - 1)).toBe(1);
  });
});
