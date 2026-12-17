import { describe, expect, it } from 'vitest';
import {
  applyDelta,
  clampNeed,
  computeMood,
  decayNeeds,
  happinessTarget,
  isNight,
  updateHappiness,
} from '../../src/core/needs';
import type { Needs } from '../../src/core/types';

const base: Needs = {
  hunger: 50,
  thirst: 50,
  walk: 50,
  exercise: 50,
  rest: 50,
  happiness: 50,
  bladder: 80,
  bowels: 80,
};

describe('needs', () => {
  it('limita los valores entre 0 y 100', () => {
    expect(clampNeed(-5)).toBe(0);
    expect(clampNeed(150)).toBe(100);
    expect(clampNeed(Number.NaN)).toBe(0);
    expect(applyDelta(base, { hunger: 80, thirst: -90 })).toMatchObject({ hunger: 100, thirst: 0 });
  });

  it('decaen con el tiempo y nunca bajan de 0', () => {
    const after = decayNeeds(base, 10, false, 'idle');
    expect(after.hunger).toBeLessThan(50);
    expect(after.rest).toBeLessThan(50);
    const long = decayNeeds(base, 10_000, false, 'idle');
    expect(Object.values(long).every((v) => v >= 0)).toBe(true);
  });

  it('de noche el descanso baja más rápido', () => {
    const day = decayNeeds(base, 10, false, 'idle');
    const night = decayNeeds(base, 10, true, 'idle');
    expect(night.rest).toBeLessThan(day.rest);
  });

  it('mientras duerme, el descanso no decae y el resto va más lento', () => {
    const awake = decayNeeds(base, 10, false, 'idle');
    const asleep = decayNeeds(base, 10, false, 'sleeping');
    expect(asleep.rest).toBe(50);
    expect(asleep.hunger).toBeGreaterThan(awake.hunger);
  });

  it('isNight respeta el ciclo', () => {
    expect(isNight(0.1)).toBe(false);
    expect(isNight(0.9)).toBe(true);
  });

  it('la felicidad tiende al promedio de las necesidades', () => {
    const n = { ...base, hunger: 100, thirst: 100, walk: 100, exercise: 100, rest: 100 };
    expect(happinessTarget(n)).toBe(100);
    expect(updateHappiness(n, 1).happiness).toBeGreaterThan(50);
    expect(updateHappiness({ ...base, happiness: 90 }, 1).happiness).toBeLessThan(90);
  });

  it('las necesidades fisiológicas bajan con el tiempo y afectan el ánimo', () => {
    const after = decayNeeds(base, 10, false, 'idle');
    expect(after.bladder).toBeLessThan(base.bladder);
    expect(after.bowels).toBeLessThan(base.bowels);
    // Con pipí/popó bajos, Pan se ve incómoda.
    expect(computeMood({ ...base, bladder: 20 }, 'idle', false)).toBe('incómoda');
    expect(computeMood({ ...base, bowels: 20 }, 'idle', false)).toBe('incómoda');
  });

  it('calcula el estado de ánimo visible', () => {
    const good = { hunger: 80, thirst: 80, walk: 80, exercise: 80, rest: 80, happiness: 80, bladder: 80, bowels: 80 };
    expect(computeMood(good, 'sleeping', false)).toBe('durmiendo');
    expect(computeMood(good, 'idle', false)).toBe('feliz');
    expect(computeMood({ ...good, happiness: 50 }, 'idle', false)).toBe('tranquila');
    expect(computeMood({ ...good, hunger: 10 }, 'idle', false)).toBe('triste');
    expect(computeMood({ ...good, happiness: 20 }, 'idle', false)).toBe('triste');
    expect(computeMood({ ...good, rest: 20 }, 'idle', false)).toBe('con sueño');
    expect(computeMood({ ...good, rest: 44 }, 'idle', true)).toBe('con sueño');
    expect(computeMood({ ...good, rest: 35 }, 'idle', false)).toBe('cansada');
    expect(computeMood({ ...good, hunger: 30 }, 'idle', false)).toBe('hambrienta');
    expect(computeMood({ ...good, thirst: 30 }, 'idle', false)).toBe('sedienta');
    expect(computeMood({ ...good, walk: 30 }, 'idle', false)).toBe('aburrida');
  });
});
