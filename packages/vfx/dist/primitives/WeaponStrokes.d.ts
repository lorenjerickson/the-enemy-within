import { Vec2 } from '../types.js';
export declare function drawArcRibbon(ctx: CanvasRenderingContext2D, center: Vec2, radius: number, startAngle: number, endAngle: number, thickness: number, color: string, alpha: number, serrated?: boolean): void;
export declare function drawGalvanicArc(ctx: CanvasRenderingContext2D, from: Vec2, to: Vec2, jitter: number, color: string, alpha: number): void;
