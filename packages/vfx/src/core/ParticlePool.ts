export type ParticleShape = 'circle' | 'spark' | 'smoke' | 'shard' | 'ring';

export interface ParticleSpawnConfig {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag?: number;
  gravity?: number;
  life: number;
  sizeStart: number;
  sizeEnd: number;
  color: string;
  alphaStart?: number;
  alphaEnd?: number;
  shape?: ParticleShape;
  composite?: GlobalCompositeOperation;
  rotation?: number;
  vRot?: number;
}

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  age: number;
  life: number;
  sizeStart: number;
  sizeEnd: number;
  color: string;
  alphaStart: number;
  alphaEnd: number;
  shape: ParticleShape;
  composite: GlobalCompositeOperation;
  rotation: number;
  vRot: number;
}

export class ParticlePool {
  private readonly pool: PooledParticle[];
  private cursor = 0;

  constructor(capacity = 1200) {
    this.pool = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      drag: 0.96,
      gravity: 0,
      age: 0,
      life: 1,
      sizeStart: 4,
      sizeEnd: 0,
      color: '#ffffff',
      alphaStart: 1,
      alphaEnd: 0,
      shape: 'circle',
      composite: 'source-over',
      rotation: 0,
      vRot: 0,
    }));
  }

  public spawn(cfg: ParticleSpawnConfig): void {
    const len = this.pool.length;
    for (let i = 0; i < len; i++) {
      const idx = (this.cursor + i) % len;
      const p = this.pool[idx];
      if (!p.active) {
        this.cursor = (idx + 1) % len;
        p.active = true;
        p.x = cfg.x;
        p.y = cfg.y;
        p.vx = cfg.vx;
        p.vy = cfg.vy;
        p.drag = cfg.drag ?? 0.94;
        p.gravity = cfg.gravity ?? 0;
        p.age = 0;
        p.life = Math.max(0.016, cfg.life);
        p.sizeStart = cfg.sizeStart;
        p.sizeEnd = cfg.sizeEnd;
        p.color = cfg.color;
        p.alphaStart = cfg.alphaStart ?? 1;
        p.alphaEnd = cfg.alphaEnd ?? 0;
        p.shape = cfg.shape ?? 'circle';
        p.composite = cfg.composite ?? 'source-over';
        p.rotation = cfg.rotation ?? 0;
        p.vRot = cfg.vRot ?? 0;
        return;
      }
    }
  }

  public update(dt: number): void {
    const dragFactor = Math.pow(60, dt);
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;

      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }

      const damping = Math.pow(p.drag, dragFactor);
      p.vx *= damping;
      p.vy = p.vy * damping + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;

      const t = p.age / p.life;
      const alpha = p.alphaStart + (p.alphaEnd - p.alphaStart) * t;
      const size = p.sizeStart + (p.sizeEnd - p.sizeStart) * t;
      if (alpha <= 0.01 || size <= 0.1) continue;

      ctx.save();
      ctx.globalCompositeOperation = p.composite;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      switch (p.shape) {
        case 'spark': {
          const speed = Math.hypot(p.vx, p.vy);
          const tail = Math.min(24, Math.max(size * 2, speed * 0.04));
          ctx.lineWidth = Math.max(1, size * 0.5);
          ctx.beginPath();
          ctx.moveTo(-tail, 0);
          ctx.lineTo(0, 0);
          ctx.stroke();
          break;
        }
        case 'shard': {
          ctx.beginPath();
          ctx.moveTo(size, 0);
          ctx.lineTo(-size * 0.6, size * 0.55);
          ctx.lineTo(-size * 0.3, -size * 0.65);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'ring': {
          ctx.lineWidth = Math.max(1.2, size * 0.12);
          ctx.beginPath();
          ctx.arc(0, 0, size, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'smoke':
        case 'circle':
        default: {
          ctx.beginPath();
          ctx.arc(0, 0, size, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
      }

      ctx.restore();
    }
  }
}
