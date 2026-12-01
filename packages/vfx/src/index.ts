export * from './types.js';
export { VfxManager } from './VfxManager.js';
export { ParticlePool } from './core/ParticlePool.js';
export { DecalLayer } from './core/DecalLayer.js';

import { AttackVfxPayload, Vec2 } from './types.js';

export const LAYERED_WEAPON_PRESETS = {
  piercingPoisonedBlade: (origin: Vec2, target: Vec2): AttackVfxPayload => ({
    origin,
    target,
    motion: 'pierce',
    primaryDamage: 'piercing',
    secondaryDamages: ['poison'],
    intensity: 1.1,
  }),

  boilerBurstLance: (origin: Vec2, target: Vec2): AttackVfxPayload => ({
    origin,
    target,
    motion: 'pierce',
    primaryDamage: 'piercing',
    secondaryDamages: ['fire'],
    intensity: 1.25,
  }),

  galvanicSawblade: (origin: Vec2, target: Vec2): AttackVfxPayload => ({
    origin,
    target,
    motion: 'slash',
    primaryDamage: 'slashing',
    secondaryDamages: ['lightning'],
    serrated: true,
    intensity: 1.2,
  }),

  vitriolFlail: (origin: Vec2, target: Vec2): AttackVfxPayload => ({
    origin,
    target,
    motion: 'bludgeon',
    primaryDamage: 'bludgeoning',
    secondaryDamages: ['acid'],
    intensity: 1.15,
  }),

  concussionMaul: (origin: Vec2, target: Vec2): AttackVfxPayload => ({
    origin,
    target,
    motion: 'bludgeon',
    primaryDamage: 'bludgeoning',
    secondaryDamages: ['thunder', 'force'],
    intensity: 1.35,
  }),
};

import { VfxManager } from './VfxManager.js';
import { DAMAGE_IMPACT_HANDLERS } from './presets/damageEffects.js';
import { SrdDamageType, VfxEngineOptions } from './types.js';

export function createStandardVfxManager(options: VfxEngineOptions): VfxManager {
  const manager = new VfxManager(options);
  (Object.keys(DAMAGE_IMPACT_HANDLERS) as SrdDamageType[]).forEach((type) => {
    manager.registerEffect(type, DAMAGE_IMPACT_HANDLERS[type]);
  });
  return manager;
}
