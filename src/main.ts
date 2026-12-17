import './styles.css';
import { GameController } from './app/controller';
import { hitTest } from './app/hit-test';
import { pickCareTip, totalLicks } from './app/presenter';
import { AudioEngine } from './audio/audio';
import { WORLD } from './config/balance';
import { milestoneTitle } from './core/album';
import { HUMANS } from './core/content';
import { newSeed } from './core/rng';
import { createInitialState } from './core/state';
import type { GameState } from './core/types';
import { Keyboard, type Command } from './input/keyboard';
import { defaultOptions, loadOptions, saveOptions, type Options } from './persistence/options';
import { loadGame, type KeyValueStore } from './persistence/save';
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

const canvas = byId<HTMLCanvasElement>('game-canvas');
const renderer = new Renderer(canvas);
const hud = new Hud((a) => controller.dispatch(a));
const keyboard = new Keyboard(onCommand);
const pauseDialog = byId<HTMLDialogElement>('dialog-pause');
const optionsDialog = byId<HTMLDialogElement>('dialog-options');
const albumDialog = byId<HTMLDialogElement>('dialog-album');

const controller = new GameController({
  store,
  hud,
  renderer,
  audio,
  getInput: () => keyboard.movement(),
  getSpeed: () => options.speed,
});

function showScreen(id: ScreenId): void {
  for (const s of SCREENS) byId(s).hidden = s !== id;
  const heading = byId(id).querySelector<HTMLElement>('h1');
  if (heading && id !== 'screen-game') {
    heading.tabIndex = -1;
    heading.focus();
  }
  if (id === 'screen-start') startHero();
}

function applyOptions(): void {
  applyDocumentOptions(options);
  audio.setVolumes(options.musicVolume, options.sfxVolume, options.muted);
  saveOptions(store, options);
}

/* ---------- Acciones y comandos ---------- */

/** Click/toque en el canvas: traduce a coordenadas lógicas y despacha la acción. */
function onCanvasClick(e: MouseEvent): void {
  const state = controller.currentState;
  if (!state || !controller.isInGame || controller.isPaused) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;
  const x = ((e.clientX - rect.left) / rect.width) * WORLD.width;
  const y = ((e.clientY - rect.top) / rect.height) * WORLD.height;
  const target = hitTest(state, x, y);
  if (!target) return;
  if (target.kind === 'dog') controller.dispatch({ type: 'bark', dog: target.dog });
  else if (target.object === 'bowl') controller.dispatch({ type: 'feed' });
  else if (target.object === 'water') controller.dispatch({ type: 'water' });
  else controller.dispatch({ type: 'sleep' });
  canvas.focus();
}

function onCommand(c: Command): void {
  if (c.kind === 'pause') pause();
  else if (c.kind === 'mute') {
    options = { ...options, muted: !options.muted };
    setMutedCheckbox(options.muted);
    applyOptions();
    hud.message(options.muted ? 'Sonido silenciado.' : 'Sonido activado.');
    hud.flush();
  } else controller.dispatch(c.action);
}

/* ---------- Bucle principal ---------- */

/** Red de seguridad: si un frame falla, informa una vez y detiene el bucle. */
function reportFatal(err: unknown): void {
  if (typeof console !== 'undefined') console.error('[Pan] Error inesperado:', err);
  controller.persist();
  hud.message(
    'Ocurrió un problema inesperado. Tu progreso quedó guardado: recarga la página para continuar.',
    'tip',
  );
  hud.flush();
}

function frame(now: number): void {
  if (!controller.isInGame) return;
  try {
    const info = controller.tick(now);
    if (!info) return; // error fatal: el controlador ya informó; no reintentar
    const view = { reducedMotion: options.reducedMotion, highContrast: options.highContrast };
    renderer.draw(info.state, info.animTime, info.drawDt, view);
    requestAnimationFrame(frame);
  } catch (err) {
    reportFatal(err);
  }
}

/* ---------- Ciclo de partida ---------- */

function startGame(initial: GameState): void {
  controller.start(initial);
  hud.update(initial);
  showScreen('screen-game');
  keyboard.enabled = true;
  audio.unlock();
  audio.startMusic();
  canvas.focus();
  const h = HUMANS[initial.activeHuman];
  hud.message(`¡Hola! Hoy cuida ${h.name}. «${h.lines[0] ?? ''}»`);
  hud.flush();
  requestAnimationFrame(frame);
}

function pause(): void {
  if (!controller.isInGame || controller.isPaused) return;
  controller.pause();
  keyboard.reset();
  audio.stopMusic();
  if (!pauseDialog.open) pauseDialog.showModal();
}

function resume(): void {
  if (pauseDialog.open) pauseDialog.close();
  controller.resume();
  audio.startMusic();
  canvas.focus();
}

function endSession(): void {
  const summary = controller.endSession();
  if (!summary) return;
  keyboard.enabled = false;
  audio.stopMusic();
  if (pauseDialog.open) pauseDialog.close();
  byId('sum-points').textContent = String(summary.pointsThisSession);
  byId('sum-total').textContent = String(summary.totalScore);
  byId('sum-licks').textContent = String(summary.licksThisSession);
  byId('sum-milestones').replaceChildren(
    ...(summary.newMilestones.length > 0
      ? summary.newMilestones.map((m) => el('li', { text: milestoneTitle(m) }))
      : [el('li', { text: 'Esta vez no hubo hitos nuevos. ¡Pan te quiere igual!' })]),
  );
  const state = controller.currentState;
  byId('sum-tip').textContent = state ? pickCareTip(controller.sessionSeed, state.elapsed) : '';
  showScreen('screen-summary');
}

/** Genera la foto enmarcada y la muestra en vista previa antes de descargar. */
function takePhoto(): void {
  const state = controller.currentState;
  if (!state || !controller.isInGame) return;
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
  const state = controller.currentState;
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
    const state = controller.currentState;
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
  window.addEventListener('pagehide', () => controller.persist());

  // Interacción con el mouse sobre el escenario (click/tap en perrito u objeto).
  canvas.addEventListener('click', onCanvasClick);

  showScreen('screen-start');

  registerServiceWorker();
}

/**
 * Registra el service worker (solo en producción: en dev no existe `sw.js` y el HMR
 * de Vite no debe quedar interceptado por la caché). Si falla, el juego sigue online.
 */
function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('[Pan] No se pudo registrar el service worker:', err);
    });
  });
}

init();

