/** Generador pseudoaleatorio determinista (mulberry32). Devuelve [valor 0–1, nueva semilla]. */
export function nextRandom(seed: number): [number, number] {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, next];
}

/**
 * Semilla para una partida nueva. Única fuente de azar del juego: usa
 * `crypto.getRandomValues` cuando existe y cae a `Math.random` si no.
 */
export function newSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  }
  return Math.floor(Math.random() * 0xffffffff);
}
