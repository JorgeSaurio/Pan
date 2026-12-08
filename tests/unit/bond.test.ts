import { describe, expect, it } from 'vitest';
import { BOND } from '../../src/config/balance';
import { bondLevel, gainBond } from '../../src/core/bond';

describe('bond', () => {
  it('sube más con la especialidad y se limita a 100', () => {
    expect(gainBond(0, false, 1).bond).toBe(BOND.gainPerCare);
    expect(gainBond(0, true, 1).bond).toBe(BOND.gainSpecialty);
    expect(gainBond(99, true, 1).bond).toBe(100);
  });

  it('da un lengüetazo al cruzar un umbral', () => {
    expect(gainBond(12, false, 1).lick).toBe(true);
    expect(gainBond(0, false, 1).lick).toBe(false);
  });

  it('con vínculo máximo, lengüetazo cada N cuidados', () => {
    expect(gainBond(100, false, BOND.lickEveryAtMax).lick).toBe(true);
    expect(gainBond(100, false, BOND.lickEveryAtMax + 1).lick).toBe(false);
  });

  it('calcula el nivel de vínculo', () => {
    expect(bondLevel(0)).toBe(0);
    expect(bondLevel(40)).toBe(2);
    expect(bondLevel(100)).toBe(4);
  });
});
