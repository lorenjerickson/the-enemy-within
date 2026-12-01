import { DecalLayer } from './core/DecalLayer.js';
import { ParticlePool } from './core/ParticlePool.js';
import { drawArcRibbon, drawGalvanicArc } from './primitives/WeaponStrokes.js';
import { AttackVfxPayload, SrdDamageType, Vec2, VfxEngineOptions } from './types.js';

export interface ImpactContext {
  target: Vec2;
  angle: number;
  unit: number;
  intensity: number;
  particles: ParticlePool;
  decals: DecalLayer;
}

export type ImpactHandler = (ctx: ImpactContext) => void;

interface ActiveAttack {
  payload: AttackVfxPayload;
  elapsed: number;
  duration: number;
  impactTriggered: boolean;
  impactTime: number;
}

export class VfxManager {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly decals: DecalLayer;
  private readonly particles: ParticlePool;
  private readonly unit: number;
  private readonly onCameraOffset?: (offset: Vec2) => void;
  private readonly handlers = new Map<string, ImpactHandler>();

  private attacks: ActiveAttack[] = [];
  private hitStopRemaining = 0;
  private shakeIntensity = 0;
  private rafId: number | null = null;
  private lastTime = 0;

  constructor(options: VfxEngineOptions) {
    const context = options.overlayCanvas.getContext('2d');
    if (!context) {
      throw new Error('VfxManager requires a valid 2D canvas context.');
    }
    this.ctx = context;
    this.decals = new DecalLayer(options.decalCanvas);
    this.particles = new ParticlePool(options.maxParticles ?? 1200);
    this.unit = options.pixelsPerSquare ?? 70;
    this.onCameraOffset = options.onCameraOffset;
  }

  public registerEffect(damageType: SrdDamageType | string, handler: ImpactHandler): this {
    this.handlers.set(damageType, handler);
    return this;
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(rawDt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public playAttack(payload: AttackVfxPayload): void {
    const duration = payload.motion === 'pierce' ? 0.32 : 0.42;
    const impactTime = duration * 0.38;
    this.attacks.push({
      payload,
      elapsed: 0,
      duration,
      impactTriggered: false,
      impactTime,
    });
  }

  public clearDecals(): void {
    this.decals.clear();
  }

  private update(dt: number): void {
    if (this.hitStopRemaining > 0) {
      this.hitStopRemaining = Math.max(0, this.hitStopRemaining - dt);
      this.particles.update(dt * 0.25);
      return;
    }

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 28);
      if (this.onCameraOffset) {
        this.onCameraOffset({
          x: (Math.random() - 0.5) * 2 * this.shakeIntensity,
          y: (Math.random() - 0.5) * 2 * this.shakeIntensity,
        });
      }
    } else if (this.onCameraOffset) {
      this.onCameraOffset({ x: 0, y: 0 });
    }

    this.particles.update(dt);

    for (let i = this.attacks.length - 1; i >= 0; i--) {
      const atk = this.attacks[i];
      atk.elapsed += dt;

      if (!atk.impactTriggered && atk.elapsed >= atk.impactTime) {
        atk.impactTriggered = true;
        this.triggerImpact(atk.payload);
      }

      if (atk.elapsed >= atk.duration) {
        this.attacks.splice(i, 1);
      }
    }
  }

  private triggerImpact(payload: AttackVfxPayload): void {
    const intensity = payload.intensity ?? 1;
    const angle = Math.atan2(
      payload.target.y - payload.origin.y,
      payload.target.x - payload.origin.x
    );

    if (payload.motion === 'bludgeon' || payload.motion === 'falling') {
      this.hitStopRemaining = 0.055;
      this.shakeIntensity = 6 * intensity;
    } else if (payload.motion === 'slash') {
      this.hitStopRemaining = 0.035;
      this.shakeIntensity = 3 * intensity;
    }

    const allDamages = [payload.primaryDamage, ...(payload.secondaryDamages ?? [])];
    for (const dmg of allDamages) {
      const handler = this.handlers.get(dmg);
      if (handler) {
        handler({
          target: payload.target,
          angle,
          unit: this.unit,
          intensity,
          particles: this.particles,
          decals: this.decals,
        });
      }
    }
  }

  private render(): void {
    const { width, height } = this.ctx.canvas;
    this.ctx.clearRect(0, 0, width, height);

    for (const atk of this.attacks) {
      this.renderWeaponMotion(atk);
    }

    this.particles.render(this.ctx);
  }

  private renderWeaponMotion(atk: ActiveAttack): void {
    const { payload, elapsed, duration } = atk;
    const progress = Math.min(1, elapsed / duration);
    const fade = 1 - Math.pow(progress, 2);
    const angle = Math.atan2(
      payload.target.y - payload.origin.y,
      payload.target.x - payload.origin.x
    );
    const dist = Math.hypot(
      payload.target.x - payload.origin.x,
      payload.target.y - payload.origin.y
    );

    if (payload.motion === 'slash' || payload.motion === 'bludgeon') {
      const sweep = payload.motion === 'bludgeon' ? 2.2 : 1.7;
      const thickness = (payload.motion === 'bludgeon' ? 0.34 : 0.2) * this.unit;
      const color = payload.motion === 'bludgeon' ? '#6e685f' : '#c9c4ba';
      const currentEnd = angle - sweep * 0.5 + sweep * Math.min(1, progress * 2.4);

      drawArcRibbon(
        this.ctx,
        payload.origin,
        Math.max(this.unit * 0.65, dist),
        angle - sweep * 0.5,
        currentEnd,
        thickness,
        color,
        fade * 0.85,
        Boolean(payload.serrated)
      );

      if (
        payload.primaryDamage === 'lightning' ||
        payload.secondaryDamages?.includes('lightning')
      ) {
        drawGalvanicArc(
          this.ctx,
          payload.origin,
          payload.target,
          this.unit * 0.18,
          '#c7dcff',
          fade
        );
      }
    } else if (payload.motion === 'pierce') {
      this.ctx.save();
      this.ctx.globalAlpha = fade;
      this.ctx.strokeStyle = '#d6d0c4';
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.moveTo(payload.origin.x, payload.origin.y);
      this.ctx.lineTo(payload.target.x, payload.target.y);
      this.ctx.stroke();
      this.ctx.restore();
    } else if (payload.motion === 'falling') {
      const scale = 1 + (1 - Math.min(1, progress * 2.6)) * 1.4;
      this.ctx.save();
      this.ctx.globalAlpha = fade * 0.65;
      this.ctx.strokeStyle = '#8c857b';
      this.ctx.lineWidth = 2.5;
      this.ctx.beginPath();
      this.ctx.arc(payload.target.x, payload.target.y, this.unit * 0.35 * scale, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.restore();
    }
  }
}
