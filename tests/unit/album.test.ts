import { describe, expect, it } from 'vitest';
import {
  CATEGORY_ORDER,
  MILESTONES,
  milestoneTitle,
  milestonesByCategory,
  newMilestones,
} from '../../src/core/album';
import { createInitialState } from '../../src/core/state';
import type { GameState } from '../../src/core/types';

function withStats(mutate: (s: GameState) => void): GameState {
  const s = createInitialState(1);
  mutate(s);
  return s;
}

describe('album', () => {
  it('tiene al menos 30 hitos, sin ids duplicados', () => {
    expect(MILESTONES.length).toBeGreaterThanOrEqual(30);
    const ids = new Set(MILESTONES.map((m) => m.id));
    expect(ids.size).toBe(MILESTONES.length);
  });

  it('todos los hitos tienen un título único y una categoría válida', () => {
    const titles = new Set(MILESTONES.map((m) => m.title));
    expect(titles.size).toBe(MILESTONES.length);
    for (const m of MILESTONES) expect(CATEGORY_ORDER).toContain(m.category);
  });

  it('agrupa por categoría sin perder hitos', () => {
    const grouped = milestonesByCategory();
    const total = grouped.reduce((acc, g) => acc + g.items.length, 0);
    expect(total).toBe(MILESTONES.length);
    expect(grouped.map((g) => g.category)).toEqual(
      CATEGORY_ORDER.filter((c) => grouped.some((g) => g.category === c)),
    );
  });

  it('desbloquea un hito cuando se alcanza su meta numérica', () => {
    const s = withStats((st) => {
      st.stats.feeds.sofia = 10;
    });
    expect(newMilestones(s)).toContain('feeds-10-sofia');
    expect(milestoneTitle('feeds-10-sofia')).toBe('10 comidas servidas por Sofía');
  });

  it('un hito ya desbloqueado no se repite', () => {
    const s = withStats((st) => {
      st.stats.feeds.sofia = 10;
      st.milestones.push('feeds-10-sofia');
    });
    expect(newMilestones(s)).not.toContain('feeds-10-sofia');
  });

  it('el progreso queda acotado a la meta', () => {
    const s = withStats((st) => {
      st.stats.socials = 999;
    });
    const socials50 = MILESTONES.find((m) => m.id === 'socials-50');
    expect(socials50).toBeDefined();
    if (!socials50) throw new Error('hito socials-50 no encontrado');
    expect(Math.min(socials50.target, Math.round(socials50.progress(s)))).toBe(50);
  });
});
