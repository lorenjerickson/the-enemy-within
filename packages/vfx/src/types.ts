export interface Vec2 {
  x: number;
  y: number;
}

export type PhysicalMotion = 'slash' | 'pierce' | 'bludgeon' | 'falling';

export type SrdDamageType =
  | 'bludgeoning'
  | 'piercing'
  | 'slashing'
  | 'acid'
  | 'cold'
  | 'fire'
  | 'force'
  | 'lightning'
  | 'necrotic'
  | 'poison'
  | 'psychic'
  | 'radiant'
  | 'thunder';

export interface AttackVfxPayload {
  origin: Vec2;
  target: Vec2;
  motion: PhysicalMotion;
  primaryDamage: SrdDamageType;
  secondaryDamages?: SrdDamageType[];
  intensity?: number;
  serrated?: boolean;
}

export interface VfxEngineOptions {
  overlayCanvas: HTMLCanvasElement;
  decalCanvas?: HTMLCanvasElement;
  pixelsPerSquare?: number;
  maxParticles?: number;
  onCameraOffset?: (offset: Vec2) => void;
}
