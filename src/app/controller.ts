/**
 * GameController: dueño del estado de una partida y del bucle de simulación, SIN DOM.
 *
 * Toda interacción con la pantalla, el audio o el render llega por dependencias inyectadas
 * (puertos), así que el controlador se puede probar en Vitest con dobles de esas piezas.
 * `main.ts` queda como cableado: crea el controlador con las implementaciones reales,
 * conecta los eventos y pinta cada frame.
 */
import { AUTOSAVE_SECONDS, MAX_DELTA_SECONDS, SPEED_MULTIPLIER } from '../config/balance';
import { milestoneTitle } from '../core/album';
import { bondLevel } from '../core/bond';
import { HUMANS } from '../core/content';
import { act, step } from '../core/state';
import type { Action, GameEvent, GameState, SoundName, StepInput } from '../core/types';
import { saveGame, type KeyValueStore } from '../persistence/save';
import { buildSessionSummary, totalLicks, type SessionSummary } from './presenter';

/** Puerto del HUD accesible: el controlador no conoce el DOM. */
export interface HudPort {
  message(text: string, variant?: 'info' | 'tip' | 'points-up' | 'points-down'): void;
  flush(): void;
  update(state: GameState): void;
  clearLog(): void;
  saveWarning(): void;
}

/** Puerto de efectos visuales (partículas) del renderer. */
export interface EffectsPort {
  hearts(x: number, y: number, count: number): void;
  text(x: number, y: number, text: string, color: string): void;
}

/** Puerto mínimo del renderer que el controlador necesita. */
export interface RendererPort {
  panAnchor(state: GameState): { x: number; y: number };
  effects: EffectsPort;
  reset(): void;
}

/** Puerto de audio sintetizado. */
export interface AudioPort {
  unlock(): void;
  play(name: SoundName): void;
  startMusic(): void;
  stopMusic(): void;
}

export interface ControllerDeps {
  store: KeyValueStore;
  hud: HudPort;
  renderer: RendererPort;
  audio: AudioPort;
  /** Devuelve la dirección de movimiento actual de Pan. */
  getInput: () => StepInput;
  /** Velocidad de juego actual. */
  getSpeed: () => 'slow' | 'normal';
  /** Reloj inyectable (por defecto performance.now), para pruebas deterministas. */
  now?: () => number;
}

/** Datos que el bucle necesita para pintar el frame tras simular. */
export interface FrameInfo {
  state: GameState;
  paused: boolean;
  animTime: number;
  /** Delta ya escalado por la velocidad del juego (el que consume el render). */
  drawDt: number;
}

interface SessionStart {
  startScore: number;
  startLicks: number;
  startMilestones: string[];
  seed: number;
}

export class GameController {
  private state: GameState | null = null;
  private paused = false;
  private inGame = false;
  private lastFrame = 0;
  private animTime = 0;
  private autosaveTimer = 0;
  private heartTimer = 0;
  private saveWarned = false;
  private fatalReported = false;
  private session: SessionStart = { startScore: 0, startLicks: 0, startMilestones: [], seed: 0 };
  private readonly now: () => number;

  constructor(private readonly deps: ControllerDeps) {
    this.now = deps.now ?? (() => performance.now());
  }

  get currentState(): GameState | null {
    return this.state;
  }
  get isInGame(): boolean {
    return this.inGame;
  }
  get isPaused(): boolean {
    return this.paused;
  }
  get hasFatalError(): boolean {
    return this.fatalReported;
  }
  get currentAnimTime(): number {
    return this.animTime;
  }

  /** Semilla de la sesión en curso (para el consejo final reproducible). */
  get sessionSeed(): number {
    return this.session.seed;
  }

  /** Arranca una partida con un estado inicial, registrando el punto de partida de la sesión. */
  start(initial: GameState): void {
    this.state = initial;
    this.session = {
      startScore: initial.score,
      startLicks: totalLicks(initial),
      startMilestones: [...initial.milestones],
      seed: initial.rngSeed,
    };
    this.paused = false;
    this.inGame = true;
    this.autosaveTimer = 0;
    this.fatalReported = false;
    this.lastFrame = this.now();
    this.deps.renderer.reset();
    this.deps.hud.clearLog();
    this.deps.hud.update(initial);
  }

  /** Aplica una acción del jugador. */
  dispatch(action: Action): void {
    if (!this.state || this.paused) return;
    try {
      this.deps.audio.unlock();
      const r = act(this.state, action);
      this.state = r.state;
      this.handleEvents(r.events);
      this.deps.hud.update(this.state);
      this.deps.hud.flush();
    } catch (err) {
      this.reportFatal(err);
    }
  }

  /**
   * Avanza la simulación un frame. Devuelve lo necesario para dibujar, o `null` si no hay
   * partida en curso o si ocurrió un error fatal (en cuyo caso el bucle debe detenerse).
   */
  tick(now: number): FrameInfo | null {
    if (!this.inGame || !this.state) return null;
    try {
      const realDt = Math.min(MAX_DELTA_SECONDS, Math.max(0, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      const dt = this.paused ? 0 : realDt * SPEED_MULTIPLIER[this.deps.getSpeed()];
      if (!this.paused) {
        this.animTime += realDt;
        const r = step(this.state, dt, this.deps.getInput());
        this.state = r.state;
        this.handleEvents(r.events);
        this.deps.hud.update(this.state);
        this.deps.hud.flush();
        this.autosaveTimer += dt;
        if (this.autosaveTimer >= AUTOSAVE_SECONDS) {
          this.autosaveTimer = 0;
          this.persist();
        }
        this.heartTimer += dt;
        if (
          this.heartTimer > 4 &&
          this.state.pan.activity === 'idle' &&
          bondLevel(this.state.bonds[this.state.activeHuman]) >= 3
        ) {
          this.heartTimer = 0;
          const a = this.deps.renderer.panAnchor(this.state);
          this.deps.renderer.effects.hearts(a.x, a.y, 2);
        }
      }
      return { state: this.state, paused: this.paused, animTime: this.animTime, drawDt: dt };
    } catch (err) {
      this.reportFatal(err);
      return null;
    }
  }

  pause(): void {
    if (!this.inGame || this.paused) return;
    this.paused = true;
    this.persist();
  }

  resume(): void {
    this.paused = false;
    this.lastFrame = this.now();
  }

  /** Termina la sesión: para la simulación y devuelve el resumen (la vista lo pinta). */
  endSession(): SessionSummary | null {
    if (!this.state) return null;
    this.persist();
    this.inGame = false;
    return buildSessionSummary(this.state, this.session);
  }

  /** Guardado síncrono; avisa una sola vez si el almacenamiento falla. */
  persist(): void {
    if (!this.state) return;
    if (!saveGame(this.deps.store, this.state) && !this.saveWarned) {
      this.saveWarned = true;
      this.deps.hud.saveWarning();
      this.deps.hud.flush();
    }
  }

  private handleEvents(events: GameEvent[]): void {
    if (!this.state) return;
    const anchor = this.deps.renderer.panAnchor(this.state);
    for (const e of events) {
      switch (e.type) {
        case 'points':
          this.deps.hud.message(
            `${e.reason}: ${e.delta > 0 ? '+' : ''}${e.delta} puntos`,
            e.delta > 0 ? 'points-up' : 'points-down',
          );
          this.deps.renderer.effects.text(
            anchor.x,
            anchor.y,
            `${e.delta > 0 ? '+' : ''}${e.delta}`,
            e.delta > 0 ? '#ffd23f' : '#ff8a80',
          );
          break;
        case 'tip':
          this.deps.hud.message(e.text, 'tip');
          break;
        case 'info':
          this.deps.hud.message(e.text);
          break;
        case 'lick':
          this.deps.renderer.effects.hearts(anchor.x, anchor.y + 20, 5);
          this.deps.hud.message(`¡Pan le dio un lengüetazo de cariño a ${HUMANS[e.human].name}! 💕`);
          break;
        case 'milestone':
          this.deps.hud.message(`Nuevo hito en el Álbum de cariño: ${milestoneTitle(e.id)}`);
          break;
        case 'sound':
          this.deps.audio.play(e.name);
          break;
      }
    }
  }

  private reportFatal(err: unknown): void {
    if (typeof console !== 'undefined') console.error('[Pan] Error inesperado:', err);
    if (this.fatalReported) return;
    this.fatalReported = true;
    this.persist();
    this.deps.hud.message(
      'Ocurrió un problema inesperado. Tu progreso quedó guardado: recarga la página para continuar.',
      'tip',
    );
    this.deps.hud.flush();
  }
}
