import { DecalLayer } from './core/DecalLayer.js';
import { ParticlePool } from './core/ParticlePool.js';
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
export declare class VfxManager {
    private readonly ctx;
    private readonly decals;
    private readonly particles;
    private readonly unit;
    private readonly onCameraOffset?;
    private readonly handlers;
    private attacks;
    private hitStopRemaining;
    private shakeIntensity;
    private rafId;
    private lastTime;
    constructor(options: VfxEngineOptions);
    registerEffect(damageType: SrdDamageType | string, handler: ImpactHandler): this;
    start(): void;
    stop(): void;
    playAttack(payload: AttackVfxPayload): void;
    clearDecals(): void;
    private update;
    private triggerImpact;
    private render;
    private renderWeaponMotion;
}
