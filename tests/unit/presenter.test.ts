import { describe, expect, it } from 'vitest';
import { buildSessionSummary, pickCareTip, totalLicks } from '../../src/app/presenter';
import { CARE_TIPS } from '../../src/core/content';
import { createInitialState } from '../../src/core/state';
import type { GameState } from '../../src/core/types';

const withStats = (over: Partial<GameState>): GameState => ({ ...createInitialState(), ...over });

describe('presenter: datos del resumen de sesión', () => {
  it('totalLicks suma los lengüetazos de las tres personas', () => {
    const s = withStats({
      stats: { ...createInitialState().stats, licks: { sofia: 3, tomas: 5, rosa: 2 } },
    });
    expect(totalLicks(s)).toBe(10);
  });

  it('deriva los puntos de la sesión sin bajar de 0', () => {
    const s = withStats({ score: 40 });
    const summary = buildSessionSummary(s, {
      startScore: 100,
      startLicks: 0,
      startMilestones: [],
      seed: 1,
    });
    expect(summary.pointsThisSession).toBe(0);
    expect(summary.totalScore).toBe(40);
  });

  it('cuenta solo los hitos y lengüetazos nuevos de esta sesión', () => {
    const s = withStats({
      score: 30,
      milestones: ['old', 'new-1', 'new-2'],
      stats: { ...createInitialState().stats, licks: { sofia: 4, tomas: 4, rosa: 4 } },
    });
    const summary = buildSessionSummary(s, {
      startScore: 10,
      startLicks: 9,
      startMilestones: ['old'],
      seed: 1,
    });
    expect(summary.pointsThisSession).toBe(20);
    expect(summary.licksThisSession).toBe(3);
    expect(summary.newMilestones).toEqual(['new-1', 'new-2']);
  });
});

describe('presenter: consejo de cuidado', () => {
  it('es determinista para la misma semilla y tiempo', () => {
    expect(pickCareTip(7, 123.4)).toBe(pickCareTip(7, 123.4));
  });

  it('siempre devuelve un consejo válido del catálogo', () => {
    for (let seed = 0; seed < 50; seed++) {
      expect(CARE_TIPS).toContain(pickCareTip(seed, seed * 3.7));
    }
  });
});
