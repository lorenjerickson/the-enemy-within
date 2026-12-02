export * from './types.js';
export { VfxManager } from './VfxManager.js';
export { ParticlePool } from './core/ParticlePool.js';
export { DecalLayer } from './core/DecalLayer.js';
import { AttackVfxPayload, Vec2 } from './types.js';
export declare const LAYERED_WEAPON_PRESETS: {
    piercingPoisonedBlade: (origin: Vec2, target: Vec2) => AttackVfxPayload;
    boilerBurstLance: (origin: Vec2, target: Vec2) => AttackVfxPayload;
    galvanicSawblade: (origin: Vec2, target: Vec2) => AttackVfxPayload;
    vitriolFlail: (origin: Vec2, target: Vec2) => AttackVfxPayload;
    concussionMaul: (origin: Vec2, target: Vec2) => AttackVfxPayload;
};
import { VfxManager } from './VfxManager.js';
import { VfxEngineOptions } from './types.js';
export declare function createStandardVfxManager(options: VfxEngineOptions): VfxManager;
