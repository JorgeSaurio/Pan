import { describe, expect, it } from 'vitest';
import { DOG_ENTITIES, HUMANS, specialistFor } from '../../src/config/entities';
import { DOG_IDS, HUMAN_IDS } from '../../src/config/ids';
import { createDogs } from '../../src/core/dogs-ai';

describe('entidades: fuente única de contenido', () => {
  it('cada id tiene entidad, y las colecciones derivadas coinciden en tamaño', () => {
    expect(Object.keys(DOG_ENTITIES).sort()).toEqual([...DOG_IDS].sort());
    expect(Object.keys(HUMANS).sort()).toEqual([...HUMAN_IDS].sort());
    expect(createDogs().map((d) => d.id).sort()).toEqual([...DOG_IDS].sort());
  });

  it('cada entidad conserva su propio id (sin desalinear clave y dato)', () => {
    for (const id of DOG_IDS) expect(DOG_ENTITIES[id].id).toBe(id);
    for (const id of HUMAN_IDS) expect(HUMANS[id].id).toBe(id);
  });

  it('hay exactamente un especialista por acción clave', () => {
    expect(HUMANS[specialistFor('feeding')].specialty).toBe('feeding');
    expect(HUMANS[specialistFor('walks')].specialty).toBe('walks');
    expect(HUMANS[specialistFor('comfort')].specialty).toBe('comfort');
  });

  it('las reglas por perrito se expresan como datos coherentes', () => {
    // Coco es mayor: no corre y sus umbrales están definidos.
    expect(DOG_ENTITIES.coco.rules.canRun).toBe(false);
    expect(DOG_ENTITIES.coco.rules.energyForPlay).toBeGreaterThan(0);
    // Luna usa la mecánica de confianza con topes definidos.
    expect(DOG_ENTITIES.luna.rules.trustMax).toBeDefined();
    expect(DOG_ENTITIES.luna.rules.trustForRun).toBeLessThanOrEqual(
      DOG_ENTITIES.luna.rules.trustMax ?? 0,
    );
    // Quien no tiene confianza, no arrastra campos de confianza.
    expect(DOG_ENTITIES.toby.rules.trustMax).toBeUndefined();
  });
});
