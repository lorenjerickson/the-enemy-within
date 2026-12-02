import { DecalLayer } from '../core/DecalLayer.js';
import { ParticlePool } from '../core/ParticlePool.js';
import { SrdDamageType, Vec2 } from '../types.js';
export interface ImpactContext {
    target: Vec2;
    angle: number;
    unit: number;
    intensity: number;
    particles: ParticlePool;
    decals: DecalLayer;
}
export type ImpactHandler = (ctx: ImpactContext) => void;
export declare const DAMAGE_IMPACT_HANDLERS: Record<SrdDamageType, ImpactHandler>;
