import type { Action, StepInput } from '../core/types';

export type Command = { kind: 'action'; action: Action } | { kind: 'pause' } | { kind: 'mute' };

const ACTION_KEYS: Record<string, Action> = {
  '1': { type: 'feed' },
  '2': { type: 'water' },
  '3': { type: 'walk' },
  '4': { type: 'play' },
  '5': { type: 'sleep' },
  '6': { type: 'social', dog: 'nearest', kind: 'greet' },
  '7': { type: 'travel' },
  '8': { type: 'snack' },
  '9': { type: 'relieve' },
  h: { type: 'switchHuman' },
};

const MOVE_KEYS: Record<string, [number, number]> = {
  arrowleft: [-1, 0],
  a: [-1, 0],
  arrowright: [1, 0],
  d: [1, 0],
  arrowup: [0, -1],
  w: [0, -1],
  arrowdown: [0, 1],
  s: [0, 1],
};

/** Traduce una tecla en un comando del juego. Pura y testeable. */
export function keyToCommand(key: string): Command | null {
  const k = key.toLowerCase();
  if (k === 'p' || k === 'escape') return { kind: 'pause' };
  if (k === 'm') return { kind: 'mute' };
  const action = ACTION_KEYS[k];
  return action ? { kind: 'action', action } : null;
}

export function isMoveKey(key: string): boolean {
  return key.toLowerCase() in MOVE_KEYS;
}

/**
 * Teclado del juego. No captura Tab (se reserva para navegar por la interfaz)
 * ni teclas escritas dentro de controles de formulario.
 */
export class Keyboard {
  private held = new Set<string>();
  enabled = false;

  constructor(private readonly onCommand: (c: Command) => void) {
    window.addEventListener('keydown', this.down);
    window.addEventListener('keyup', this.up);
    window.addEventListener('blur', this.reset);
  }

  private static isFormField(target: EventTarget | null): boolean {
    return (
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLTextAreaElement
    );
  }

  private readonly down = (e: KeyboardEvent): void => {
    if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
    if (Keyboard.isFormField(e.target) || document.querySelector('dialog[open]')) return;
    const key = e.key.toLowerCase();
    if (isMoveKey(key)) {
      this.held.add(key);
      e.preventDefault();
      return;
    }
    if (e.repeat) return;
    const cmd = keyToCommand(key);
    if (cmd) {
      e.preventDefault();
      this.onCommand(cmd);
    }
  };

  private readonly up = (e: KeyboardEvent): void => {
    this.held.delete(e.key.toLowerCase());
  };

  readonly reset = (): void => {
    this.held.clear();
  };

  movement(): StepInput {
    let moveX = 0;
    let moveY = 0;
    for (const key of this.held) {
      const v = MOVE_KEYS[key];
      if (v) {
        moveX += v[0];
        moveY += v[1];
      }
    }
    return { moveX: Math.sign(moveX), moveY: Math.sign(moveY) };
  }
}
