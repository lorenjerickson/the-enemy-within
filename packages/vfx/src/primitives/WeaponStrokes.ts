import { Vec2 } from '../types.js';

export function drawArcRibbon(
  ctx: CanvasRenderingContext2D,
  center: Vec2,
  radius: number,
  startAngle: number,
  endAngle: number,
  thickness: number,
  color: string,
  alpha: number,
  serrated = false
): void {
  if (alpha <= 0.01) return;
  const segments = serrated ? 24 : 16;
  const step = (endAngle - startAngle) / segments;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const taper = Math.sin(t * Math.PI);
    const tooth = serrated && i % 2 === 1 ? thickness * 0.45 : 0;
    const rOuter = radius + thickness * 0.5 * taper + tooth;
    const a = startAngle + step * i;
    const x = center.x + Math.cos(a) * rOuter;
    const y = center.y + Math.sin(a) * rOuter;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }

  for (let i = segments; i >= 0; i--) {
    const t = i / segments;
    const taper = Math.sin(t * Math.PI);
    const rInner = radius - thickness * 0.5 * taper;
    const a = startAngle + step * i;
    const x = center.x + Math.cos(a) * rInner;
    const y = center.y + Math.sin(a) * rInner;
    ctx.lineTo(x, y);
  }

  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawGalvanicArc(
  ctx: CanvasRenderingContext2D,
  from: Vec2,
  to: Vec2,
  jitter: number,
  color: string,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  const steps = 7;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);

  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const offset = (Math.random() - 0.5) * 2 * jitter;
    ctx.lineTo(from.x + dx * t + nx * offset, from.y + dy * t + ny * offset);
  }

  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.restore();
}
