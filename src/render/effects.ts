/** Partículas visuales (corazones y textos flotantes). Viven solo en la capa de render. */

interface Particle {
  kind: 'heart' | 'text' | 'zzz';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

const MAX_PARTICLES = 60;

export class Effects {
  private particles: Particle[] = [];

  hearts(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.push({
        kind: 'heart',
        x: x + (i - count / 2) * 14,
        y,
        vx: (i % 2 === 0 ? -1 : 1) * (6 + i * 2),
        vy: -40 - i * 6,
        life: 1.6,
        maxLife: 1.6,
        text: '',
        color: '#e94f64',
      });
    }
  }

  text(x: number, y: number, text: string, color: string): void {
    this.push({ kind: 'text', x, y, vx: 0, vy: -30, life: 1.4, maxLife: 1.4, text, color });
  }

  zzz(x: number, y: number): void {
    this.push({
      kind: 'zzz',
      x,
      y,
      vx: 10,
      vy: -18,
      life: 2,
      maxLife: 2,
      text: 'z',
      color: '#ffffff',
    });
  }

  private push(p: Particle): void {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(p);
  }

  clear(): void {
    this.particles = [];
  }

  update(dt: number, reducedMotion: boolean): void {
    const move = reducedMotion ? 0 : 1;
    for (const p of this.particles) {
      p.x += p.vx * dt * move;
      p.y += p.vy * dt * move;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.5)));
      if (p.kind === 'heart') {
        drawHeart(ctx, p.x, p.y, 9, p.color);
      } else {
        ctx.fillStyle = p.color;
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.lineWidth = 3;
        ctx.font =
          p.kind === 'zzz' ? 'bold 22px system-ui, sans-serif' : 'bold 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillText(p.text, p.x, p.y);
      }
    }
    ctx.globalAlpha = 1;
  }
}

export function drawHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.7, y - s * 1.3, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s * 0.9);
  ctx.fill();
}
