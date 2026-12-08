import type { DogId, HumanId } from '../core/types';
import { DOG_LOOKS, HUMAN_LOOKS } from './palette';

function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Humano de diseño neutro (sin rasgos de género): cabeza, pelo corto, ropa simple.
 * Los pies quedan en (x, y).
 */
export function drawHuman(
  ctx: CanvasRenderingContext2D,
  id: HumanId,
  x: number,
  y: number,
  t: number,
  reducedMotion: boolean,
  active: boolean,
): void {
  const look = HUMAN_LOOKS[id];
  const sway = reducedMotion ? 0 : Math.sin(t * 2 + x) * 1.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ellipse(ctx, 0, 0, 26, 6);
  // Piernas
  ctx.fillStyle = look.pants;
  ctx.beginPath();
  ctx.roundRect(-14, -58, 12, 58, 5);
  ctx.roundRect(2, -58, 12, 58, 5);
  ctx.fill();
  // Torso
  ctx.fillStyle = look.shirt;
  ctx.beginPath();
  ctx.roundRect(-20, -118 + sway, 40, 66, 14);
  ctx.fill();
  // Brazos
  ctx.beginPath();
  ctx.roundRect(-30, -112 + sway, 11, 48, 5);
  ctx.roundRect(19, -112 + sway, 11, 48, 5);
  ctx.fill();
  ctx.fillStyle = look.skin;
  ellipse(ctx, -24.5, -62 + sway, 6, 6);
  ellipse(ctx, 24.5, -62 + sway, 6, 6);
  // Cabeza
  ellipse(ctx, 0, -138 + sway, 20, 21);
  // Pelo corto (forma neutra)
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  ctx.ellipse(0, -146 + sway, 21, 15, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  // Cara amable
  ctx.fillStyle = '#2a1a12';
  ellipse(ctx, -7, -138 + sway, 2.2, 2.6);
  ellipse(ctx, 7, -138 + sway, 2.2, 2.6);
  ctx.strokeStyle = '#2a1a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -131 + sway, 6, 0.2, Math.PI - 0.2);
  ctx.stroke();
  if (look.elder) {
    // Lentes redondos
    ctx.strokeStyle = '#4a4a4a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-7, -138 + sway, 5.5, 0, Math.PI * 2);
    ctx.moveTo(12.5, -138 + sway);
    ctx.arc(7, -138 + sway, 5.5, 0, Math.PI * 2);
    ctx.moveTo(-1.5, -138 + sway);
    ctx.lineTo(1.5, -138 + sway);
    ctx.stroke();
  }
  if (active) {
    // Indicador de personaje activo: estrella + contorno (no solo color)
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#5a3d00';
    ctx.lineWidth = 2;
    star(ctx, 0, -178, 9, 4.2);
  }
  ctx.restore();
}

function star(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** Perritos acompañantes: diseño propio y simple, distinto de Pan. */
export function drawDog(
  ctx: CanvasRenderingContext2D,
  id: DogId,
  x: number,
  y: number,
  facing: 1 | -1,
  t: number,
  moving: boolean,
  reducedMotion: boolean,
): void {
  const look = DOG_LOOKS[id];
  const stride = moving && !reducedMotion ? Math.sin(t * 10) * 0.4 : 0;
  const wag = reducedMotion ? 0 : Math.sin(t * (id === 'coco' ? 3 : 9)) * 0.3;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ellipse(ctx, 0, 0, 36 * look.size, 7 * look.size);
  ctx.scale(facing * look.size, look.size);
  // Cola
  ctx.save();
  ctx.translate(-34, -44);
  ctx.rotate(-0.6 + wag);
  ctx.strokeStyle = look.body;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-6, -20);
  ctx.stroke();
  ctx.restore();
  // Patas
  ctx.fillStyle = look.body;
  for (const [lx, s] of [
    [-24, -stride],
    [-14, stride],
    [16, stride],
    [26, -stride],
  ] as const) {
    ctx.save();
    ctx.translate(lx, -30);
    ctx.rotate(s);
    ctx.beginPath();
    ctx.roundRect(-4.5, 0, 9, 30, 4);
    ctx.fill();
    ctx.restore();
  }
  // Cuerpo
  ellipse(ctx, 0, -42, 38, 18);
  ctx.fillStyle = look.accent;
  ellipse(ctx, 8, -32, 22, 8);
  // Cabeza
  ctx.fillStyle = look.body;
  ellipse(ctx, 36, -64, 15, 14);
  ctx.fillStyle = look.accent;
  ellipse(ctx, 47, -58, 10, 7);
  if (id === 'coco') {
    // Hocico canoso: es un perrito mayor
    ctx.fillStyle = '#ffffff';
    ellipse(ctx, 49, -56, 7, 4.5);
  }
  ctx.fillStyle = '#1b1b1b';
  ellipse(ctx, 56, -61, 3.5, 3);
  ellipse(ctx, 40, -68, 2.6, 2.8);
  // Orejas
  ctx.fillStyle = look.ear;
  if (look.floppy) {
    ctx.beginPath();
    ctx.ellipse(28, -62, 6, 13, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(26, -70);
    ctx.lineTo(30, -90);
    ctx.lineTo(38, -74);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
