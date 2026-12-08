import { describe, expect, it } from 'vitest';
import { act, createInitialState, step } from '../../src/core/state';
import type { Action, GameState } from '../../src/core/types';

type Strategy = (s: GameState) => Action | null;

/** Simula una estrategia: cada segundo, si Pan está libre, el jugador decide una acción. */
function simulate(strategy: Strategy, seconds = 600): GameState {
  let s = createInitialState(7);
  for (let t = 0; t < seconds; t++) {
    if (s.pan.activity === 'idle') {
      const action = strategy(s);
      if (action) s = act(s, action).state;
    }
    for (let i = 0; i < 10; i++) s = step(s, 0.1, { moveX: 0, moveY: 0 }).state;
  }
  return s;
}

/** Negligente: solo juega y pasea (duerme si está cansada); nunca le da comida ni agua. */
const negligent: Strategy = (s) => {
  if (s.needs.rest < 40) return { type: 'sleep' };
  return s.elapsed % 20 < 10 ? { type: 'play' } : { type: 'walk' };
};

/** Atenta: atiende primero lo que más necesita Pan. */
const attentive: Strategy = (s) => {
  const n = s.needs;
  if (n.hunger < 65) return { type: 'feed' };
  if (n.thirst < 65) return { type: 'water' };
  if (n.rest < 40) return { type: 'sleep' };
  if (n.walk < 65) return { type: 'walk' };
  if (n.exercise < 65) return { type: 'play' };
  return null;
};

describe('balance', () => {
  it('cuidar bien a Pan rinde claramente más que descuidar su comida y agua', () => {
    const bad = simulate(negligent);
    const good = simulate(attentive);
    expect(good.score).toBeGreaterThan(bad.score * 2);
    expect(good.stats.exemplary).toBeGreaterThan(0);
  });
});
