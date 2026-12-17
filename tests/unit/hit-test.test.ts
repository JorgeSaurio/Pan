import { describe, expect, it } from 'vitest';
import { dogAt, hitTest, houseObjectAt } from '../../src/app/hit-test';
import { HOUSE_SPOTS } from '../../src/config/balance';
import { createDogs } from '../../src/core/dogs-ai';
import { createInitialState } from '../../src/core/state';
import type { GameState } from '../../src/core/types';

const state = (over: Partial<GameState> = {}): GameState => ({ ...createInitialState(), ...over });

describe('hit-testing del canvas', () => {
  it('en la casa no hay perros que tocar', () => {
    const s = state({ scene: 'house' });
    expect(dogAt(s, 200, 380)).toBeNull();
  });

  it('encuentra el perrito cuyo cuerpo contiene el punto', () => {
    const s = state({ scene: 'park' });
    const toby = createDogs().find((d) => d.id === 'toby');
    if (!toby) throw new Error('sin toby');
    // Centro visible del cuerpo (los pies están en y=430).
    const cx = toby.x;
    const cy = toby.y - 42 * 1.05;
    expect(dogAt(s, cx, cy)).toBe('toby');
    // Un punto lejano no toca a nadie.
    expect(dogAt(s, 5, 5)).toBeNull();
  });

  it('reconoce el plato, el bebedero y la cama de la casa', () => {
    const s = state({ scene: 'house' });
    expect(houseObjectAt(s, HOUSE_SPOTS.bowl.x, HOUSE_SPOTS.bowl.y)).toEqual({
      kind: 'object',
      object: 'bowl',
    });
    expect(houseObjectAt(s, HOUSE_SPOTS.water.x, HOUSE_SPOTS.water.y)).toEqual({
      kind: 'object',
      object: 'water',
    });
    expect(houseObjectAt(s, HOUSE_SPOTS.bed.x, HOUSE_SPOTS.bed.y)).toEqual({
      kind: 'object',
      object: 'bed',
    });
    expect(houseObjectAt(s, 0, 0)).toBeNull();
  });

  it('los objetos de la casa no existen fuera de casa', () => {
    const s = state({ scene: 'park' });
    expect(houseObjectAt(s, HOUSE_SPOTS.bowl.x, HOUSE_SPOTS.bowl.y)).toBeNull();
  });

  it('hitTest prioriza al perrito sobre los objetos', () => {
    const s = state({ scene: 'park' });
    const toby = createDogs().find((d) => d.id === 'toby');
    if (!toby) throw new Error('sin toby');
    expect(hitTest(s, toby.x, toby.y - 42 * 1.05)).toEqual({ kind: 'dog', dog: 'toby' });
    const house = state({ scene: 'house' });
    expect(hitTest(house, HOUSE_SPOTS.bowl.x, HOUSE_SPOTS.bowl.y)).toEqual({
      kind: 'object',
      object: 'bowl',
    });
    expect(hitTest(house, 0, 0)).toBeNull();
  });
});
