import { MILESTONES } from '../core/album';
import { HUMAN_IDS, type GameState } from '../core/types';

const W = 1200;
const H = 860;

export interface DiplomaOptions {
  highContrast?: boolean;
  date?: Date;
  /** Total de lengüetazos recibidos (se pasa desde la sesión para no recalcular). */
  totalLicks: number;
}

/** Renderiza un certificado de cuidador responsable como PNG (data URL). Sin datos personales. */
export function renderDiploma(state: GameState, opts: DiplomaOptions): string {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const ink = opts.highContrast ? '#ffffff' : '#2b1608';
  const accent = opts.highContrast ? '#ffd23f' : '#a8430b';
  const muted = opts.highContrast ? '#ffffff' : '#5c4433';
  const surface = opts.highContrast ? '#000000' : '#fffaf2';
  const border = opts.highContrast ? '#ffffff' : '#d9b98f';

  ctx.fillStyle = surface;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(28, 28, W - 56, H - 56);
  ctx.lineWidth = 2;
  ctx.strokeStyle = border;
  ctx.strokeRect(44, 44, W - 88, H - 88);

  ctx.textAlign = 'center';

  ctx.fillStyle = accent;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('PAN Y SU MANADA', W / 2, 118);

  ctx.fillStyle = ink;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('Certificado de Cuidador Responsable', W / 2, 190);

  ctx.fillStyle = muted;
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Otorgado a', W / 2, 262);

  // Línea en blanco para escribir el nombre a mano (no se pide ningún dato).
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 260, 320);
  ctx.lineTo(W / 2 + 260, 320);
  ctx.stroke();

  ctx.fillStyle = muted;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('por cuidar a Pan con cariño, constancia y responsabilidad.', W / 2, 372);

  // Estadísticas del logro.
  const unlocked = state.milestones.length;
  const stats: [string, string][] = [
    ['Puntos de cuidado', String(state.score)],
    ['Hitos logrados', `${unlocked}/${MILESTONES.length}`],
    ['Lengüetazos recibidos', String(opts.totalLicks)],
    ['Cuidadores', `${HUMAN_IDS.length}`],
  ];
  const boxW = 220;
  const gap = 24;
  const totalW = stats.length * boxW + (stats.length - 1) * gap;
  let bx = (W - totalW) / 2;
  const by = 430;
  for (const [label, value] of stats) {
    ctx.fillStyle = opts.highContrast ? '#000000' : '#ffffff';
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, 120, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(value, bx + boxW / 2, by + 64);
    ctx.fillStyle = muted;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(label, bx + boxW / 2, by + 98);
    bx += boxW + gap;
  }

  const date = (opts.date ?? new Date()).toLocaleDateString('es-CL', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  ctx.fillStyle = muted;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Emitido el ${date}`, W / 2, H - 150);

  ctx.fillStyle = ink;
  ctx.font = 'italic 24px system-ui, sans-serif';
  ctx.fillText('"Cuidar a un animal es una responsabilidad diaria que se devuelve en cariño."', W / 2, H - 96);

  ctx.fillStyle = accent;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('🐾 Pan y su manada 🐾', W / 2, H - 52);

  return canvas.toDataURL('image/png');
}
