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
export declare class ParticlePool {
    private readonly pool;
    private cursor;
    constructor(capacity?: number);
    spawn(cfg: ParticleSpawnConfig): void;
    update(dt: number): void;
    render(ctx: CanvasRenderingContext2D): void;
}
