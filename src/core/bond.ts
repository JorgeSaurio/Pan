import { BOND } from '../config/balance';

export interface BondResult {
  bond: number;
  /** true si este cuidado provoca un lengüetazo de cariño. */
  lick: boolean;
}

/**
 * Sube el vínculo tras un cuidado. Pan da un lengüetazo al cruzar cada umbral
 * y, con el vínculo al máximo, cada cierto número de cuidados.
 */
export function gainBond(bond: number, specialty: boolean, careCount: number): BondResult {
  const gain = specialty ? BOND.gainSpecialty : BOND.gainPerCare;
  const next = Math.min(BOND.max, Math.max(0, bond) + gain);
  const crossed = BOND.lickThresholds.some((t) => bond < t && next >= t);
  const atMax = bond >= BOND.max && careCount > 0 && careCount % BOND.lickEveryAtMax === 0;
  return { bond: next, lick: crossed || atMax };
}

/** Nivel de vínculo (0 a 4) según los umbrales superados. Útil para la animación. */
export function bondLevel(bond: number): number {
  return BOND.lickThresholds.filter((t) => bond >= t).length;
}
