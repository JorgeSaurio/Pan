import { describe, expect, it } from 'vitest';
import {
  applyInteraction,
  bark,
  createDogs,
  dogsInScene,
  nearestDog,
  updateDogs,
  willingness,
} from '../../src/core/dogs-ai';
import { BARK } from '../../src/config/balance';
import type { DogId, DogState, Needs } from '../../src/core/types';

const needs: Needs = {
  hunger: 50,
  thirst: 50,
  walk: 50,
  exercise: 50,
  rest: 50,
  happiness: 50,
  bladder: 80,
  bowels: 80,
};
const dog = (id: DogId, over: Partial<DogState> = {}): DogState => {
  const d = createDogs().find((x) => x.id === id);
  if (!d) throw new Error('perro inexistente');
  return { ...d, ...over };
};

describe('dogs-ai', () => {
  it('Toby juega si tiene energía', () => {
    expect(willingness(dog('toby'), 'run', needs).ok).toBe(true);
    expect(willingness(dog('toby', { energy: 5 }), 'play', needs).ok).toBe(false);
  });

  it('Luna necesita confianza para jugar y correr', () => {
    expect(willingness(dog('luna'), 'greet', needs).ok).toBe(true);
    expect(willingness(dog('luna'), 'play', needs).ok).toBe(false);
    expect(willingness(dog('luna', { trust: 2 }), 'play', needs).ok).toBe(true);
    expect(willingness(dog('luna', { trust: 2 }), 'run', needs).ok).toBe(false);
    expect(willingness(dog('luna', { trust: 4 }), 'run', needs).ok).toBe(true);
    expect(applyInteraction(dog('luna'), 'greet').trust).toBe(1);
    expect(applyInteraction(dog('luna'), 'play').trust).toBe(0.5);
  });

  it('Coco no corre y descansa si está cansado', () => {
    expect(willingness(dog('coco'), 'run', needs).ok).toBe(false);
    expect(willingness(dog('coco', { energy: 30 }), 'play', needs).ok).toBe(false);
    expect(willingness(dog('coco', { energy: 30 }), 'greet', needs).ok).toBe(true);
    expect(willingness(dog('coco', { energy: 5 }), 'greet', needs).ok).toBe(false);
    expect(willingness(dog('coco', { energy: 80 }), 'play', needs).ok).toBe(true);
  });

  it('respeta pausas y el cansancio de Pan', () => {
    expect(willingness(dog('toby', { cooldown: 2 }), 'greet', needs).ok).toBe(false);
    expect(willingness(dog('toby'), 'play', { ...needs, rest: 5 }).ok).toBe(false);
    expect(willingness(dog('toby'), 'greet', { ...needs, rest: 5 }).ok).toBe(true);
  });

  it('interactuar gasta energía y activa la pausa', () => {
    const after = applyInteraction(dog('toby'), 'run');
    expect(after.energy).toBeLessThan(100);
    expect(after.cooldown).toBeGreaterThan(0);
    expect(after.trust).toBe(0);
  });

  it('encuentra el perrito más cercano', () => {
    expect(nearestDog(createDogs(), 210, 430)?.id).toBe('toby');
    expect(nearestDog([], 0, 0)).toBeUndefined();
  });

  it('se mueven de forma determinista y recuperan energía', () => {
    const dogs = createDogs().map((d) => ({ ...d, energy: 50, cooldown: 1 }));
    const a = updateDogs(dogs, 0.5, 1, 100);
    const b = updateDogs(dogs, 0.5, 1, 100);
    expect(a).toEqual(b);
    expect(a.seed).not.toBe(1);
    let state = a;
    for (let i = 0; i < 200; i++) state = updateDogs(state.dogs, 0.1, state.seed, 800);
    expect(state.dogs.every((d) => d.energy > 50 && d.cooldown === 0)).toBe(true);
  });

  it('crea los 7 perros y los reparte por escenario', () => {
    expect(createDogs().map((d) => d.id)).toEqual([
      'toby',
      'luna',
      'coco',
      'coral',
      'marea',
      'copito',
      'canela',
    ]);
    const dogs = createDogs();
    expect(dogsInScene(dogs, 'house')).toHaveLength(0);
    expect(dogsInScene(dogs, 'park').map((d) => d.id)).toEqual(['toby', 'luna', 'coco']);
    expect(dogsInScene(dogs, 'beach').map((d) => d.id)).toEqual(['coral', 'marea']);
    expect(dogsInScene(dogs, 'paradise').map((d) => d.id)).toEqual(['copito', 'canela']);
  });

  it('los perros nuevos tienen su propia voluntad', () => {
    // Coral no juega si está nadando (poca energía).
    expect(willingness(dog('coral'), 'play', needs).ok).toBe(true);
    expect(willingness(dog('coral', { energy: 5 }), 'play', needs).ok).toBe(false);
    // Marea es mayor: no corre.
    expect(willingness(dog('marea'), 'run', needs).ok).toBe(false);
    // Copito corre si tiene energía suficiente.
    expect(willingness(dog('copito', { energy: 10 }), 'run', needs).ok).toBe(false);
    expect(willingness(dog('copito'), 'run', needs).ok).toBe(true);
    // Canela es sociable.
    expect(willingness(dog('canela'), 'play', needs).ok).toBe(true);
  });

  it('el ladrido es controlado: máximo 4 seguidos y luego descanso', () => {
    let d = dog('toby');
    for (let i = 0; i < BARK.maxInRow; i++) {
      const r = bark(d);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.dog.barkCooldown).toBeGreaterThan(0);
      d = r.dog;
      // Simula la pausa entre ladridos (pasa el cooldown corto).
      d = { ...d, barkCooldown: 0, barkIdle: 0 };
    }
    // Tras 4 seguidos, el próximo debe esperar un descanso.
    d = { ...d, barkCooldown: BARK.restSeconds };
    const rested = bark(d);
    expect(rested.ok).toBe(false);
    if (!rested.ok) expect(rested.reason).toBe('resting');
  });

  it('no se le puede forzar a ladrar: respeta la pausa entre ladridos', () => {
    const first = bark(dog('toby'));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const spam = bark(first.dog);
    expect(spam.ok).toBe(false);
    if (!spam.ok) expect(spam.reason).toBe('gap');
  });

  it('un perrito agotado no ladra', () => {
    const r = bark(dog('toby', { energy: 5 }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('tired');
  });

  it('la racha se reinicia tras un tiempo sin ladrar', () => {
    let d: DogState = { ...dog('toby'), barksInRow: 3, barkCooldown: 0, barkIdle: 0 };
    const moved = updateDogs([d], BARK.chainIdleSeconds + 0.5, 1, 100);
    d = moved.dogs[0] as DogState;
    expect(d.barksInRow).toBe(0);
  });
});
