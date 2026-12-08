import { NIGHT_START, WORLD } from '../config/balance';
import { HOUSE_SPOTS } from '../core/state';
import { SCENE_COLORS as S } from './palette';

const W = WORLD.width;
const H = WORLD.height;

function rect(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Intensidad de la noche (0 = pleno día, 1 = noche cerrada) con transiciones suaves. */
export function nightAmount(dayPhase: number): number {
  const fade = 0.06;
  // Atardecer: se oscurece justo antes de la noche. Amanecer: aclara al final de la noche.
  // Así el escenario nunca se ve oscuro mientras el HUD dice «Día» (isNight).
  if (dayPhase < NIGHT_START - fade) return 0;
  if (dayPhase < NIGHT_START) return (dayPhase - (NIGHT_START - fade)) / fade;
  if (dayPhase > 1 - fade) return (1 - dayPhase) / fade;
  return 1;
}

function mix(a: string, b: string, k: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) =>
    Math.round(((pa >> shift) & 255) * (1 - k) + ((pb >> shift) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

function sky(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  night: number,
): void {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, mix(S.skyDay[0], S.skyNight[0], night));
  g.addColorStop(1, mix(S.skyDay[1], S.skyNight[1], night));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

function sunOrMoon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  night: number,
): void {
  ctx.fillStyle = night > 0.5 ? '#f5f1d6' : '#ffd23f';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (night > 0.5) {
    ctx.fillStyle = mix(S.skyDay[0], S.skyNight[0], night);
    ctx.beginPath();
    ctx.arc(x + r * 0.45, y - r * 0.2, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawHouse(
  ctx: CanvasRenderingContext2D,
  night: number,
  t: number,
  reducedMotion: boolean,
): void {
  rect(ctx, S.wall, 0, 0, W, WORLD.groundTop);
  for (let x = 0; x < W; x += 60) rect(ctx, S.wallStripe, x, 0, 24, WORLD.groundTop);
  // Ventana con cielo (muestra el día o la noche)
  rect(ctx, '#ffffff', 92, 52, 196, 146);
  sky(ctx, 100, 60, 180, 130, night);
  sunOrMoon(ctx, 230, 100, 18, night);
  rect(ctx, '#ffffff', 186, 60, 8, 130);
  rect(ctx, '#ffffff', 100, 121, 180, 8);
  // Repisa de madera con plantas y libros
  rect(ctx, S.shelf, 420, 150, 260, 12);
  rect(ctx, S.shelf, 420, 230, 260, 12);
  rect(ctx, S.shelf, 420, 150, 12, 180);
  rect(ctx, S.shelf, 668, 150, 12, 180);
  const books = ['#3d5a80', '#e07a5f', '#81b29a', '#f2cc8f', '#6d597a'];
  books.forEach((c, i) => rect(ctx, c, 450 + i * 22, 196, 18, 34));
  ctx.fillStyle = '#b5543b';
  ctx.beginPath();
  ctx.moveTo(590, 150);
  ctx.lineTo(630, 150);
  ctx.lineTo(624, 118);
  ctx.lineTo(596, 118);
  ctx.fill();
  ctx.fillStyle = S.leaves;
  for (let i = 0; i < 5; i++) {
    const sway = reducedMotion ? 0 : Math.sin(t + i) * 2;
    ctx.beginPath();
    ctx.ellipse(598 + i * 6 + sway, 104, 5, 16, -0.6 + i * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Piso de madera (como el de la casa de Pan)
  rect(ctx, S.floor, 0, WORLD.groundTop, W, H - WORLD.groundTop);
  ctx.strokeStyle = S.floorLine;
  ctx.lineWidth = 2;
  for (let y = WORLD.groundTop + 30; y < H; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    for (let x = ((y / 34) % 2) * 90; x < W; x += 180) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 34);
      ctx.stroke();
    }
  }
  // Plato de comida
  const b = HOUSE_SPOTS.bowl;
  ctx.fillStyle = S.bowl;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, 30, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = S.food;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y - 4, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Bebedero
  const w = HOUSE_SPOTS.water;
  ctx.fillStyle = S.waterBowl;
  ctx.beginPath();
  ctx.ellipse(w.x, w.y, 28, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = S.water;
  ctx.beginPath();
  ctx.ellipse(w.x, w.y - 3, 21, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cama de Pan con manta roja
  const bed = HOUSE_SPOTS.bed;
  ctx.fillStyle = S.bedFrame;
  ctx.beginPath();
  ctx.roundRect(bed.x - 95, bed.y - 40, 190, 56, 26);
  ctx.fill();
  ctx.fillStyle = S.bedCushion;
  ctx.beginPath();
  ctx.roundRect(bed.x - 82, bed.y - 34, 164, 40, 20);
  ctx.fill();
  ctx.fillStyle = S.blanket;
  ctx.beginPath();
  ctx.roundRect(bed.x + 30, bed.y - 36, 52, 30, 12);
  ctx.fill();
  // Etiquetas con texto (no solo color)
  ctx.fillStyle = '#3b2412';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Comida', b.x, b.y + 32);
  ctx.fillText('Agua', w.x, w.y + 32);
  ctx.fillText('Cama', bed.x, bed.y + 40);
  // Penumbra nocturna
  if (night > 0) {
    ctx.fillStyle = `rgba(20, 24, 60, ${0.35 * night})`;
    ctx.fillRect(0, 0, W, H);
  }
}

export function drawPark(
  ctx: CanvasRenderingContext2D,
  night: number,
  t: number,
  reducedMotion: boolean,
): void {
  sky(ctx, 0, 0, W, WORLD.groundTop, night);
  if (night > 0.5) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 30; i++) {
      // Titileo lento (muy por debajo de 3 destellos por segundo)
      const a = reducedMotion ? 0.8 : 0.5 + 0.4 * Math.sin(t * 0.8 + i);
      ctx.globalAlpha = a * night;
      ctx.fillRect((i * 137) % W, (i * 53) % 200, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  sunOrMoon(ctx, 820, 80, 34, night);
  // Colinas
  ctx.fillStyle = mix(S.hill, '#2f4f3a', night * 0.7);
  ctx.beginPath();
  ctx.ellipse(220, WORLD.groundTop + 20, 320, 90, 0, Math.PI, Math.PI * 2);
  ctx.ellipse(760, WORLD.groundTop + 20, 360, 110, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  // Árboles
  for (const tx of [90, 380, 900]) {
    rect(ctx, S.trunk, tx - 10, WORLD.groundTop - 90, 20, 100);
    ctx.fillStyle = mix(S.leaves, '#1f3b2a', night * 0.7);
    ctx.beginPath();
    ctx.arc(tx, WORLD.groundTop - 110, 48, 0, Math.PI * 2);
    ctx.arc(tx - 30, WORLD.groundTop - 80, 34, 0, Math.PI * 2);
    ctx.arc(tx + 30, WORLD.groundTop - 80, 34, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pasto y sendero
  rect(ctx, mix(S.grass, '#2d5a35', night * 0.7), 0, WORLD.groundTop, W, H - WORLD.groundTop);
  ctx.fillStyle = mix(S.path, '#6f6450', night * 0.7);
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.bezierCurveTo(300, 420, 600, 520, W, 450);
  ctx.lineTo(W, 500);
  ctx.bezierCurveTo(600, 560, 300, 470, 0, 520);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix(S.grassDark, '#244a2c', night * 0.7);
  for (let i = 0; i < 60; i++) {
    const gx = (i * 97) % W;
    const gy = WORLD.groundTop + 10 + ((i * 41) % 150);
    ctx.fillRect(gx, gy, 3, 8);
  }
  // Banca
  rect(ctx, '#8a5a3b', 520, 300, 120, 10);
  rect(ctx, '#8a5a3b', 520, 280, 120, 8);
  rect(ctx, '#5b3b27', 530, 310, 8, 26);
  rect(ctx, '#5b3b27', 622, 310, 8, 26);
}
