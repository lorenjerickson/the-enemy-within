import { Vec2 } from '../types.js';
export type DecalKind = 'scorch' | 'stain' | 'frost' | 'crater' | 'slash' | 'necrotic';
export declare class DecalLayer {
    private readonly ctx;
    constructor(canvas?: HTMLCanvasElement);
    stamp(kind: DecalKind, pos: Vec2, angle: number, radius: number): void;
    clear(): void;
}
