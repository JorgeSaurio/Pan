import {
  ACTIVITY_SECONDS,
  DAY_LENGTH_SECONDS,
  DOGS,
  EFFECTS,
  HOUSE_SPOTS,
  INITIAL_NEEDS,
  POINTS,
  SCENES,
  THRESHOLDS,
  WORLD,
} from '../config/balance';
import { newMilestones } from './album';
import { gainBond } from './bond';
import { HUMANS } from './content';
import { specialistFor, type HumanSpecialty } from '../config/entities';
import {
  applyInteraction,
  bark as barkDog,
  createDogs,
  DOG_INFO,
  dogsInScene,
  nearestDog,
  updateDogs,
  willingness,
} from './dogs-ai';
import { applyDelta, clampNeed, decayNeeds, isNight, updateHappiness } from './needs';
import { nextScene } from './scene-access';
import {
  addScore,
  exemplaryProgress,
  feedOutcome,
  feedPoints,
  playOutcome,
  playPoints,
  sleepPoints,
  snackHungerGain,
  walkPoints,
  waterPoints,
  zeroPenalty,
} from './scoring';
import {
  HUMAN_IDS,
  zeroPerHuman,
  type Action,
  type Activity,
  type DogState,
  type GameEvent,
  type GameState,
  type HumanId,
  type Result,
  type SocialKind,
  type StepInput,
} from './types';

const perHuman = (): Record<HumanId, number> => zeroPerHuman();

export function createInitialState(seed = 12345): GameState {
  return {
    needs: { ...INITIAL_NEEDS },
    score: 0,
    scene: 'house',
    activeHuman: 'sofia',
    bonds: perHuman(),
    pan: {
      x: WORLD.homeSpot.x,
      y: WORLD.homeSpot.y,
      facing: 1,
      activity: 'idle',
      activityLeft: 0,
      activityTotal: 0,
      partner: null,
      lickLeft: 0,
      by: 'sofia',
      reward: 0,
    },
    dogs: createDogs(),
    dayPhase: 0.1,
    elapsed: 0,
    zeroTimers: { hunger: 0, thirst: 0, walk: 0, exercise: 0, rest: 0, bladder: 0, bowels: 0 },
    exemplaryTimer: 0,
    stats: {
      feeds: perHuman(),
      walks: perHuman(),
      naps: perHuman(),
      licks: perHuman(),
      careActions: perHuman(),
      dogsMet: {
        toby: false,
        luna: false,
        coco: false,
        coral: false,
        marea: false,
        copito: false,
        canela: false,
      },
      socials: 0,
      exemplary: 0,
    },
    milestones: [],
    rngSeed: seed,
    snackFoodToday: 0,
    snackDay: 0,
  };
}

function withPoints(
  state: GameState,
  events: GameEvent[],
  delta: number,
  reason: string,
): GameState {
  if (delta === 0) return state;
  events.push({ type: 'points', delta, reason });
  return { ...state, score: addScore(state.score, delta) };
}

/** Inicia una actividad, recordando quién la empezó y los puntos que dará al completarse. */
function startActivity(
  state: GameState,
  activity: Activity,
  seconds: number,
  reward = 0,
): GameState {
  return {
    ...state,
    pan: {
      ...state.pan,
      activity,
      activityLeft: seconds,
      activityTotal: seconds,
      by: state.activeHuman,
      reward,
    },
  };
}

const clampX = (x: number): number => Math.min(WORLD.width - 40, Math.max(40, x));

function moveTo(state: GameState, x: number, y: number): GameState {
  const facing: 1 | -1 = x >= state.pan.x ? 1 : -1;
  return { ...state, pan: { ...state.pan, x: clampX(x), y, facing } };
}

/** Registra un cuidado: sube el vínculo con esa persona y quizá provoca un lengüetazo. */
function care(
  state: GameState,
  events: GameEvent[],
  specialty: HumanSpecialty,
  human: HumanId = state.activeHuman,
): GameState {
  const careCount = state.stats.careActions[human] + 1;
  const { bond, lick } = gainBond(state.bonds[human], specialistFor(specialty) === human, careCount);
  let next: GameState = {
    ...state,
    bonds: { ...state.bonds, [human]: bond },
    stats: { ...state.stats, careActions: { ...state.stats.careActions, [human]: careCount } },
  };
  if (lick) {
    next = {
      ...next,
      needs: applyDelta(next.needs, EFFECTS.lick),
      pan: { ...next.pan, lickLeft: 1.5 },
      stats: {
        ...next.stats,
        licks: { ...next.stats.licks, [human]: next.stats.licks[human] + 1 },
      },
    };
    events.push({ type: 'lick', human }, { type: 'sound', name: 'lick' });
    next = withPoints(next, events, POINTS.lick, `Lengüetazo de cariño para ${HUMANS[human].name}`);
  }
  return next;
}

function incStat(state: GameState, key: 'feeds' | 'walks' | 'naps', human: HumanId): GameState {
  return {
    ...state,
    stats: { ...state.stats, [key]: { ...state.stats[key], [human]: state.stats[key][human] + 1 } },
  };
}

function finalize(state: GameState, events: GameEvent[]): Result {
  const unlocked = newMilestones(state);
  if (unlocked.length === 0) return { state, events };
  for (const id of unlocked) events.push({ type: 'milestone', id });
  events.push({ type: 'sound', name: 'milestone' });
  return { state: { ...state, milestones: [...state.milestones, ...unlocked] }, events };
}

/** Cierra la actividad: lo que se acredita va a quien la empezó, no a quien cuida ahora. */
function completeActivity(state: GameState, events: GameEvent[]): GameState {
  const { activity, by, reward } = state.pan;
  let next: GameState = {
    ...state,
    pan: {
      ...state.pan,
      activity: 'idle',
      activityLeft: 0,
      activityTotal: 0,
      partner: null,
      reward: 0,
    },
  };
  if (activity === 'walking') {
    next = { ...next, needs: applyDelta(next.needs, EFFECTS.walk) };
    if (by === 'tomas') next = { ...next, needs: applyDelta(next.needs, EFFECTS.walkLongBonus) };
    // Solo un paseo que Pan necesitaba cuenta para puntos, estadísticas y vínculo.
    if (reward > 0) {
      next = withPoints(next, events, reward, 'Paseo completado');
      next = incStat(next, 'walks', by);
      next = care(next, events, 'walks', by);
    }
    events.push({
      type: 'info',
      text: '¡Paseo completado! Pan volvió feliz y con la cola en alto.',
    });
  } else if (activity === 'sleeping') {
    next = withPoints(next, events, reward, 'Siesta reparadora');
    next = incStat(next, 'naps', by);
    next = care(next, events, 'comfort', by);
    events.push({ type: 'info', text: 'Pan despertó descansada y estirándose.' });
  }
  return next;
}

/** Avanza la simulación dt segundos (ya escalados por la velocidad del juego). */
export function step(state: GameState, dt: number, input: StepInput): Result {
  const events: GameEvent[] = [];
  if (dt <= 0) return { state, events };
  const night = isNight(state.dayPhase);
  let next: GameState = {
    ...state,
    elapsed: state.elapsed + dt,
    dayPhase: (state.dayPhase + dt / DAY_LENGTH_SECONDS) % 1,
  };

  // Los premios se limitan por día de juego: al cambiar de día se reinicia el cupo.
  const dayIndex = Math.floor(next.elapsed / DAY_LENGTH_SECONDS);
  if (dayIndex !== next.snackDay) {
    next = { ...next, snackDay: dayIndex, snackFoodToday: 0 };
  }

  let needs = decayNeeds(next.needs, dt, night, next.pan.activity);
  if (next.pan.activity === 'sleeping' && next.pan.activityTotal > 0) {
    needs = {
      ...needs,
      rest: clampNeed(needs.rest + (EFFECTS.sleepRestore / next.pan.activityTotal) * dt),
    };
  }
  next = { ...next, needs: updateHappiness(needs, dt) };

  // Movimiento de Pan controlado por el jugador (solo si está libre).
  let pan = { ...next.pan, lickLeft: Math.max(0, next.pan.lickLeft - dt) };
  if (pan.activity === 'idle' && (input.moveX !== 0 || input.moveY !== 0)) {
    const len = Math.hypot(input.moveX, input.moveY) || 1;
    pan.x = Math.min(
      WORLD.width - 40,
      Math.max(40, pan.x + (input.moveX / len) * WORLD.panSpeed * dt),
    );
    pan.y = Math.min(
      WORLD.groundBottom,
      Math.max(WORLD.groundTop + 20, pan.y + (input.moveY / len) * WORLD.panSpeed * dt),
    );
    if (input.moveX !== 0) pan.facing = input.moveX > 0 ? 1 : -1;
  }
  if (pan.activity !== 'idle') {
    pan.activityLeft = Math.max(0, pan.activityLeft - dt);
  }
  next = { ...next, pan };

  const moved = updateDogs(next.dogs, dt, next.rngSeed, next.pan.x);
  next = { ...next, dogs: moved.dogs, rngSeed: moved.seed };
  if (next.scene !== 'house' && pan.activity === 'socializing' && pan.partner) {
    const partner = next.dogs.find((d) => d.id === pan.partner);
    if (partner) {
      pan = {
        ...next.pan,
        x: clampX(partner.x - DOGS.partnerGap * next.pan.facing),
        y: partner.y,
      };
      next = { ...next, pan };
    }
  }

  if (next.pan.activity !== 'idle' && next.pan.activityLeft <= 0) {
    next = completeActivity(next, events);
  }

  const zero = zeroPenalty(next.zeroTimers, next.needs, dt);
  next = { ...next, zeroTimers: zero.timers };
  if (zero.delta !== 0) {
    next = withPoints(next, events, zero.delta, 'Una necesidad de Pan llegó a 0');
    events.push({ type: 'tip', text: 'Pan necesita atención: revisa sus barras y cuídala.' });
  }

  const ex = exemplaryProgress(next.exemplaryTimer, next.needs, dt);
  next = { ...next, exemplaryTimer: ex.timer };
  if (ex.delta > 0) {
    next = { ...next, stats: { ...next.stats, exemplary: next.stats.exemplary + 1 } };
    next = withPoints(next, events, ex.delta, '¡Cuidado ejemplar durante un minuto!');
  }

  // Aviso/alerta de necesidades fisiológicas: al cruzar el umbral, se avisa una vez.
  const crossedBladder = state.needs.bladder >= THRESHOLDS.bladderWarnBelow && next.needs.bladder < THRESHOLDS.bladderWarnBelow;
  const crossedBowels = state.needs.bowels >= THRESHOLDS.bowelsWarnBelow && next.needs.bowels < THRESHOLDS.bowelsWarnBelow;
  if (crossedBladder || crossedBowels) {
    events.push({
      type: 'tip',
      text: 'Pan necesita hacer sus necesidades. Sácala a pasear o usa «Hacer pipí/popó».',
    });
    events.push({ type: 'sound', name: 'soft-no' });
  }

  return finalize(next, events);
}

function wake(state: GameState, events: GameEvent[]): GameState {
  events.push({
    type: 'tip',
    text: 'Despertaste a Pan antes de tiempo. Dormir bien es parte de su salud.',
  });
  const next: GameState = {
    ...state,
    pan: { ...state.pan, activity: 'idle', activityLeft: 0, activityTotal: 0, reward: 0 },
  };
  return withPoints(next, events, POINTS.earlyWakePenalty, 'Pan despertó antes de tiempo');
}

/**
 * Elige con quién socializar con la tecla 6. En el parque, el perrito más cercano.
 * Desde la casa (no se ven los perros) se prefiere uno dispuesto y que dé puntos,
 * en vez de uno «cercano» a la posición de Pan dentro de la casa.
 */
function pickPartner(s: GameState, kind: SocialKind): DogState | undefined {
  // En casa no se ven perros, pero la tecla 6 permite saludar a la manada del
  // parque (lleva a Pan allí). En el resto de escenarios, el perro más cercano.
  const pool = dogsInScene(s.dogs, s.scene === 'house' ? 'park' : s.scene);
  if (s.scene !== 'house') return nearestDog(pool, s.pan.x, s.pan.y);
  const willing = pool.filter((d) => willingness(d, kind, s.needs).ok);
  return willing.find((d) => d.socialReady <= 0) ?? willing[0] ?? pool[0];
}

/** Aplica una acción del jugador. */
export function act(state: GameState, action: Action): Result {
  const events: GameEvent[] = [];
  let s = state;

  if (action.type === 'switchHuman') {
    const idx = HUMAN_IDS.indexOf(s.activeHuman);
    const human = action.human ?? HUMAN_IDS[(idx + 1) % HUMAN_IDS.length] ?? 'sofia';
    const info = HUMANS[human];
    const line = info.lines[s.stats.careActions[human] % info.lines.length] ?? '';
    events.push({ type: 'info', text: `Ahora cuida ${info.name} (${info.role}). «${line}»` });
    return { state: { ...s, activeHuman: human }, events };
  }

  if (action.type === 'bark') {
    // Ladrido por click: solo perritos presentes en el escenario y siempre controlado.
    const dog = dogsInScene(s.dogs, s.scene).find((d) => d.id === action.dog);
    if (!dog) return { state: s, events };
    const r = barkDog(dog);
    if (!r.ok) {
      events.push({ type: 'tip', text: r.tip }, { type: 'sound', name: 'soft-no' });
      return { state: s, events };
    }
    const name = DOG_INFO[dog.id].name;
    events.push(
      { type: 'info', text: `¡${name} ladra contento al verte! 🐶` },
      { type: 'sound', name: 'bark' },
    );
    return {
      state: { ...s, dogs: s.dogs.map((d) => (d.id === dog.id ? r.dog : d)) },
      events,
    };
  }

  if (s.pan.activity === 'sleeping') {
    return finalize(wake(s, events), events);
  }
  if (s.pan.activity !== 'idle') {
    events.push({ type: 'info', text: 'Pan está ocupada. Espera a que termine.' });
    return { state: s, events };
  }

  const human = s.activeHuman;
  switch (action.type) {
    case 'feed': {
      const outcome = feedOutcome(s.needs);
      if (outcome === 'overfed') {
        events.push(
          { type: 'tip', text: 'Pan ya está llena. Darle de más puede causarle sobrepeso.' },
          { type: 'sound', name: 'soft-no' },
        );
        s = withPoints(s, events, feedPoints(outcome, human), 'Sobrealimentación');
        break;
      }
      if (outcome === 'notHungry') {
        events.push({
          type: 'tip',
          text: 'Pan no tiene hambre ahora. Respetar sus horarios de comida la mantiene sana.',
        });
        break;
      }
      s = moveTo({ ...s, scene: 'house' }, HOUSE_SPOTS.bowl.x + 40, HOUSE_SPOTS.bowl.y);
      s = { ...s, needs: applyDelta(s.needs, EFFECTS.feed) };
      s = withPoints(s, events, feedPoints(outcome, human), 'Comida a su hora');
      s = startActivity(s, 'eating', ACTIVITY_SECONDS.eating);
      s = incStat(s, 'feeds', human);
      s = care(s, events, 'feeding', human);
      events.push({ type: 'sound', name: 'action' });
      break;
    }
    case 'water': {
      const pts = waterPoints(s.needs, human);
      if (pts === 0) {
        events.push({
          type: 'info',
          text: 'Pan no tiene sed ahora, pero su agua sigue fresca y disponible.',
        });
        break;
      }
      s = moveTo({ ...s, scene: 'house' }, HOUSE_SPOTS.water.x + 40, HOUSE_SPOTS.water.y);
      s = { ...s, needs: applyDelta(s.needs, EFFECTS.water) };
      s = withPoints(s, events, pts, 'Agua fresca');
      s = startActivity(s, 'drinking', ACTIVITY_SECONDS.drinking);
      s = care(s, events, 'feeding', human);
      events.push({ type: 'sound', name: 'action' });
      break;
    }
    case 'walk': {
      if (s.needs.rest < THRESHOLDS.exhaustedBelow) {
        events.push({ type: 'tip', text: 'Pan está agotada. Primero necesita dormir.' });
        break;
      }
      s = { ...s, scene: 'park' };
      s = moveTo(s, 120, 440);
      const seconds = HUMANS[human].specialty === 'walks' ? ACTIVITY_SECONDS.walkingLong : ACTIVITY_SECONDS.walking;
      const reward = walkPoints(s.needs);
      s = startActivity(s, 'walking', seconds, reward);
      if (reward === 0) {
        events.push({
          type: 'tip',
          text: 'Pan ya paseó bastante. Este paseo es por gusto y no suma puntos: revisa qué otra cosa necesita.',
        });
      }
      events.push(
        { type: 'info', text: `${HUMANS[human].name} le pone el arnés a Pan y salen a pasear.` },
        { type: 'sound', name: 'bark' },
      );
      break;
    }
    case 'play': {
      const outcome = playOutcome(s.needs);
      if (outcome === 'exhausted') {
        events.push(
          { type: 'tip', text: 'Pan está agotada. Hacerla correr así no es sano: déjala dormir.' },
          { type: 'sound', name: 'soft-no' },
        );
        s = withPoints(s, events, playPoints(outcome), 'Correr agotada');
        break;
      }
      s = { ...s, needs: applyDelta(s.needs, EFFECTS.play) };
      s = startActivity(s, 'playing', ACTIVITY_SECONDS.playing);
      if (outcome === 'notNeeded') {
        events.push({
          type: 'tip',
          text: 'Pan ya hizo suficiente ejercicio; ahora necesita otra cosa. Este juego no suma puntos.',
        });
      } else {
        s = withPoints(s, events, playPoints(outcome), 'Juego y carreras');
        s = care(s, events, 'comfort', human);
      }
      events.push({ type: 'sound', name: 'bark' });
      break;
    }
    case 'sleep': {
      if (s.needs.rest >= THRESHOLDS.sleepyBelow) {
        events.push({ type: 'info', text: 'Pan no tiene sueño ahora. Prefiere jugar un rato.' });
        break;
      }
      s = moveTo({ ...s, scene: 'house' }, HOUSE_SPOTS.bed.x, HOUSE_SPOTS.bed.y);
      const seconds = HUMANS[human].specialty === 'comfort' ? ACTIVITY_SECONDS.sleepingFast : ACTIVITY_SECONDS.sleeping;
      // Puntos, siesta y vínculo se acreditan solo si duerme hasta el final.
      s = startActivity(s, 'sleeping', seconds, sleepPoints(s.needs));
      events.push({ type: 'sound', name: 'yawn' });
      break;
    }
    case 'social': {
      // En casa no hay perros visibles: socializar apunta a la manada del parque
      // (lleva a Pan allí). En otros escenarios, solo a los perros presentes.
      const pool = dogsInScene(s.dogs, s.scene === 'house' ? 'park' : s.scene);
      const dog =
        action.dog === 'nearest' ? pickPartner(s, action.kind) : pool.find((d) => d.id === action.dog);
      if (!dog) break;
      const w = willingness(dog, action.kind, s.needs);
      if (!w.ok) {
        events.push({ type: 'tip', text: w.tip }, { type: 'sound', name: 'soft-no' });
        break;
      }
      s = { ...s, scene: s.scene === 'house' ? 'park' : s.scene };
      const earnsPoints = dog.socialReady <= 0;
      const effect =
        action.kind === 'greet'
          ? EFFECTS.socialGreet
          : action.kind === 'play'
            ? EFFECTS.socialPlay
            : EFFECTS.socialRun;
      s = {
        ...s,
        needs: applyDelta(s.needs, effect),
        dogs: s.dogs.map((d) =>
          d.id === dog.id
            ? {
                ...applyInteraction(d, action.kind),
                socialReady: earnsPoints ? DOGS.socialPointsCooldown : d.socialReady,
              }
            : d,
        ),
        stats: {
          ...s.stats,
          socials: s.stats.socials + 1,
          dogsMet: { ...s.stats.dogsMet, [dog.id]: true },
        },
      };
      s = moveTo(s, dog.x - DOGS.partnerGap, dog.y);
      s = { ...s, pan: { ...s.pan, partner: dog.id, facing: 1 } };
      s = startActivity(s, 'socializing', ACTIVITY_SECONDS.socializing);
      const verb =
        action.kind === 'greet' ? 'saluda a' : action.kind === 'play' ? 'juega con' : 'corre con';
      const name = DOG_INFO[dog.id].name;
      if (earnsPoints) {
        s = withPoints(s, events, POINTS.social, `Pan ${verb} ${name}`);
      } else {
        events.push({
          type: 'info',
          text: `Pan ${verb} ${name}. Ya compartieron hace poco: el cariño cuenta, aunque no sume puntos.`,
        });
      }
      events.push({ type: 'sound', name: 'bark' });
      break;
    }
    case 'snack': {
      // Un premio da puntos, pero nunca supera el 10 % de la comida diaria de Pan.
      const gain = snackHungerGain(s.snackFoodToday);
      if (gain <= 0) {
        events.push({
          type: 'tip',
          text: 'Pan ya recibió suficientes premios hoy. Los premios no deben reemplazar su comida: cuida su dieta.',
        });
        break;
      }
      s = {
        ...s,
        needs: applyDelta(s.needs, { hunger: gain, happiness: EFFECTS.snack.happiness }),
        snackFoodToday: s.snackFoodToday + gain,
      };
      s = withPoints(s, events, POINTS.snack, 'Premio bien merecido');
      events.push({
        type: 'info',
        text: 'Un premio pequeño por portarse bien. Los premios son un gusto, no su comida.',
      });
      break;
    }
    case 'travel': {
      const scene = nextScene(s.scene, s.score);
      if (scene === s.scene) {
        events.push({ type: 'tip', text: 'No hay otro escenario desbloqueado todavía. ¡Sigue cuidando a Pan!' });
        break;
      }
      s = { ...s, scene, pan: { ...s.pan, x: WORLD.homeSpot.x, y: WORLD.homeSpot.y } };
      const name = SCENES[scene].label;
      events.push({ type: 'info', text: `Llegaron a ${name.toLowerCase()}.` });
      break;
    }
    case 'relieve': {
      // Pan hace pipí y popó. Es cuidado responsable: aliviar a tiempo suma puntos.
      const n = s.needs;
      const warning = THRESHOLDS.bladderWarnBelow + 30;
      if (n.bladder > warning && n.bowels > warning) {
        events.push({
          type: 'info',
          text: 'Pan no necesita hacer sus necesidades ahora. Igual conviene sacarla a pasear seguido.',
        });
        break;
      }
      const timely =
        n.bladder < THRESHOLDS.bladderWarnBelow || n.bowels < THRESHOLDS.bowelsWarnBelow;
      s = { ...s, needs: applyDelta(s.needs, EFFECTS.relieve) };
      if (timely) {
        s = withPoints(s, events, POINTS.relieve, 'Pan hizo sus necesidades a tiempo');
        s = care(s, events, 'comfort', human);
        events.push({
          type: 'info',
          text: 'Pan hizo pipí y popó. Sacarla a tiempo evita accidentes y la mantiene sana.',
        });
      } else {
        events.push({ type: 'info', text: 'Pan hizo sus necesidades. ¡Bien cuidado!' });
      }
      events.push({ type: 'sound', name: 'action' });
      break;
    }
  }
  return finalize(s, events);
}
