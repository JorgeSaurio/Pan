import { DAY_LENGTH_SECONDS } from '../config/balance';
import { DOG_ENTITIES } from '../config/entities';
import { HUMANS } from './content';
import { DOG_IDS, HUMAN_IDS, type DogId, type GameState, type HumanId } from './types';

export type MilestoneCategory = 'cuidado' | 'vinculo' | 'social' | 'maestria' | 'constancia';

export const CATEGORY_ORDER: readonly MilestoneCategory[] = [
  'cuidado',
  'vinculo',
  'social',
  'maestria',
  'constancia',
];

export const CATEGORY_LABEL: Record<MilestoneCategory, string> = {
  cuidado: 'Cuidado diario',
  vinculo: 'Vínculo y cariño',
  social: 'Vida social',
  maestria: 'Maestría',
  constancia: 'Constancia',
};

export interface Milestone {
  id: string;
  title: string;
  category: MilestoneCategory;
  /** Meta numérica, para mostrar el progreso (p. ej. 7/10). */
  target: number;
  /** Valor actual del progreso hacia la meta. */
  progress: (state: GameState) => number;
  check: (state: GameState) => boolean;
}

const sumHuman = (rec: Record<HumanId, number>): number =>
  HUMAN_IDS.reduce((acc, h) => acc + rec[h], 0);

/** Crea un hito numérico: se cumple cuando `get(state) >= target`. */
function counted(
  id: string,
  title: string,
  category: MilestoneCategory,
  target: number,
  get: (state: GameState) => number,
): Milestone {
  return { id, title, category, target, progress: get, check: (s) => get(s) >= target };
}

/** Al primer perrito que usa mecánica de confianza (hoy Luna) se le asocian estos hitos. */
const trustDogId =
  DOG_IDS.find((id) => DOG_ENTITIES[id].rules.trustMax !== undefined) ?? (DOG_IDS[0] as DogId);
const trustDogName = DOG_ENTITIES[trustDogId].name;
const dogTrust = (s: GameState): number => s.dogs.find((d) => d.id === trustDogId)?.trust ?? 0;
const minBond = (s: GameState): number => Math.min(...HUMAN_IDS.map((h) => s.bonds[h]));
const maxBond = (s: GameState): number => Math.max(...HUMAN_IDS.map((h) => s.bonds[h]));

const firstLicks: Milestone[] = HUMAN_IDS.map((h) =>
  counted(`first-lick-${h}`, `Primer lengüetazo para ${HUMANS[h].name}`, 'vinculo', 1, (s) => s.stats.licks[h]),
);

export const MILESTONES: readonly Milestone[] = [
  // --- Cuidado diario ---
  counted('feeds-10-sofia', '10 comidas servidas por Sofía', 'cuidado', 10, (s) => s.stats.feeds.sofia),
  counted('feeds-25', '25 comidas servidas', 'cuidado', 25, (s) => sumHuman(s.stats.feeds)),
  counted('walks-10-tomas', '10 paseos con Tomás', 'cuidado', 10, (s) => s.stats.walks.tomas),
  counted('walks-15', '15 paseos completados', 'cuidado', 15, (s) => sumHuman(s.stats.walks)),
  counted('naps-5-rosa', '5 siestas arrulladas por la Abuela Rosa', 'cuidado', 5, (s) => s.stats.naps.rosa),
  counted('naps-12', 'Una docena de siestas', 'cuidado', 12, (s) => sumHuman(s.stats.naps)),
  counted('care-50', '50 cuidados a Pan', 'cuidado', 50, (s) => sumHuman(s.stats.careActions)),
  counted('care-150', '150 cuidados a Pan', 'cuidado', 150, (s) => sumHuman(s.stats.careActions)),

  // --- Vínculo y cariño ---
  ...firstLicks,
  counted('licks-25', '25 lengüetazos de cariño', 'vinculo', 25, (s) => sumHuman(s.stats.licks)),
  counted('licks-100', '100 lengüetazos de cariño', 'vinculo', 100, (s) => sumHuman(s.stats.licks)),
  counted('bond-100-any', 'Un vínculo inquebrantable', 'vinculo', 100, maxBond),
  counted('all-bonds-50', '50 de vínculo con las tres personas', 'vinculo', 50, minBond),

  // --- Vida social ---
  {
    id: 'met-all-dogs',
    title: 'Amiga de toda la manada',
    category: 'social',
    target: DOG_IDS.length,
    progress: (s) => DOG_IDS.filter((d) => s.stats.dogsMet[d]).length,
    check: (s) => DOG_IDS.every((d) => s.stats.dogsMet[d]),
  },
  counted('luna-trust', `${trustDogName} ya confía en Pan`, 'social', 4, dogTrust),
  counted('luna-trust-max', `${trustDogName} confía del todo en Pan`, 'social', 10, dogTrust),
  counted('socials-25', '25 encuentros con la manada', 'social', 25, (s) => s.stats.socials),
  counted('socials-50', '50 encuentros con la manada', 'social', 50, (s) => s.stats.socials),
  counted('socials-100', '100 encuentros con la manada', 'social', 100, (s) => s.stats.socials),

  // --- Maestría ---
  counted('exemplary-1', 'Primer minuto de cuidado ejemplar', 'maestria', 1, (s) => s.stats.exemplary),
  counted('exemplary-5', '5 minutos de cuidado ejemplar', 'maestria', 5, (s) => s.stats.exemplary),
  counted('exemplary-15', '15 minutos de cuidado ejemplar', 'maestria', 15, (s) => s.stats.exemplary),
  counted('score-500', '500 puntos de cuidado', 'maestria', 500, (s) => s.score),
  counted('score-1500', '1.500 puntos de cuidado', 'maestria', 1500, (s) => s.score),
  counted('score-3000', '3.000 puntos de cuidado', 'maestria', 3000, (s) => s.score),

  // --- Constancia ---
  counted('play-5min', '5 minutos al cuidado de Pan', 'constancia', 300, (s) => s.elapsed),
  counted('play-15min', '15 minutos al cuidado de Pan', 'constancia', 900, (s) => s.elapsed),
  counted('day-cycle-1', 'Un ciclo de día y noche', 'constancia', DAY_LENGTH_SECONDS, (s) => s.elapsed),
  counted('day-cycle-3', 'Tres ciclos completos', 'constancia', DAY_LENGTH_SECONDS * 3, (s) => s.elapsed),
];

/** Devuelve los hitos recién cumplidos que aún no estaban desbloqueados. */
export function newMilestones(state: GameState): string[] {
  return MILESTONES.filter((m) => !state.milestones.includes(m.id) && m.check(state)).map(
    (m) => m.id,
  );
}

export function milestoneTitle(id: string): string {
  return MILESTONES.find((m) => m.id === id)?.title ?? id;
}

export function milestonesByCategory(): { category: MilestoneCategory; items: Milestone[] }[] {
  return CATEGORY_ORDER.map((category) => ({
    category,
    items: MILESTONES.filter((m) => m.category === category),
  })).filter((group) => group.items.length > 0);
}
