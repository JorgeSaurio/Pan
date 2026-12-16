/**
 * Funciones puras de presentación: traducen el estado del núcleo a los datos que
 * muestran el resumen de sesión y otros paneles. Sin DOM ni acceso a `window`,
 * para poder probarlas en aislamiento y reutilizarlas desde cualquier capa.
 */
import { CARE_TIPS } from '../core/content';
import { nextRandom } from '../core/rng';
import { HUMAN_IDS, type GameState } from '../core/types';

/** Total de lengüetazos recibidos sumando a los tres cuidadores. */
export function totalLicks(state: GameState): number {
  return HUMAN_IDS.reduce((sum, h) => sum + state.stats.licks[h], 0);
}

/** Datos de la sesión que se arrastran entre el inicio y el resumen. */
export interface SessionStart {
  startScore: number;
  startLicks: number;
  startMilestones: string[];
  seed: number;
}

/** Lo que muestra la pantalla de resumen, ya calculado a partir del estado final. */
export interface SessionSummary {
  /** Puntos ganados en esta sesión; nunca negativo. */
  pointsThisSession: number;
  /** Puntaje total acumulado (fuente de verdad). */
  totalScore: number;
  /** Lengüetazos recibidos en esta sesión. */
  licksThisSession: number;
  /** Hitos desbloqueados en esta sesión (ids, aún sin título). */
  newMilestones: string[];
}

/** Deriva el resumen de sesión comparando el estado final con el inicio de la sesión. */
export function buildSessionSummary(state: GameState, session: SessionStart): SessionSummary {
  return {
    pointsThisSession: Math.max(0, state.score - session.startScore),
    totalScore: state.score,
    licksThisSession: totalLicks(state) - session.startLicks,
    newMilestones: state.milestones.filter((m) => !session.startMilestones.includes(m)),
  };
}

/**
 * Elige un consejo real de cuidado animal de forma determinista a partir de la semilla
 * de la sesión y el tiempo jugado. Pura: mismo estado → mismo consejo (reproducible en tests).
 */
export function pickCareTip(seed: number, elapsed: number): string {
  const [roll] = nextRandom(seed ^ Math.floor(elapsed * 1000));
  return CARE_TIPS[Math.floor(roll * CARE_TIPS.length)] ?? CARE_TIPS[0] ?? '';
}
