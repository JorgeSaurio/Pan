import { WORLD } from '../config/balance';
import { bondLevel } from '../core/bond';
import { DOG_INFO, dogsInScene } from '../core/dogs-ai';
import { computeMood, isNight } from '../core/needs';
import type { GameState } from '../core/types';
import { drawDog, drawHuman } from './characters';
import { Effects } from './effects';
import { drawPan } from './pan-sprite';
import { drawBeach, drawHouse, drawPark, drawParadise, nightAmount } from './scenes';

export interface ViewOptions {
  reducedMotion: boolean;
  highContrast: boolean;
}

/** Dibuja el estado del juego en un canvas. No modifica el estado. */
export class Renderer {
  /** Amplitud máxima del vaivén de Pan al correr. */
  static readonly MAX_SWING = 120;
  readonly effects = new Effects();
  private readonly ctx: CanvasRenderingContext2D;
  private zzzTimer = 0;
  private lastDogX = new Map<string, number>();
  /** Última posición dibujada de Pan (incluye el vaivén al correr). */
  private drawnPan: { x: number; y: number; scene: GameState['scene'] } | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D no disponible');
    this.ctx = ctx;
    this.resize();
  }

  /** Ajusta la resolución interna a la densidad de píxeles de la pantalla. */
  resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = WORLD.width * dpr;
    this.canvas.height = WORLD.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  draw(state: GameState, t: number, dt: number, view: ViewOptions): void {
    const ctx = this.ctx;
    const night = nightAmount(state.dayPhase);
    if (state.scene === 'house') drawHouse(ctx, night, t, view.reducedMotion);
    else if (state.scene === 'park') drawPark(ctx, night, t, view.reducedMotion);
    else if (state.scene === 'beach') drawBeach(ctx, night, t, view.reducedMotion);
    else drawParadise(ctx, night, t, view.reducedMotion);

    const mood = computeMood(state.needs, state.pan.activity, isNight(state.dayPhase));
    const human = state.activeHuman;
    const humanX = state.scene === 'house' ? 110 : Math.max(60, state.pan.x - 110);
    const humanY = state.scene === 'house' ? 470 : Math.min(WORLD.groundBottom, state.pan.y + 10);

    // Orden por profundidad: lo que está más abajo se dibuja encima.
    const drawables: { y: number; draw: () => void }[] = [];
    drawables.push({
      y: humanY,
      draw: () => drawHuman(ctx, human, humanX, humanY, t, view.reducedMotion, true),
    });
    if (state.scene !== 'house') {
      for (const dog of dogsInScene(state.dogs, state.scene)) {
        const prev = this.lastDogX.get(dog.id) ?? dog.x;
        const moving = Math.abs(dog.x - prev) > 0.01 || Math.abs(dog.targetY - dog.y) > 2;
        const facing: 1 | -1 = dog.targetX >= dog.x ? 1 : -1;
        this.lastDogX.set(dog.id, dog.x);
        drawables.push({
          y: dog.y,
          draw: () => {
            drawDog(ctx, dog.id, dog.x, dog.y, facing, t, moving, view.reducedMotion);
            ctx.fillStyle = view.highContrast ? '#ffffff' : '#1f2d16';
            ctx.font = '600 15px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(DOG_INFO[dog.id].name, dog.x, dog.y + 22);
          },
        });
      }
    }
    const pan = state.pan;
    const running =
      pan.activity === 'playing' || pan.activity === 'walking' || pan.activity === 'socializing';
    // Vaivén al correr: más corto en casa (hay muebles) y siempre dentro del lienzo.
    const swing = state.scene === 'house' ? Renderer.MAX_SWING / 2 : Renderer.MAX_SWING;
    const runOffset =
      running && !view.reducedMotion && pan.activity !== 'socializing'
        ? Math.sin(t * 1.5) * swing
        : 0;
    const drawX = Math.min(WORLD.width - 40, Math.max(40, pan.x + runOffset));
    this.drawnPan = { x: drawX, y: pan.y, scene: state.scene };
    drawables.push({
      y: pan.y,
      draw: () => {
        drawPan(ctx, drawX, pan.y, {
          facing: running && runOffset !== 0 ? (Math.cos(t * 1.5) >= 0 ? 1 : -1) : pan.facing,
          t,
          mood,
          lick: pan.lickLeft,
          harness: pan.activity === 'walking' || state.scene === 'park',
          running,
          bondLevel: bondLevel(state.bonds[human]),
          reducedMotion: view.reducedMotion,
          scale: 1.05,
        });
        ctx.fillStyle = view.highContrast ? '#ffffff' : '#2b1608';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Pan', drawX, pan.y + 24);
      },
    });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    if (pan.activity === 'sleeping') {
      this.zzzTimer -= dt;
      if (this.zzzTimer <= 0) {
        this.effects.zzz(drawX + 50 * pan.facing, pan.y - 70);
        this.zzzTimer = 1.2;
      }
    }
    this.effects.update(dt, view.reducedMotion);
    this.effects.draw(ctx);

    if (pan.activityTotal > 0)
      this.progressBar(drawX, pan.y - 150, 1 - pan.activityLeft / pan.activityTotal);
  }

  private progressBar(x: number, y: number, k: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(x - 42, y, 84, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.roundRect(x - 40, y + 2, 80 * Math.max(0, Math.min(1, k)), 8, 4);
    ctx.fill();
  }

  /** Posición en pantalla de Pan (la que se ve), para lanzar efectos sobre ella. */
  panAnchor(state: GameState): { x: number; y: number } {
    const d = this.drawnPan;
    // Si Pan se teletransportó (cambio de escena o salto mayor que el vaivén), usar el estado nuevo.
    const stale =
      !d ||
      d.scene !== state.scene ||
      Math.abs(d.x - state.pan.x) > Renderer.MAX_SWING + 1 ||
      Math.abs(d.y - state.pan.y) > 1;
    const x = stale ? Math.min(WORLD.width - 40, Math.max(40, state.pan.x)) : d.x;
    return { x, y: state.pan.y - 120 };
  }

  /** Olvida lo dibujado en la partida anterior. */
  reset(): void {
    this.drawnPan = null;
    this.effects.clear();
  }
}
