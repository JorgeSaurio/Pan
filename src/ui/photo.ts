import { WORLD } from '../config/balance';
import { HUMANS } from '../core/content';
import { computeMood, isNight } from '../core/needs';
import type { GameState } from '../core/types';

const PAD = 48;
const CAPTION_H = 156;
const RADIUS = 20;

export interface PhotoOptions {
  highContrast?: boolean;
  /** Fecha a mostrar; por defecto, hoy. Inyectable para pruebas. */
  date?: Date;
}

/** Compone una foto enmarcada del fotograma actual del lienzo y devuelve un PNG (data URL). */
export function renderPhoto(
  source: HTMLCanvasElement,
  state: GameState,
  opts: PhotoOptions = {},
): string {
  const w = WORLD.width + PAD * 2;
  const h = WORLD.height + PAD * 2 + CAPTION_H;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return source.toDataURL('image/png');

  const bg = opts.highContrast ? '#000000' : '#fff7ec';
  const surface = opts.highContrast ? '#000000' : '#ffffff';
  const ink = opts.highContrast ? '#ffffff' : '#2b1608';
  const accent = opts.highContrast ? '#ffd23f' : '#a8430b';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Tarjeta con la escena, con borde.
  ctx.fillStyle = surface;
  ctx.strokeStyle = opts.highContrast ? '#ffffff' : '#d9b98f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(PAD / 2, PAD / 2, w - PAD, WORLD.height + PAD * 1.5, 28);
  ctx.fill();
  ctx.stroke();

  // Recorte redondeado de la escena renderizada.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(PAD, PAD, WORLD.width, WORLD.height, RADIUS);
  ctx.clip();
  ctx.drawImage(source, 0, 0, WORLD.width, WORLD.height);
  ctx.restore();

  // Pie de foto.
  const mood = computeMood(state.needs, state.pan.activity, isNight(state.dayPhase));
  const human = HUMANS[state.activeHuman];
  const x = PAD;
  let y = PAD + WORLD.height + 46;

  ctx.fillStyle = accent;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Pan y su manada', x, y);

  ctx.fillStyle = ink;
  ctx.font = '600 22px system-ui, sans-serif';
  y += 38;
  ctx.fillText(`Pan está ${mood} · ${state.score} puntos`, x, y);

  ctx.fillStyle = opts.highContrast ? '#ffffff' : '#5c4433';
  ctx.font = '20px system-ui, sans-serif';
  y += 32;
  const date = (opts.date ?? new Date()).toLocaleDateString('es-CL', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  ctx.fillText(`Cuidada por ${human.name} · ${date}`, x, y);

  // Corazones decorativos arriba a la derecha.
  ctx.fillStyle = accent;
  const hearts = opts.highContrast ? '♥♥♥' : '💕';
  ctx.font = '28px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(hearts, w - PAD, PAD + 42);

  return out.toDataURL('image/png');
}

/** Descarga un data URL como archivo, usando un enlace efímero. */
export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
