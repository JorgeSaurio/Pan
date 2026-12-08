import { HUMANS } from './content';
import { DOG_IDS, HUMAN_IDS, type GameState } from './types';

export interface Milestone {
  id: string;
  title: string;
  check: (state: GameState) => boolean;
}

const firstLicks: Milestone[] = HUMAN_IDS.map((h) => ({
  id: `first-lick-${h}`,
  title: `Primer lengüetazo para ${HUMANS[h].name}`,
  check: (s) => s.stats.licks[h] >= 1,
}));

export const MILESTONES: readonly Milestone[] = [
  ...firstLicks,
  {
    id: 'feeds-10-sofia',
    title: '10 comidas servidas por Sofía',
    check: (s) => s.stats.feeds.sofia >= 10,
  },
  {
    id: 'walks-10-tomas',
    title: '10 paseos con Tomás',
    check: (s) => s.stats.walks.tomas >= 10,
  },
  {
    id: 'naps-5-rosa',
    title: '5 siestas arrulladas por la Abuela Rosa',
    check: (s) => s.stats.naps.rosa >= 5,
  },
  {
    id: 'met-all-dogs',
    title: 'Amiga de toda la manada',
    check: (s) => DOG_IDS.every((d) => s.stats.dogsMet[d]),
  },
  {
    id: 'luna-trust',
    title: 'Luna ya confía en Pan',
    check: (s) => (s.dogs.find((d) => d.id === 'luna')?.trust ?? 0) >= 4,
  },
  {
    id: 'exemplary-1',
    title: 'Primer minuto de cuidado ejemplar',
    check: (s) => s.stats.exemplary >= 1,
  },
  {
    id: 'licks-25',
    title: '25 lengüetazos de cariño',
    check: (s) => HUMAN_IDS.reduce((sum, h) => sum + s.stats.licks[h], 0) >= 25,
  },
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
