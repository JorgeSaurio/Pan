/**
 * Todas las constantes de balance del juego en un solo lugar.
 * Las tasas están expresadas por segundo de juego a velocidad normal.
 */

export const NEED_MIN = 0;
export const NEED_MAX = 100;

/** Valores iniciales de una partida nueva. */
export const INITIAL_NEEDS = {
  hunger: 55,
  thirst: 55,
  walk: 50,
  exercise: 50,
  rest: 70,
  happiness: 60,
  // Necesidades fisiológicas: altas = está cómoda (sin ganas); bajan con el tiempo.
  bladder: 80,
  bowels: 80,
} as const;

/** Cuánto baja cada necesidad por segundo. */
export const DECAY_PER_SECOND = {
  hunger: 0.35,
  thirst: 0.45,
  walk: 0.25,
  exercise: 0.3,
  rest: 0.12,
  bladder: 0.45,
  bowels: 0.32,
} as const;

/** De noche Pan se cansa más rápido. */
export const NIGHT_REST_DECAY_MULTIPLIER = 1.6;

/** Qué tan rápido la felicidad se acerca al promedio de las otras necesidades. */
export const HAPPINESS_FOLLOW_RATE = 0.05;

/** Duración de un día completo (día + noche) en segundos. */
export const DAY_LENGTH_SECONDS = 240;
/** Fracción del ciclo a partir de la cual es de noche. */
export const NIGHT_START = 0.65;

/** Límite de delta time para evitar saltos (pestaña en segundo plano, etc.). */
export const MAX_DELTA_SECONDS = 0.1;

export const SPEED_MULTIPLIER = { slow: 0.5, normal: 1 } as const;

/** Duración de cada actividad en segundos. */
export const ACTIVITY_SECONDS = {
  eating: 3,
  drinking: 2,
  walking: 8,
  walkingLong: 12,
  playing: 4,
  sleeping: 20,
  sleepingFast: 12,
  socializing: 3,
} as const;

/** Efectos de las acciones sobre las necesidades. */
export const EFFECTS = {
  feed: { hunger: 35, thirst: -3 },
  water: { thirst: 40 },
  walk: { walk: 45, exercise: 10, rest: -8, happiness: 6 },
  walkLongBonus: { walk: 15, happiness: 4 },
  play: { exercise: 30, rest: -12, hunger: -4, happiness: 8 },
  /** Descanso total recuperado durante una siesta completa. */
  sleepRestore: 70,
  socialGreet: { happiness: 8 },
  socialPlay: { happiness: 10, exercise: 12, rest: -5 },
  socialRun: { happiness: 12, exercise: 20, rest: -10 },
  lick: { happiness: 5 },
  /** Premio pequeño: un poco de comida y cariño, mucho menos que una comida. */
  snack: { hunger: 4, happiness: 6 },
  /** Alivio: Pan hace pipí y popó; ambas necesidades vuelven a tope. */
  relieve: { bladder: 100, bowels: 100, happiness: 3 },
} as const;

/** Umbrales que condicionan los puntos. */
export const THRESHOLDS = {
  hungryBelow: 70,
  overfedAbove: 90,
  thirstyBelow: 70,
  /** Pasear o jugar solo da puntos si Pan lo necesita (barra bajo este valor). */
  walkNeededBelow: 70,
  exerciseNeededBelow: 70,
  tiredBelow: 40,
  /** Con descanso igual o superior, Pan no se duerme. */
  sleepyBelow: 85,
  exhaustedBelow: 15,
  exemplaryAbove: 60,
  /** Necesidades fisiológicas: se avisa/alerta por debajo de estos valores. */
  bladderWarnBelow: 30,
  bowelsWarnBelow: 30,
} as const;

/** Puntos por acción (positivos y negativos). */
export const POINTS = {
  feed: 10,
  water: 5,
  walk: 15,
  play: 12,
  sleep: 8,
  social: 10,
  exemplary: 25,
  lick: 3,
  zeroNeedPenalty: -5,
  overfeedPenalty: -5,
  exhaustedPlayPenalty: -8,
  earlyWakePenalty: -3,
  /** Puntos extra de un premio (snack). */
  snack: 15,
  /** Alivio (pipí/popó) a tiempo: cuidado responsable. */
  relieve: 8,
} as const;

/**
 * Premios (snacks): dan puntos, pero un premio nunca puede superar el 10 % de la
 * comida diaria de Pan. Se limita por día de juego (un ciclo completo).
 */
export const SNACK = {
  /** Fracción máxima de la "comida diaria" que pueden sumar los premios. */
  dailyFoodFraction: 0.1,
  /** Comida diaria de referencia, en "unidades de necesidad" (100 = barra llena 1 vez). */
  dailyFoodUnits: 100,
  /** Máximo de premios por día de juego. */
  maxPerDay: 3,
} as const;

/** Segundos que una necesidad puede estar en 0 antes de cada penalización. */
export const ZERO_PENALTY_INTERVAL = 10;
/** Segundos con todas las barras sobre el umbral para el bono de cuidado ejemplar. */
export const EXEMPLARY_SECONDS = 60;

/** Bonificaciones por especialidad de cada humano. */
export const HUMAN_BONUS = {
  /** Sofía: +10 % de puntos al alimentar y dar agua. */
  feedPointsMultiplier: 1.1,
} as const;

/** Vínculo con cada humano. */
export const BOND = {
  max: 100,
  gainPerCare: 4,
  gainSpecialty: 6,
  /** Al cruzar estos valores, Pan da un lengüetazo. */
  lickThresholds: [15, 35, 60, 85] as readonly number[],
  /** Con el vínculo al máximo, un lengüetazo cada N cuidados. */
  lickEveryAtMax: 8,
} as const;

/**
 * Puntos fijos del escenario de la casa: dónde están el plato, el bebedero y la cama.
 * Viven en config (no en core) para que la capa de dibujo no dependa de la lógica de juego.
 */
export const HOUSE_SPOTS = {
  bowl: { x: 250, y: 440 },
  water: { x: 340, y: 450 },
  bed: { x: 760, y: 430 },
} as const;

/** Movimiento en el escenario (unidades lógicas del lienzo). */
export const WORLD = {
  width: 960,
  height: 540,
  groundTop: 330,
  groundBottom: 500,
  panSpeed: 180,
  dogSpeed: 70,
  dogMinX: 60,
  dogMaxX: 900,
  homeSpot: { x: 480, y: 420 },
} as const;

/**
 * Ladridos controlados (click sobre un perrito). No se puede forzar: el perrito
 * ladra como máximo `maxInRow` veces seguidas, con un pequeño intervalo entre
 * ladridos y un descanso obligatorio al completar la racha.
 */
export const BARK = {
  /** Máximo de ladridos seguidos antes de necesitar un descanso. */
  maxInRow: 4,
  /** Pequeña pausa entre ladridos (evita el spam y suena natural). */
  gapSeconds: 3,
  /** Descanso obligatorio tras completar la racha (no se le puede obligar). */
  restSeconds: 10,
  /** Si deja de ladrar este tiempo, la racha se reinicia. */
  chainIdleSeconds: 6,
  /** Energía mínima para ladrar: un perro agotado no ladra. */
  minEnergy: 20,
} as const;

/** Otros perritos: ajustes compartidos. Las reglas por perrito viven en config/entities. */
export const DOGS = {
  energyMax: 100,
  energyRecoveryPerSecond: 2,
  cooldownSeconds: 4,
  /** Socializar con un mismo perrito da puntos como máximo una vez en este lapso. */
  socialPointsCooldown: 45,
  /** Distancia a la que Pan se ubica junto al perrito. */
  partnerGap: 50,
  cost: { greet: 5, play: 20, run: 30 },
} as const;

/**
 * Escenarios y su desbloqueo por puntaje. La casa y el parque están siempre
 * disponibles; la playa y el paraíso perruno se abren al alcanzar su umbral.
 */
export const SCENES = {
  house: { label: 'Casa', minScore: 0 },
  park: { label: 'Parque', minScore: 0 },
  beach: { label: 'Playa', minScore: 150 },
  paradise: { label: 'Paraíso perruno', minScore: 250 },
} as const;

/** Orden de viaje circular entre todos los escenarios (con desbloqueo por puntaje). */
export const SCENE_ORDER = ['house', 'park', 'beach', 'paradise'] as const;

/** Autoguardado. */
export const AUTOSAVE_SECONDS = 15;
