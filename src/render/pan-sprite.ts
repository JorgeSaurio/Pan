import type { Mood } from '../core/types';
import { PAN_COLORS as C } from './palette';

export interface PanPose {
  facing: 1 | -1;
  /** Tiempo de animación en segundos. */
  t: number;
  mood: Mood;
  /** Lengüetazo en curso (0 = no). */
  lick: number;
  harness: boolean;
  /** Pan corre (patas más rápidas). */
  running: boolean;
  /** Nivel de vínculo (0–4): acelera la cola. */
  bondLevel: number;
  reducedMotion: boolean;
  scale: number;
}

/** Motas grises fijas del pelaje (posiciones relativas al cuerpo). */
const TICKS: readonly [number, number, number][] = [
  [-28, -52, 2.2],
  [-18, -60, 1.6],
  [-8, -48, 2],
  [4, -57, 1.4],
  [14, -46, 1.8],
  [-34, -40, 1.5],
  [-22, -36, 2],
  [0, -38, 1.5],
  [20, -56, 1.3],
  [-12, -64, 1.2],
  [8, -66, 1.1],
  [-38, -58, 1.4],
  [26, -44, 1.2],
  [-4, -30, 1.3],
];

function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot = 0,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

function leg(ctx: CanvasRenderingContext2D, x: number, swing: number): void {
  ctx.save();
  ctx.translate(x, -36);
  ctx.rotate(swing);
  ctx.fillStyle = C.white;
  ctx.beginPath();
  ctx.roundRect(-5, 0, 10, 34, 5);
  ctx.fill();
  ctx.fillStyle = C.ticking;
  ellipse(ctx, 1, 12, 1.4, 1.4);
  ctx.fillStyle = C.black;
  ellipse(ctx, 3, 33, 1.2, 1);
  ellipse(ctx, -1, 33, 1.2, 1);
  ctx.restore();
}

function ear(ctx: CanvasRenderingContext2D, baseX: number, baseY: number, angle: number): void {
  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.rotate(angle);
  ctx.fillStyle = C.black;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.quadraticCurveTo(-8, -22, 0, -34);
  ctx.quadraticCurveTo(9, -20, 10, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C.earInner;
  ctx.beginPath();
  ctx.moveTo(-5, -3);
  ctx.quadraticCurveTo(-4, -18, 0, -26);
  ctx.quadraticCurveTo(5, -16, 5, -3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function head(
  ctx: CanvasRenderingContext2D,
  pose: PanPose,
  sad: boolean,
  sleeping: boolean,
  yawn: boolean,
): void {
  const earDrop = sad || sleeping ? 0.9 : 0;
  // Orejas grandes y erguidas (como en las fotos); caen hacia atrás si está triste o dormida.
  ear(ctx, -8, -12, -0.25 - earDrop);
  // Cabeza negra
  ctx.fillStyle = C.black;
  ellipse(ctx, 0, 0, 19, 17);
  ear(ctx, 6, -13, 0.12 - earDrop * 0.8);
  // Hocico blanco con motas
  ctx.fillStyle = C.white;
  ellipse(ctx, 17, 6, 13, 9, 0.1);
  ctx.fillStyle = C.ticking;
  ellipse(ctx, 15, 9, 1, 1);
  ellipse(ctx, 19, 8, 0.9, 0.9);
  // Mejillas y cejas color fuego
  ctx.fillStyle = C.tan;
  ellipse(ctx, 6, 7, 6, 5);
  ellipse(ctx, 6, -8, 3.5, 2.2, -0.2);
  // Nariz
  ctx.fillStyle = C.nose;
  ellipse(ctx, 27.5, 3.5, 4.5, 3.6);
  // Ojo
  if (sleeping) {
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(7, -2, 3.5, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else {
    ctx.fillStyle = C.eye;
    ellipse(ctx, 7, -2, 4.2, sad ? 3.4 : 4.6);
    ctx.fillStyle = '#ffffff';
    ellipse(ctx, 8.5, -3.5, 1.4, 1.4);
  }
  // Boca: lengua al dar lengüetazos o al estar feliz; bostezo si tiene sueño
  if (yawn) {
    ctx.fillStyle = '#5b1f2a';
    ellipse(ctx, 22, 13, 6, 5);
    ctx.fillStyle = C.tongue;
    ellipse(ctx, 22, 16, 4, 2.5);
  } else if (pose.lick > 0 || pose.mood === 'feliz') {
    const out = pose.lick > 0 && !pose.reducedMotion ? 3 + Math.abs(Math.sin(pose.t * 14)) * 5 : 3;
    ctx.fillStyle = C.tongue;
    ctx.beginPath();
    ctx.roundRect(19, 11, 7, 4 + out, 3.5);
    ctx.fill();
  }
}

function tail(ctx: CanvasRenderingContext2D, angle: number, low: boolean): void {
  ctx.save();
  ctx.translate(-44, -54);
  ctx.rotate(low ? 0.9 : angle);
  ctx.strokeStyle = C.white;
  ctx.lineCap = 'round';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-14, -10, -10, -28);
  ctx.stroke();
  ctx.restore();
}

/**
 * Dibuja a Pan con los pies en (x, y). Vista lateral mirando a la derecha;
 * facing = −1 la refleja.
 */
export function drawPan(ctx: CanvasRenderingContext2D, x: number, y: number, pose: PanPose): void {
  const rm = pose.reducedMotion;
  const lying = pose.mood === 'durmiendo' || pose.mood === 'triste';
  const sleeping = pose.mood === 'durmiendo';
  const sad = pose.mood === 'triste';
  const happy = pose.mood === 'feliz' || pose.lick > 0;
  const wagSpeed = sad ? 0 : 6 + pose.bondLevel * 3 + (pose.lick > 0 ? 6 : 0);
  const wag = rm ? 0.1 : Math.sin(pose.t * wagSpeed) * (sad ? 0 : 0.35);
  const hop =
    !rm && !lying && (pose.lick > 0 || (happy && pose.bondLevel >= 3))
      ? -Math.abs(Math.sin(pose.t * 5)) * 10
      : 0;
  const stride = pose.running && !rm ? Math.sin(pose.t * 16) * 0.5 : 0;
  const breathe = rm ? 0 : Math.sin(pose.t * (sleeping ? 1.5 : 3)) * (sleeping ? 1.2 : 0.6);
  const yawn = pose.mood === 'con sueño' && !rm && pose.t % 6 < 1.2;

  ctx.save();
  ctx.translate(x, y);
  // Sombra (no salta)
  ctx.fillStyle = C.shadow;
  ellipse(ctx, 0, 0, 46 * pose.scale, 8 * pose.scale);
  ctx.scale(pose.facing * pose.scale, pose.scale);
  ctx.translate(0, hop + (lying ? 24 : 0));

  tail(ctx, -0.2 + wag, sad);

  if (!lying) {
    leg(ctx, -30, -stride);
    leg(ctx, 24, stride);
  }

  // Cuerpo blanco con motas grises
  ctx.fillStyle = C.white;
  ellipse(ctx, 0, -50 + breathe, 46, lying ? 20 : 23);
  ctx.fillStyle = C.ticking;
  for (const [tx, ty, r] of TICKS) ellipse(ctx, tx, ty + breathe, r, r * 0.8);
  // Mancha negra en la base de la cola
  ctx.fillStyle = C.black;
  ellipse(ctx, -36, -58 + breathe, 11, 10, 0.3);

  if (!lying) {
    leg(ctx, -20, stride);
    leg(ctx, 34, -stride);
  } else {
    // Patas delanteras estiradas al estar echada
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.roundRect(22, -34, 34, 9, 4.5);
    ctx.fill();
  }

  // Arnés rojo para los paseos
  if (pose.harness) {
    ctx.fillStyle = C.harness;
    ctx.beginPath();
    ctx.roundRect(14, -74, 12, 44, 4);
    ctx.fill();
    ctx.fillStyle = C.harnessDark;
    ctx.beginPath();
    ctx.roundRect(-6, -74, 32, 8, 3);
    ctx.fill();
    ctx.fillStyle = '#c9c9c9';
    ellipse(ctx, 6, -76, 3, 3);
  }

  // Cuello blanco que une el cuerpo con la cabeza
  ctx.fillStyle = C.white;
  ellipse(ctx, lying ? 36 : 30, lying ? -46 : -64, 15, lying ? 12 : 18, lying ? 0 : -0.5);

  // Cabeza (se apoya en el suelo si está echada)
  ctx.save();
  ctx.translate(lying ? 46 : 40, lying ? -42 : -80);
  if (lying) ctx.rotate(0.15);
  // Collar de mostacillas de colores
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = C.beads[i] ?? C.tan;
    ellipse(ctx, -12 + i * 3.4, 15 + Math.sin(i * 0.9) * 1.2, 2.1, 2.1);
  }
  head(ctx, pose, sad, sleeping, yawn);
  ctx.restore();

  ctx.restore();
}
