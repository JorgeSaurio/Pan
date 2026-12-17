import { describe, expect, it } from 'vitest';
import { ACTIVITY_SECONDS, DAY_LENGTH_SECONDS, POINTS, SNACK, THRESHOLDS } from '../../src/config/balance';
import { milestoneTitle } from '../../src/core/album';
import { act, createInitialState, step } from '../../src/core/state';
import type { Action, DogId, GameState, Needs } from '../../src/core/types';

const still = { moveX: 0, moveY: 0 };
const withNeeds = (over: Partial<Needs>, s = createInitialState()): GameState => ({
  ...s,
  needs: { ...s.needs, ...over },
});
const run = (s: GameState, seconds: number, dt = 0.1): GameState => {
  let st = s;
  for (let t = 0; t < seconds; t += dt) st = step(st, dt, still).state;
  return st;
};
const doAct = (s: GameState, a: Action) => act(s, a);

describe('state: acciones de cuidado', () => {
  it('alimentar con hambre suma puntos y bonus de Sofía', () => {
    const r = doAct(withNeeds({ hunger: 40 }), { type: 'feed' });
    expect(r.state.score).toBe(11);
    expect(r.state.pan.activity).toBe('eating');
    expect(r.state.needs.hunger).toBeGreaterThan(40);
    expect(r.state.stats.feeds.sofia).toBe(1);
  });

  it('alimentar sin hambre no suma; sobrealimentar resta sin bajar de 0', () => {
    expect(doAct(withNeeds({ hunger: 80 }), { type: 'feed' }).state.score).toBe(0);
    const over = doAct({ ...withNeeds({ hunger: 95 }), score: 3 }, { type: 'feed' });
    expect(over.state.score).toBe(0);
    expect(over.events.some((e) => e.type === 'tip')).toBe(true);
  });

  it('dar agua con y sin sed', () => {
    expect(doAct(withNeeds({ thirst: 30 }), { type: 'water' }).state.score).toBe(6);
    const full = doAct(withNeeds({ thirst: 90 }), { type: 'water' });
    expect(full.state.score).toBe(0);
    expect(full.state.pan.activity).toBe('idle');
  });

  it('pasear suma puntos al completar el paseo', () => {
    const start = doAct(createInitialState(), { type: 'walk' }).state;
    expect(start.scene).toBe('park');
    expect(start.score).toBe(0);
    const end = run(start, ACTIVITY_SECONDS.walking + 0.5);
    expect(end.pan.activity).toBe('idle');
    expect(end.score).toBeGreaterThanOrEqual(POINTS.walk);
    expect(end.stats.walks.sofia).toBe(1);
  });

  it('con Tomás el paseo es más largo y rinde más', () => {
    const s = { ...createInitialState(), activeHuman: 'tomas' as const };
    const start = doAct(s, { type: 'walk' }).state;
    expect(start.pan.activityTotal).toBe(ACTIVITY_SECONDS.walkingLong);
    const sofia = run(doAct(createInitialState(), { type: 'walk' }).state, 13);
    const tomas = run(start, 13);
    expect(tomas.needs.walk).toBeGreaterThan(sofia.needs.walk);
  });

  it('no pasea agotada', () => {
    const r = doAct(withNeeds({ rest: 5 }), { type: 'walk' });
    expect(r.state.pan.activity).toBe('idle');
  });

  it('jugar suma; jugar agotada resta', () => {
    expect(doAct(createInitialState(), { type: 'play' }).state.score).toBe(POINTS.play);
    const tired = doAct({ ...withNeeds({ rest: 10 }), score: 20 }, { type: 'play' });
    expect(tired.state.score).toBe(20 + POINTS.exhaustedPlayPenalty);
  });

  it('dormir cansada suma al completar la siesta, y Rosa la duerme más rápido', () => {
    const s = withNeeds({ rest: 30 });
    const r = doAct(s, { type: 'sleep' });
    expect(r.state.score).toBe(0);
    expect(r.state.pan.activity).toBe('sleeping');
    const done = run(r.state, ACTIVITY_SECONDS.sleeping + 0.5);
    expect(done.score).toBeGreaterThanOrEqual(POINTS.sleep);
    expect(done.stats.naps.sofia).toBe(1);
    const rosa = doAct({ ...s, activeHuman: 'rosa' }, { type: 'sleep' }).state;
    expect(rosa.pan.activityTotal).toBe(ACTIVITY_SECONDS.sleepingFast);
  });

  it('despertarla antes resta y no acredita siesta, vínculo ni puntos', () => {
    const asleep = doAct({ ...withNeeds({ rest: 30 }), score: 10 }, { type: 'sleep' }).state;
    const woke = doAct(asleep, { type: 'feed' }).state;
    expect(woke.pan.activity).toBe('idle');
    expect(woke.score).toBe(10 + POINTS.earlyWakePenalty);
    expect(woke.stats.naps.sofia).toBe(0);
    expect(woke.bonds.sofia).toBe(0);
  });

  it('dormir sin sueño no ocurre; la siesta completa restaura descanso', () => {
    expect(doAct(withNeeds({ rest: 95 }), { type: 'sleep' }).state.pan.activity).toBe('idle');
    const asleep = doAct(withNeeds({ rest: 20 }), { type: 'sleep' }).state;
    const after = run(asleep, ACTIVITY_SECONDS.sleeping + 0.5);
    expect(after.needs.rest).toBeGreaterThan(80);
    expect(after.pan.activity).toBe('idle');
  });

  it('mientras está ocupada no acepta otra acción', () => {
    const busy = doAct(createInitialState(), { type: 'play' }).state;
    const r = doAct(busy, { type: 'water' });
    expect(r.state).toBe(busy);
  });

  it('cambia de humano en orden o directamente', () => {
    const s = createInitialState();
    expect(doAct(s, { type: 'switchHuman' }).state.activeHuman).toBe('tomas');
    expect(doAct(s, { type: 'switchHuman', human: 'rosa' }).state.activeHuman).toBe('rosa');
    const fromRosa = { ...s, activeHuman: 'rosa' as const };
    expect(doAct(fromRosa, { type: 'switchHuman' }).state.activeHuman).toBe('sofia');
    const sleeping = doAct(withNeeds({ rest: 20 }), { type: 'sleep' }).state;
    expect(doAct(sleeping, { type: 'switchHuman' }).state.pan.activity).toBe('sleeping');
  });

  it('viaja entre casa y parque', () => {
    const park = doAct(createInitialState(), { type: 'travel' }).state;
    expect(park.scene).toBe('park');
    expect(doAct(park, { type: 'travel' }).state.scene).toBe('house');
  });
});

describe('state: socialización', () => {
  it('saludar a Toby suma puntos y lo registra', () => {
    const r = doAct(createInitialState(), { type: 'social', dog: 'toby', kind: 'greet' });
    expect(r.state.score).toBe(POINTS.social);
    expect(r.state.stats.dogsMet.toby).toBe(true);
    expect(r.state.pan.partner).toBe('toby');
  });

  it('correr con Toby (dispuesto) suma puntos y aplica el efecto de carrera', () => {
    const r = doAct(createInitialState(), { type: 'social', dog: 'toby', kind: 'run' });
    expect(r.state.score).toBe(POINTS.social);
    expect(r.state.pan.partner).toBe('toby');
    expect(r.events.some((e) => e.type === 'points')).toBe(true);
  });

  it('jugar con Toby (dispuesto) suma puntos', () => {
    const r = doAct(createInitialState(), { type: 'social', dog: 'toby', kind: 'play' });
    expect(r.state.score).toBe(POINTS.social);
    expect(r.state.pan.partner).toBe('toby');
  });

  it('forzar a Luna no ocurre y da un consejo, sin castigo', () => {
    const r = doAct(
      { ...createInitialState(), score: 5 },
      { type: 'social', dog: 'luna', kind: 'run' },
    );
    expect(r.state.score).toBe(5);
    expect(r.events.some((e) => e.type === 'tip')).toBe(true);
  });

  it('socializa con el más cercano y lo sigue', () => {
    const s: GameState = {
      ...createInitialState(),
      scene: 'park',
      pan: { ...createInitialState().pan, x: 650, y: 470 },
    };
    const r = doAct(s, { type: 'social', dog: 'nearest', kind: 'play' });
    expect(r.state.pan.partner).toBe('coco');
    const later = run(r.state, 1);
    expect(later.pan.partner).toBe('coco');
    expect(run(later, 3).pan.partner).toBeNull();
  });

  it('desbloquea el hito de toda la manada (todos los perros de todos los escenarios)', () => {
    let s = createInitialState();
    // La manada completa abarca perros del parque, la playa y el paraíso.
    const byScene: Record<string, readonly DogId[]> = {
      park: ['toby', 'luna', 'coco'],
      beach: ['coral', 'marea'],
      paradise: ['copito', 'canela'],
    };
    for (const [scene, ids] of Object.entries(byScene)) {
      s = { ...s, scene: scene as GameState['scene'] };
      // La playa/paraíso requieren puntaje solo para viajar; aquí simulamos estar allí.
      for (const dog of ids) {
        s = doAct(s, { type: 'social', dog, kind: 'greet' }).state;
        s = run(s, 5);
      }
    }
    expect(s.milestones).toContain('met-all-dogs');
    expect(milestoneTitle('met-all-dogs')).toMatch(/manada/);
    expect(milestoneTitle('desconocido')).toBe('desconocido');
  });
});

describe('state: tiempo, vínculo y límites', () => {
  it('step sin tiempo no cambia nada', () => {
    const s = createInitialState();
    expect(step(s, 0, still).state).toBe(s);
  });

  it('mueve a Pan dentro de los límites', () => {
    let s = createInitialState();
    for (let i = 0; i < 100; i++) s = step(s, 0.1, { moveX: -1, moveY: 1 }).state;
    expect(s.pan.x).toBeGreaterThanOrEqual(40);
    expect(s.pan.y).toBeLessThanOrEqual(500);
    expect(s.pan.facing).toBe(-1);
  });

  it('el descuido resta puntos pero nunca bajo 0 y las barras quedan en rango', () => {
    let s = { ...createInitialState(), score: 12 };
    s = run(s, 600, 0.5);
    expect(s.score).toBe(0);
    expect(Object.values(s.needs).every((v) => v >= 0 && v <= 100)).toBe(true);
  });

  it('el bono de cuidado ejemplar se otorga', () => {
    const good = withNeeds({
      hunger: 100,
      thirst: 100,
      walk: 100,
      exercise: 100,
      rest: 100,
      happiness: 100,
    });
    const s = run(good, 61, 0.5);
    expect(s.stats.exemplary).toBe(1);
    expect(s.milestones).toContain('exemplary-1');
  });

  it('el vínculo produce lengüetazos y hitos', () => {
    let s = { ...createInitialState(), bonds: { sofia: 12, tomas: 0, rosa: 0 } };
    const r = doAct(withNeeds({ hunger: 30 }, s), { type: 'feed' });
    s = r.state;
    expect(r.events.some((e) => e.type === 'lick')).toBe(true);
    expect(s.stats.licks.sofia).toBe(1);
    expect(s.milestones).toContain('first-lick-sofia');
    expect(s.pan.lickLeft).toBeGreaterThan(0);
  });

  it('el ciclo día/noche avanza y da la vuelta', () => {
    const s = run(createInitialState(), 240, 0.5);
    expect(s.dayPhase).toBeGreaterThanOrEqual(0);
    expect(s.dayPhase).toBeLessThan(1);
  });
});

describe('state: premios (snack)', () => {
  it('un premio suma 15 puntos extra y un poco de felicidad', () => {
    const r = doAct(createInitialState(), { type: 'snack' });
    expect(r.state.score).toBe(POINTS.snack);
    expect(r.state.snackFoodToday).toBeGreaterThan(0);
    expect(r.state.needs.happiness).toBeGreaterThan(createInitialState().needs.happiness);
  });

  it('los premios se topan al 10 % de la comida diaria', () => {
    let s = createInitialState();
    // Muchos premios seguidos en el mismo día: deja de dar puntos al agotar el cupo.
    for (let i = 0; i < 10; i++) s = doAct(s, { type: 'snack' }).state;
    const cap = Math.floor(SNACK.dailyFoodUnits * SNACK.dailyFoodFraction);
    expect(s.snackFoodToday).toBeLessThanOrEqual(cap);
    const before = s.score;
    const blocked = doAct(s, { type: 'snack' });
    expect(blocked.state.score).toBe(before);
    expect(blocked.events.some((e) => e.type === 'tip')).toBe(true);
  });

  it('el cupo de premios se reinicia al cambiar el día de juego', () => {
    let s = createInitialState();
    for (let i = 0; i < 10; i++) s = doAct(s, { type: 'snack' }).state;
    const fullDay = s.snackFoodToday;
    // Avanza más de un día completo de juego.
    s = run(s, DAY_LENGTH_SECONDS + 1, 0.5);
    expect(s.snackDay).toBeGreaterThanOrEqual(1);
    expect(s.snackFoodToday).toBeLessThan(fullDay);
  });
});

describe('state: ladrido por click (controlado)', () => {
  it('hacer click en un perrito presente lo hace ladrar', () => {
    const s: GameState = { ...createInitialState(), scene: 'park' };
    const r = doAct(s, { type: 'bark', dog: 'toby' });
    expect(r.events.some((e) => e.type === 'sound' && e.name === 'bark')).toBe(true);
    expect(r.state.dogs.find((d) => d.id === 'toby')?.barksInRow).toBe(1);
    // No altera la actividad de Pan: ladrar es del perrito, no de Pan.
    expect(r.state.pan.activity).toBe('idle');
  });

  it('no se puede obligar a ladrar: spam da consejo y no suma racha', () => {
    const s: GameState = { ...createInitialState(), scene: 'park' };
    const first = doAct(s, { type: 'bark', dog: 'toby' }).state;
    const again = doAct(first, { type: 'bark', dog: 'toby' });
    expect(again.events.some((e) => e.type === 'tip')).toBe(true);
    expect(again.state.dogs.find((d) => d.id === 'toby')?.barksInRow).toBe(1);
  });

  it('un perrito que no está en el escenario no ladra', () => {
    const s: GameState = { ...createInitialState(), scene: 'park' };
    const before = s.dogs.find((d) => d.id === 'coral')?.barksInRow;
    const r = doAct(s, { type: 'bark', dog: 'coral' });
    expect(r.state.dogs.find((d) => d.id === 'coral')?.barksInRow).toBe(before);
    expect(r.events).toHaveLength(0);
  });
});

describe('state: necesidades fisiológicas (pipí/popó)', () => {
  it('aliviar a tiempo suma puntos y rellena las necesidades', () => {
    const s = withNeeds({ bladder: 10, bowels: 10 });
    const r = doAct(s, { type: 'relieve' });
    expect(r.state.needs.bladder).toBeGreaterThan(90);
    expect(r.state.needs.bowels).toBeGreaterThan(90);
    expect(r.state.score).toBe(POINTS.relieve);
    expect(r.events.some((e) => e.type === 'info')).toBe(true);
  });

  it('aliviar sin necesidad no suma puntos', () => {
    const s = withNeeds({ bladder: 90, bowels: 90 });
    const r = doAct(s, { type: 'relieve' });
    expect(r.state.score).toBe(0);
    expect(r.events.some((e) => e.type === 'info')).toBe(true);
  });

  it('al cruzar el umbral bajo aparece un aviso', () => {
    // Un paso de tiempo que baja la barriga por debajo del umbral dispara el aviso.
    const low = step(withNeeds({ bladder: THRESHOLDS.bladderWarnBelow + 0.05 }), 1, still);
    expect(low.events.some((e) => e.type === 'tip')).toBe(true);
  });
});

describe('state: escenarios desbloqueables', () => {
  it('con 150 puntos el viaje abre la playa', () => {
    const s = { ...createInitialState(), score: 150 };
    const r = doAct(s, { type: 'travel' });
    expect(r.state.scene).toBe('park');
    const toBeach = doAct(r.state, { type: 'travel' });
    expect(toBeach.state.scene).toBe('beach');
  });

  it('con 250 puntos se llega al paraíso perruno', () => {
    let s: GameState = { ...createInitialState(), score: 250 };
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      s = doAct(s, { type: 'travel' }).state;
      seen.push(s.scene);
    }
    expect(seen).toContain('beach');
    expect(seen).toContain('paradise');
  });

  it('sin 150 puntos no se puede entrar a la playa', () => {
    let s = { ...createInitialState(), score: 149 };
    for (let i = 0; i < 6; i++) s = doAct(s, { type: 'travel' }).state;
    expect(s.scene).not.toBe('beach');
    expect(s.scene).not.toBe('paradise');
  });

  it('se puede socializar (jugar con perritos) en la playa', () => {
    const s: GameState = { ...createInitialState(), score: 150, scene: 'beach' };
    const r = doAct(s, { type: 'social', dog: 'coral', kind: 'greet' });
    expect(r.state.scene).toBe('beach');
    expect(r.state.pan.partner).toBe('coral');
    expect(r.state.stats.dogsMet.coral).toBe(true);
  });
});

describe('regresiones de la auditoría', () => {
  it('la tecla 6 desde casa elige un perrito dispuesto y que dé puntos', () => {
    const s = createInitialState();
    const busy = {
      ...s,
      dogs: s.dogs.map((d) => (d.id === 'toby' ? { ...d, socialReady: 30 } : d)),
    };
    const r = doAct(busy, { type: 'social', dog: 'nearest', kind: 'play' }).state;
    // Toby no da puntos y Luna no juega sin confianza: queda Coco.
    expect(r.pan.partner).toBe('coco');
    expect(r.scene).toBe('park');
  });

  it('pasear o jugar sin necesitarlo no suma puntos ni vínculo', () => {
    const full = withNeeds({ walk: 95, exercise: 95 });
    const play = doAct(full, { type: 'play' });
    expect(play.state.score).toBe(0);
    expect(play.state.bonds.sofia).toBe(0);
    expect(play.events.some((e) => e.type === 'tip')).toBe(true);
    const walked = run(doAct(full, { type: 'walk' }).state, ACTIVITY_SECONDS.walking + 0.5);
    expect(walked.stats.walks.sofia).toBe(0);
    expect(walked.bonds.sofia).toBe(0);
  });

  it('saludar en rotación no permite farmear puntos', () => {
    let s = createInitialState();
    for (let i = 0; i < 20; i++) {
      for (const dog of ['toby', 'luna', 'coco'] as const) {
        s = doAct(s, { type: 'social', dog, kind: 'greet' }).state;
        s = run(s, 1.5, 0.5);
      }
    }
    // Unos 90 s de juego: como máximo 2 rondas de puntos por perrito (cada 45 s).
    expect(s.elapsed).toBeGreaterThan(80);
    expect(s.stats.socials).toBeGreaterThan(6);
    const socialPoints = s.score;
    expect(socialPoints).toBeLessThanOrEqual(
      POINTS.social * 3 * 2 + POINTS.exemplary + POINTS.lick * 4,
    );
  });

  it('volver a socializar pronto avisa sin sumar puntos', () => {
    const first = doAct(createInitialState(), { type: 'social', dog: 'toby', kind: 'greet' }).state;
    const again = doAct(run(first, 5), { type: 'social', dog: 'toby', kind: 'greet' });
    expect(again.state.score).toBe(first.score);
    expect(again.events.some((e) => e.type === 'info' && e.text.includes('no sume puntos'))).toBe(
      true,
    );
  });

  it('ciclos de dormir y despertar no desbloquean hitos', () => {
    let s: GameState = { ...withNeeds({ rest: 30 }), activeHuman: 'rosa' };
    for (let i = 0; i < 6; i++) {
      s = doAct(s, { type: 'sleep' }).state;
      s = doAct(s, { type: 'water' }).state;
      s = withNeeds({ rest: 30 }, s);
    }
    expect(s.stats.naps.rosa).toBe(0);
    expect(s.milestones).not.toContain('naps-5-rosa');
    expect(s.milestones).not.toContain('first-lick-rosa');
  });

  it('el paseo se acredita a quien lo empezó aunque cambie la persona', () => {
    let s = doAct({ ...createInitialState(), activeHuman: 'tomas' }, { type: 'walk' }).state;
    s = doAct(s, { type: 'switchHuman', human: 'sofia' }).state;
    s = run(s, ACTIVITY_SECONDS.walkingLong + 0.5);
    expect(s.stats.walks).toEqual({ sofia: 0, tomas: 1, rosa: 0 });
    expect(s.bonds.tomas).toBeGreaterThan(0);
    expect(s.bonds.sofia).toBe(0);
  });

  it('una acción rechazada no cambia la escena ni mueve a Pan', () => {
    const tired = withNeeds({ rest: 5 });
    const social = doAct(tired, { type: 'social', dog: 'toby', kind: 'play' }).state;
    expect(social.scene).toBe('house');
    expect(social.pan.x).toBe(tired.pan.x);
    const park = { ...withNeeds({ hunger: 95, thirst: 95, rest: 95 }), scene: 'park' as const };
    for (const type of ['feed', 'water', 'sleep'] as const) {
      const r = doAct(park, { type }).state;
      expect(r.scene).toBe('park');
      expect(r.pan.x).toBe(park.pan.x);
    }
  });

  it('al socializar, Pan queda dentro de los límites del escenario', () => {
    const s = createInitialState();
    const edge = {
      ...s,
      dogs: s.dogs.map((d) => (d.id === 'toby' ? { ...d, x: 60, targetX: 60 } : d)),
    };
    const r = doAct(edge, { type: 'social', dog: 'toby', kind: 'greet' }).state;
    expect(r.pan.x).toBeGreaterThanOrEqual(40);
    expect(run(r, 1).pan.x).toBeGreaterThanOrEqual(40);
  });
});
