import { describe, expect, it } from 'vitest';
import { availableScenes, nextScene, sceneAvailable, sceneMinScore } from '../../src/core/scene-access';

describe('scene-access: desbloqueo de escenarios', () => {
  it('casa y parque siempre están disponibles; playa y paraíso por puntaje', () => {
    expect(sceneAvailable('house', 0)).toBe(true);
    expect(sceneAvailable('park', 0)).toBe(true);
    expect(sceneAvailable('beach', 149)).toBe(false);
    expect(sceneAvailable('beach', 150)).toBe(true);
    expect(sceneAvailable('paradise', 249)).toBe(false);
    expect(sceneAvailable('paradise', 250)).toBe(true);
  });

  it('expone los umbrales correctos', () => {
    expect(sceneMinScore('beach')).toBe(150);
    expect(sceneMinScore('paradise')).toBe(250);
  });

  it('lista los escenarios disponibles según el puntaje', () => {
    expect(availableScenes(0)).toEqual(['house', 'park']);
    expect(availableScenes(150)).toEqual(['house', 'park', 'beach']);
    expect(availableScenes(999)).toEqual(['house', 'park', 'beach', 'paradise']);
  });

  it('el viaje salta escenarios bloqueados y es circular', () => {
    // Con poco puntaje solo alterna casa <-> parque.
    expect(nextScene('house', 0)).toBe('park');
    expect(nextScene('park', 0)).toBe('house');
    // Con 150 se abre la playa: parque -> playa -> casa.
    expect(nextScene('park', 150)).toBe('beach');
    expect(nextScene('beach', 150)).toBe('house');
    // Con 250 entra el paraíso.
    expect(nextScene('beach', 250)).toBe('paradise');
    expect(nextScene('paradise', 250)).toBe('house');
  });

  it('si no hay otro escenario disponible, vuelve al más básico', () => {
    // Casa y parque siempre están disponibles, así que el viaje nunca deja a Pan bloqueada.
    expect(nextScene('beach', 0)).toBe('house');
  });
});
