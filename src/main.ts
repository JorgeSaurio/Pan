import './styles.css';
import { AudioEngine } from './audio/audio';
import { AUTOSAVE_SECONDS, MAX_DELTA_SECONDS, SPEED_MULTIPLIER } from './config/balance';
import { milestoneTitle } from './core/album';
import { bondLevel } from './core/bond';
import { CARE_TIPS, HUMANS } from './core/content';
import { newSeed, nextRandom } from './core/rng';
import { act, createInitialState, step } from './core/state';
import { HUMAN_IDS, type Action, type GameEvent, type GameState } from './core/types';
import { Keyboard, type Command } from './input/keyboard';
import { defaultOptions, loadOptions, saveOptions, type Options } from './persistence/options';
import { loadGame, saveGame, type KeyValueStore } from './persistence/save';
import { drawPan } from './render/pan-sprite';
import { Renderer } from './render/renderer';
import { byId, el } from './ui/dom';
import { renderDiploma } from './ui/diploma';
import { Hud } from './ui/hud';
import { applyDocumentOptions, bindOptions, setMutedCheckbox } from './ui/options-ui';
import { renderPhoto } from './ui/photo';
import { showPreview, takePendingDownload } from './ui/preview';

/** Almacenamiento seguro: si localStorage no está disponible, el juego funciona sin guardar. */
function createStore(): KeyValueStore {
  try {
    const ls = window.localStorage;
    const probe = '__pan_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    const mem = new Map<string, string>();
    return {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => void mem.set(k, v),
      removeItem: (k) => void mem.delete(k),
    };
  }
}

const store = createStore();
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let options: Options = loadOptions(store, defaultOptions(prefersReducedMotion));
const audio = new AudioEngine();

const SCREENS = ['screen-start', 'screen-instructions', 'screen-game', 'screen-summary'] as const;
type ScreenId = (typeof SCREENS)[number];

let state: GameState | null = null;
let paused = false;
let inGame = false;
let lastFrame = 0;
let animTime = 0;
let autosaveTimer = 0;
let heartTimer = 0;
let session = {
  startScore: 0,
  startLicks: 0,
  startMilestones: [] as string[],
  seed: 0,
};

const canvas = byId<HTMLCanvasElement>('game-canvas');
const renderer = new Renderer(canvas);
const hud = new Hud((a) => dispatch(a));
const keyboard = new Keyboard(onCommand);
const pauseDialog = byId<HTMLDialogElement>('dialog-pause');
const optionsDialog = byId<HTMLDialogElement>('dialog-options');
const albumDialog = byId<HTMLDialogElement>('dialog-album');

function showScreen(id: ScreenId): void {
  for (const s of SCREENS) byId(s).hidden = s !== id;
  const heading = byId(id).querySelector<HTMLElement>('h1');
  if (heading && id !== 'screen-game') {
    heading.tabIndex = -1;
    heading.focus();
  }
  if (id === 'screen-start') startHero();
}

function totalLicks(s: GameState): number {
  return HUMAN_IDS.reduce((sum, h) => sum + s.stats.licks[h], 0);
}

function applyOptions(): void {
  applyDocumentOptions(options);
  audio.setVolumes(options.musicVolume, options.sfxVolume, options.muted);
  saveOptions(store, options);
}

let saveWarned = false;
/** Guardado síncrono: alcanza a escribirse aunque la página se esté cerrando. */
function persist(): void {
  if (!state) return;
  if (!saveGame(store, state) && !saveWarned) {
    saveWarned = true;
    hud.saveWarning();
    hud.flush();
  }
}

/* ---------- Eventos del núcleo → presentación ---------- */

function handleEvents(events: GameEvent[]): void {
  if (!state) return;
  const anchor = renderer.panAnchor(state);
  for (const e of events) {
    switch (e.type) {
      case 'points':
        hud.message(
          `${e.reason}: ${e.delta > 0 ? '+' : ''}${e.delta} puntos`,
          e.delta > 0 ? 'points-up' : 'points-down',
        );
        renderer.effects.text(
          anchor.x,
          anchor.y,
          `${e.delta > 0 ? '+' : ''}${e.delta}`,
          e.delta > 0 ? '#ffd23f' : '#ff8a80',
        );
        break;
      case 'tip':
        hud.message(e.text, 'tip');
        break;
      case 'info':
        hud.message(e.text);
        break;
      case 'lick':
        renderer.effects.hearts(anchor.x, anchor.y + 20, 5);
        hud.message(`¡Pan le dio un lengüetazo de cariño a ${HUMANS[e.human].name}! 💕`);
        break;
      case 'milestone':
        hud.message(`Nuevo hito en el Álbum de cariño: ${milestoneTitle(e.id)}`);
        break;
      case 'sound':
        audio.play(e.name);
        break;
    }
  }
}

function dispatch(action: Action): void {
  if (!state || paused) return;
  try {
    audio.unlock();
    const r = act(state, action);
    state = r.state;
    handleEvents(r.events);
    hud.update(state);
    hud.flush();
  } catch (err) {
    reportFatal(err);
  }
}

function onCommand(c: Command): void {
  if (c.kind === 'pause') pause();
  else if (c.kind === 'mute') {
    options = { ...options, muted: !options.muted };
    setMutedCheckbox(options.muted);
    applyOptions();
    hud.message(options.muted ? 'Sonido silenciado.' : 'Sonido activado.');
    hud.flush();
  } else dispatch(c.action);
}

/* ---------- Bucle principal ---------- */

/** Evita que un fallo persistente inunde la consola o el registro con mensajes repetidos. */
let fatalReported = false;

/**
 * Un error inesperado en el bucle o en un manejador no debe congelar el juego en silencio.
 * Guarda el último estado bueno, informa al jugador y (en el bucle) detiene la simulación
 * en lugar de reintentar cada frame.
 */
function reportFatal(err: unknown): void {
  if (typeof console !== 'undefined') console.error('[Pan] Error inesperado:', err);
  if (fatalReported) return;
  fatalReported = true;
  persist();
  hud.message(
    'Ocurrió un problema inesperado. Tu progreso quedó guardado: recarga la página para continuar.',
    'tip',
  );
  hud.flush();
}

function frame(now: number): void {
  if (!inGame || !state) return;
  try {
    const realDt = Math.min(MAX_DELTA_SECONDS, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    const view = { reducedMotion: options.reducedMotion, highContrast: options.highContrast };
    if (!paused) {
      const dt = realDt * SPEED_MULTIPLIER[options.speed];
      animTime += realDt;
      const r = step(state, dt, keyboard.movement());
      state = r.state;
      handleEvents(r.events);
      hud.update(state);
      hud.flush();
      autosaveTimer += dt;
      if (autosaveTimer >= AUTOSAVE_SECONDS) {
        autosaveTimer = 0;
        persist();
      }
      heartTimer += dt;
      if (
        heartTimer > 4 &&
        state.pan.activity === 'idle' &&
        bondLevel(state.bonds[state.activeHuman]) >= 3
      ) {
        heartTimer = 0;
        const a = renderer.panAnchor(state);
        renderer.effects.hearts(a.x, a.y, 2);
      }
    }
    renderer.draw(state, animTime, paused ? 0 : realDt, view);
    requestAnimationFrame(frame);
  } catch (err) {
    // Detener el bucle: si un frame falla, repetirlo solo empeoraría la situación.
    reportFatal(err);
  }
}

function startGame(initial: GameState): void {
  state = initial;
  session = {
    startScore: initial.score,
    startLicks: totalLicks(initial),
    startMilestones: [...initial.milestones],
    seed: initial.rngSeed,
  };
  paused = false;
  inGame = true;
  autosaveTimer = 0;
  renderer.reset();
  hud.clearLog();
  hud.update(state);
  showScreen('screen-game');
  keyboard.enabled = true;
  audio.unlock();
  audio.startMusic();
  canvas.focus();
  const h = HUMANS[initial.activeHuman];
  hud.message(`¡Hola! Hoy cuida ${h.name}. «${h.lines[0] ?? ''}»`);
  hud.flush();
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}

function pause(): void {
  if (!inGame || paused) return;
  paused = true;
  keyboard.reset();
  audio.stopMusic();
  persist();
  if (!pauseDialog.open) pauseDialog.showModal();
}

function resume(): void {
  if (pauseDialog.open) pauseDialog.close();
  paused = false;
  lastFrame = performance.now();
  audio.startMusic();
  canvas.focus();
}

/** Genera la foto enmarcada y la muestra en vista previa antes de descargar. */
function takePhoto(): void {
  if (!state || !inGame) return;
  const dataUrl = renderPhoto(canvas, state, { highContrast: options.highContrast });
  const stamp = new Date().toISOString().slice(0, 10);
  showPreview({
    title: 'Tu foto de Pan',
    hint: 'Así quedó la foto. Si te gusta, descárgala; si no, vuelve e intenta otra toma.',
    dataUrl,
    filename: `pan-${stamp}-${state.score}pts.png`,
  });
}

/** Genera el certificado y lo muestra en vista previa antes de descargar. */
function downloadDiploma(): void {
  if (!state) return;
  const dataUrl = renderDiploma(state, {
    highContrast: options.highContrast,
    totalLicks: totalLicks(state),
  });
  if (!dataUrl) return;
  const stamp = new Date().toISOString().slice(0, 10);
  showPreview({
    title: 'Tu diploma',
    hint: 'Este es tu Certificado de Cuidador Responsable. Revísalo antes de descargarlo.',
    dataUrl,
    filename: `diploma-pan-${stamp}.png`,
  });
}

function endSession(): void {
  if (!state) return;
  persist();
  inGame = false;
  keyboard.enabled = false;
  audio.stopMusic();
  if (pauseDialog.open) pauseDialog.close();
  byId('sum-points').textContent = String(Math.max(0, state.score - session.startScore));
  byId('sum-total').textContent = String(state.score);
  byId('sum-licks').textContent = String(totalLicks(state) - session.startLicks);
  const fresh = state.milestones.filter((m) => !session.startMilestones.includes(m));
  byId('sum-milestones').replaceChildren(
    ...(fresh.length > 0
      ? fresh.map((m) => el('li', { text: milestoneTitle(m) }))
      : [el('li', { text: 'Esta vez no hubo hitos nuevos. ¡Pan te quiere igual!' })]),
  );
  const [tipRoll] = nextRandom(session.seed ^ Math.floor(state.elapsed * 1000));
  const tip = CARE_TIPS[Math.floor(tipRoll * CARE_TIPS.length)] ?? CARE_TIPS[0] ?? '';
  byId('sum-tip').textContent = tip;
  showScreen('screen-summary');
}

/* ---------- Pantalla de inicio con Pan animada ---------- */

let heroRunning = false;
function startHero(): void {
  if (heroRunning) return;
  heroRunning = true;
  const hero = byId<HTMLCanvasElement>('hero-canvas');
  const ctx = hero.getContext('2d');
  if (!ctx) return;
  const loop = (now: number): void => {
    if (byId('screen-start').hidden) {
      heroRunning = false;
      return;
    }
    const t = now / 1000;
    ctx.clearRect(0, 0, hero.width, hero.height);
    ctx.fillStyle = '#ffe9c7';
    ctx.beginPath();
    ctx.arc(180, 160, 135, 0, Math.PI * 2);
    ctx.fill();
    drawPan(ctx, 170, 272, {
      facing: 1,
      t,
      mood: 'feliz',
      lick: 0,
      harness: true,
      running: false,
      bondLevel: 4,
      reducedMotion: options.reducedMotion,
      scale: 1.75,
    });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/* ---------- Conexión de la interfaz ---------- */

function init(): void {
  // Red de seguridad global: ningún error inesperado debe dejar la página muda.
  // Solo errores de ejecución (e.error), no fallos de carga de recursos.
  window.addEventListener('error', (e) => {
    if (e.error) reportFatal(e.error);
  });
  window.addEventListener('unhandledrejection', (e) => reportFatal(e.reason));

  applyOptions();
  bindOptions(options, (o) => {
    options = o;
    applyOptions();
  });

  const loaded = loadGame(store);
  const continueBtn = byId<HTMLButtonElement>('btn-continue');
  const notice = byId('save-notice');
  if (loaded.status === 'ok') continueBtn.disabled = false;
  if (loaded.status === 'corrupt') {
    notice.hidden = false;
    notice.textContent =
      'Tu partida guardada estaba dañada y se descartó para evitar errores. Puedes empezar una nueva sin problema.';
  }

  const newGame = (): void => {
    notice.hidden = true;
    startGame(createInitialState(newSeed()));
  };
  // Si hay una partida guardada, pedir confirmación antes de sobrescribirla.
  const confirmDialog = byId<HTMLDialogElement>('dialog-confirm-new');
  byId('btn-new').addEventListener('click', () => {
    if (continueBtn.disabled) newGame();
    else confirmDialog.showModal();
  });
  byId('btn-confirm-new').addEventListener('click', () => {
    confirmDialog.close();
    newGame();
  });
  byId('btn-cancel-new').addEventListener('click', () => confirmDialog.close());
  continueBtn.addEventListener('click', () => {
    const r = loadGame(store);
    if (r.status === 'ok') startGame(r.state);
    else {
      continueBtn.disabled = true;
      notice.hidden = false;
      notice.textContent = 'No se pudo cargar la partida guardada. Empieza una nueva.';
    }
  });
  byId('btn-instructions').addEventListener('click', () => showScreen('screen-instructions'));
  for (const b of document.querySelectorAll('[data-back-start]')) {
    b.addEventListener('click', () => {
      byId<HTMLButtonElement>('btn-continue').disabled = loadGame(store).status !== 'ok';
      showScreen('screen-start');
    });
  }
  for (const b of document.querySelectorAll('[data-open-options]')) {
    b.addEventListener('click', () => optionsDialog.showModal());
  }
  byId('btn-pause').addEventListener('click', pause);
  byId('btn-resume').addEventListener('click', resume);
  pauseDialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    resume();
  });
  byId('btn-end').addEventListener('click', endSession);
  byId('btn-photo').addEventListener('click', takePhoto);
  byId('btn-diploma').addEventListener('click', downloadDiploma);
  byId('btn-preview-download').addEventListener('click', () => {
    takePendingDownload();
    byId<HTMLDialogElement>('dialog-preview').close();
  });
  byId('btn-preview-cancel').addEventListener('click', () =>
    byId<HTMLDialogElement>('dialog-preview').close(),
  );
  byId('btn-album').addEventListener('click', () => {
    if (!state) return;
    hud.renderAlbum(state);
    pause();
    albumDialog.showModal();
  });
  albumDialog.addEventListener('close', () => {
    if (pauseDialog.open) pauseDialog.focus();
  });

  // Pausa automática al perder la pestaña: el tiempo no corre mientras el jugador no está.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('resize', () => renderer.resize());
  window.addEventListener('pagehide', () => void persist());

  showScreen('screen-start');
}

init();
