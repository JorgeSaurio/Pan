import { describe, expect, it, vi } from 'vitest';
import {
  GameController,
  type AudioPort,
  type HudPort,
  type RendererPort,
} from '../../src/app/controller';
import { createInitialState } from '../../src/core/state';
import type { GameState } from '../../src/core/types';
import type { KeyValueStore } from '../../src/persistence/save';

class MemStore implements KeyValueStore {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

function doubles() {
  const messages: string[] = [];
  const hud: HudPort = {
    message: (t) => messages.push(t),
    flush: vi.fn(),
    update: vi.fn(),
    clearLog: vi.fn(),
    saveWarning: vi.fn(),
  };
  const hearts = vi.fn();
  const text = vi.fn();
  const renderer: RendererPort = {
    panAnchor: () => ({ x: 0, y: 0 }),
    effects: { hearts, text },
    reset: vi.fn(),
  };
  const audio: AudioPort = {
    unlock: vi.fn(),
    play: vi.fn(),
    startMusic: vi.fn(),
    stopMusic: vi.fn(),
  };
  return { hud, renderer, audio, messages, hearts, text };
}

const withHunger = (hunger: number, s: GameState = createInitialState()): GameState => ({
  ...s,
  needs: { ...s.needs, hunger },
});

function makeController() {
  const d = doubles();
  const store = new MemStore();
  let t = 1000;
  const controller = new GameController({
    store,
    hud: d.hud,
    renderer: d.renderer,
    audio: d.audio,
    getInput: () => ({ moveX: 0, moveY: 0 }),
    getSpeed: () => 'normal',
    now: () => t,
  });
  return {
    controller,
    store,
    d,
    advance: (ms: number) => {
      t += ms;
    },
  };
}

describe('GameController: arranque y acciones', () => {
  it('start activa la partida y resetea render y log', () => {
    const { controller, d } = makeController();
    controller.start(createInitialState());
    expect(controller.isInGame).toBe(true);
    expect(controller.isPaused).toBe(false);
    expect(d.renderer.reset).toHaveBeenCalledOnce();
    expect(d.hud.clearLog).toHaveBeenCalledOnce();
  });

  it('dispatch aplica una acción y actualiza el HUD', () => {
    const { controller, d } = makeController();
    controller.start(withHunger(40));
    controller.dispatch({ type: 'feed' });
    expect(controller.currentState?.score).toBeGreaterThan(0);
    expect(d.hud.update).toHaveBeenCalled();
  });

  it('dispatch se ignora en pausa', () => {
    const { controller } = makeController();
    controller.start(withHunger(40));
    controller.pause();
    const before = controller.currentState?.score;
    controller.dispatch({ type: 'feed' });
    expect(controller.currentState?.score).toBe(before);
  });
});

describe('GameController: bucle (tick)', () => {
  it('sin partida en curso, tick devuelve null', () => {
    const { controller } = makeController();
    expect(controller.tick(1000)).toBeNull();
  });

  it('en pausa no simula: drawDt es 0 y el estado no cambia', () => {
    const { controller, advance } = makeController();
    controller.start(withHunger(40));
    const before = controller.currentState;
    controller.pause();
    advance(500);
    const info = controller.tick(1500);
    expect(info?.drawDt).toBe(0);
    expect(controller.currentState).toBe(before);
  });

  it('avanza el tiempo de juego cuando no está en pausa', () => {
    const { controller, advance } = makeController();
    controller.start(createInitialState());
    advance(100);
    const info = controller.tick(1100);
    expect(info).not.toBeNull();
    expect(info?.animTime).toBeGreaterThan(0);
    expect(controller.currentState?.elapsed).toBeGreaterThan(0);
  });

  it('resume reactiva la simulación', () => {
    const { controller, advance } = makeController();
    controller.start(createInitialState());
    controller.pause();
    expect(controller.isPaused).toBe(true);
    advance(200);
    controller.resume();
    expect(controller.isPaused).toBe(false);
    const info = controller.tick(controller.currentState ? 1300 : 1300);
    expect(info).not.toBeNull();
    expect(info?.drawDt).toBeGreaterThan(0);
  });
});

describe('GameController: ciclo de sesión', () => {
  it('endSession devuelve resumen, para la partida y persiste', () => {
    const { controller, store } = makeController();
    const initial = withHunger(40);
    controller.start(initial);
    controller.dispatch({ type: 'feed' });
    const summary = controller.endSession();
    expect(summary).not.toBeNull();
    expect(summary?.totalScore).toBeGreaterThan(0);
    expect(controller.isInGame).toBe(false);
    expect(store.map.size).toBeGreaterThan(0);
  });

  it('persist avisa una sola vez si el almacenamiento falla', () => {
    const d = doubles();
    const broken: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('cuota');
      },
      removeItem: () => undefined,
    };
    const controller = new GameController({
      store: broken,
      hud: d.hud,
      renderer: d.renderer,
      audio: d.audio,
      getInput: () => ({ moveX: 0, moveY: 0 }),
      getSpeed: () => 'normal',
    });
    controller.start(createInitialState());
    controller.persist();
    controller.persist();
    expect(d.hud.saveWarning).toHaveBeenCalledOnce();
  });

  it('un error en el bucle no rompe: informa y detiene (tick null)', () => {
    const d = doubles();
    const controller = new GameController({
      store: new MemStore(),
      hud: d.hud,
      renderer: d.renderer,
      audio: d.audio,
      getInput: () => {
        throw new Error('boom');
      },
      getSpeed: () => 'normal',
      now: () => 1000,
    });
    controller.start(createInitialState());
    const info = controller.tick(1000);
    expect(info).toBeNull();
    expect(controller.hasFatalError).toBe(true);
    expect(d.messages.some((m) => m.includes('problema inesperado'))).toBe(true);
  });
});

describe('GameController: traducción de eventos a la vista', () => {
  it('puntos negativos (sobrealimentar) usa efecto y tono de puntos abajo', () => {
    const { controller, d } = makeController();
    // hambre por encima del umbral de sobrealimentación provoca penalización.
    const s = createInitialState();
    controller.start({ ...s, needs: { ...s.needs, hunger: 100 } });
    controller.dispatch({ type: 'feed' });
    expect(d.messages.some((m) => m.includes('puntos'))).toBe(true);
    expect(d.text).toHaveBeenCalled();
  });

  it('agua innecesaria produce un aviso informativo', () => {
    const { controller, d } = makeController();
    const s = createInitialState();
    controller.start({ ...s, needs: { ...s.needs, thirst: 100 } });
    controller.dispatch({ type: 'water' });
    expect(d.messages.some((m) => m.toLowerCase().includes('sed'))).toBe(true);
  });

  it('un lengüetazo emite corazones y su mensaje', () => {
    const { controller, d } = makeController();
    const s = createInitialState();
    // vínculo cerca del primer umbral (15) + especialista (Sofía alimenta) cruza y da lengüetazo.
    controller.start({ ...s, bonds: { ...s.bonds, sofia: 14 }, needs: { ...s.needs, hunger: 40 } });
    controller.dispatch({ type: 'feed' });
    expect(d.hearts).toHaveBeenCalled();
    expect(d.messages.some((m) => m.includes('lengüetazo'))).toBe(true);
  });

  it('un hito desbloqueado se anuncia con su título', () => {
    const { controller, d } = makeController();
    const s = createInitialState();
    // 9 comidas previas: la siguiente que sirva Sofía llega a 10 y desbloquea el hito.
    controller.start({
      ...s,
      needs: { ...s.needs, hunger: 40 },
      stats: { ...s.stats, feeds: { sofia: 9, tomas: 0, rosa: 0 }, careActions: { sofia: 9, tomas: 0, rosa: 0 } },
    });
    controller.dispatch({ type: 'feed' });
    expect(d.messages.some((m) => m.includes('Álbum de cariño'))).toBe(true);
  });
});
