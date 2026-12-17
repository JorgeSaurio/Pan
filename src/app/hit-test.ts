/**
 * Hit-testing puro sobre el canvas: traduce un punto en coordenadas lógicas del
 * lienzo (`WORLD`) a aquello que el jugador tocó. Sin DOM ni efectos, para probarlo
 * en aislamiento. `main.ts` solo convierte el click de pantalla a coordenadas lógicas.
 */
import { HOUSE_SPOTS } from '../config/balance';
import { DOG_ENTITIES } from '../config/entities';
import { dogsInScene } from '../core/dogs-ai';
import type { DogId, GameState } from '../core/types';

/** Qué se tocó: un perrito (ladrido) o un objeto de la casa (dormir/beber/comer). */
export type ClickTarget =
  | { kind: 'dog'; dog: DogId }
  | { kind: 'object'; object: 'bowl' | 'water' | 'bed' };

/**
 * Punto visible del perrito sobre el lienzo. `renderer` dibuja el cuerpo centrado
 * por encima de los pies (y = pies), así que el centro del "tap" queda más arriba.
 */
function dogCenter(dog: { id: DogId; x: number; y: number }): { x: number; y: number; r: number } {
  const size = DOG_ENTITIES[dog.id].look.size;
  return { x: dog.x, y: dog.y - 42 * size, r: 58 * size };
}

/**
 * Devuelve el perrito más cercano cuyo "tap" contiene el punto, si lo hay.
 * El área es generosa a propósito (dedos/touch) pero no tanto como para robar
 * clicks de objetos (los perros no coexisten con los objetos de la casa).
 */
export function dogAt(
  state: GameState,
  x: number,
  y: number,
): DogId | null {
  let best: DogId | null = null;
  let bestDist = Infinity;
  for (const dog of dogsInScene(state.dogs, state.scene)) {
    const c = dogCenter(dog);
    const d = Math.hypot(c.x - x, c.y - y);
    if (d <= c.r && d < bestDist) {
      best = dog.id;
      bestDist = d;
    }
  }
  return best;
}

function inEllipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number): boolean {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

/** Objeto de la casa tocado (solo aplica en el escenario `house`). */
export function houseObjectAt(state: GameState, x: number, y: number): ClickTarget | null {
  if (state.scene !== 'house') return null;
  const { bowl, water, bed } = HOUSE_SPOTS;
  // Cama: caja amplia alrededor del colchón (el dibujo mide ~190×56).
  if (x >= bed.x - 100 && x <= bed.x + 100 && y >= bed.y - 60 && y <= bed.y + 60) {
    return { kind: 'object', object: 'bed' };
  }
  if (inEllipse(x, y, bowl.x, bowl.y, 46, 34)) return { kind: 'object', object: 'bowl' };
  if (inEllipse(x, y, water.x, water.y, 46, 34)) return { kind: 'object', object: 'water' };
  return null;
}

/** Resuelve qué se tocó con un click en coordenadas lógicas del lienzo. */
export function hitTest(state: GameState, x: number, y: number): ClickTarget | null {
  const dog = dogAt(state, x, y);
  if (dog) return { kind: 'dog', dog };
  return houseObjectAt(state, x, y);
}
