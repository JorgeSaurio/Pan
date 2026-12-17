import { SCENE_ORDER, SCENES } from '../config/balance';
import type { Scene } from './types';

/** Puntaje mínimo para entrar a un escenario. */
export function sceneMinScore(scene: Scene): number {
  return SCENES[scene].minScore;
}

/** ¿Está desbloqueado el escenario con el puntaje actual? */
export function sceneAvailable(scene: Scene, score: number): boolean {
  return score >= SCENES[scene].minScore;
}

/** Escenarios desbloqueados con el puntaje actual, en orden. */
export function availableScenes(score: number): Scene[] {
  return SCENE_ORDER.filter((s) => sceneAvailable(s, score));
}

/**
 * Siguiente escenario al viajar. Recorre el orden y salta los bloqueados;
 * si no hay otro disponible, se queda donde está.
 */
export function nextScene(current: Scene, score: number): Scene {
  const start = SCENE_ORDER.indexOf(current);
  for (let i = 1; i <= SCENE_ORDER.length; i++) {
    const candidate = SCENE_ORDER[(start + i) % SCENE_ORDER.length];
    if (candidate && sceneAvailable(candidate, score)) return candidate;
  }
  return current;
}
