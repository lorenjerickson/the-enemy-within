/**
 * A visual effect as its designer made it: layers, each of many of one plain shape that appear somewhere in an area, move,
 * turn, grow or shrink, and fade. What an effect looks like is only ever its numbers, so any of them can be made into
 * something nobody thought of (Loren, 2026-12-31). Distances are in the map's unit, angles in degrees and times in seconds.
 */
export const LAYER_SHAPES = ["dot", "soft dot", "streak", "shard", "ring", "zigzag"] as const;
export type LayerShape = (typeof LAYER_SHAPES)[number];
export type EffectLayer = {
  shape: LayerShape; colors: string[];
  /** How many appear each second, and how long each lasts. */
  amount: number; life: number;
  sizeAtStart: number; sizeAtEnd: number; opacityAtStart: number; opacityAtEnd: number;
  /** Where they go: how fast, which way, how far to either side of that, and how soon they slow down, 0 to 1. */
  speed: number; direction: number; spread: number; drag: number; spin: number;
  /** How much each differs from the others, 0 to 1. */
  variation: number;
  /** They add light to what's under them. */
  glows: boolean;
  /** They all start in the middle of the area, and not anywhere in it. */
  middle: boolean;
};
export type VisualEffect = { /** How much of it there is, 1 as its layers say. */ intensity: number; /** How much of the way in from the area's edge it fades, 0 to 1. */ fallOff: number; layers: EffectLayer[] };

export const plainLayer = (more: Partial<EffectLayer> = {}): EffectLayer => ({ shape: "soft dot", colors: ["#ffffff"], amount: 30, life: 1, sizeAtStart: 0.5, sizeAtEnd: 1, opacityAtStart: 0.6, opacityAtEnd: 0, speed: 1, direction: 0, spread: 360, drag: 0, spin: 0, variation: 0.4, glows: false, middle: false, ...more });

/** Some to start from: each is only a filled-in effect. */
export const PRESETS: { name: string; layers: EffectLayer[] }[] = [
  { name: "Fire", layers: [plainLayer({ colors: ["#ff7a1f", "#ffb13b", "#e0431a"], amount: 240, life: 0.8, sizeAtStart: 2, sizeAtEnd: 0.3, opacityAtStart: 0.5, speed: 0.8, glows: true }), plainLayer({ shape: "dot", colors: ["#ffc24a"], amount: 14, life: 1.6, sizeAtStart: 0.13, sizeAtEnd: 0.05, opacityAtStart: 1, speed: 5, drag: 0.3, glows: true })] },
  { name: "Electricity", layers: [plainLayer({ shape: "zigzag", colors: ["#d7e4ff", "#96b4ff"], amount: 45, life: 0.3, sizeAtStart: 2.5, sizeAtEnd: 4.5, opacityAtStart: 1, speed: 0, variation: 0.7, glows: true })] },
  { name: "Gas", layers: [plainLayer({ colors: ["#8fbf3a", "#6f9a2e"], amount: 16, life: 4.5, sizeAtStart: 2, sizeAtEnd: 4, opacityAtStart: 0.26, speed: 0.9, direction: 20, spread: 90 })] },
  { name: "Acid", layers: [plainLayer({ shape: "dot", colors: ["#a9d52f", "#c9ec62", "#7ea11c"], amount: 42, life: 1.5, sizeAtStart: 0.05, sizeAtEnd: 0.55, opacityAtStart: 0.75, opacityAtEnd: 0.5, speed: 0, variation: 0.7 }), plainLayer({ shape: "ring", colors: ["#dcfca0"], amount: 20, life: 0.5, sizeAtStart: 0.3, sizeAtEnd: 0.8, opacityAtStart: 0.7, speed: 0 })] },
  { name: "Radiance", layers: [plainLayer({ shape: "ring", colors: ["#f5ebd6"], amount: 0.7, life: 2.2, sizeAtStart: 0.5, sizeAtEnd: 10, speed: 0, variation: 0, glows: true, middle: true }), plainLayer({ shape: "streak", colors: ["#f0dfb4", "#fff6d8"], amount: 34, life: 1.3, sizeAtStart: 0.55, sizeAtEnd: 0.1, opacityAtStart: 0.9, speed: 5, glows: true, middle: true })] },
  { name: "Snow", layers: [plainLayer({ shape: "dot", colors: ["#ffffff"], amount: 45, life: 3.5, sizeAtStart: 0.2, sizeAtEnd: 0.14, opacityAtStart: 0.95, speed: 1.3, direction: 160, spread: 50 })] },
];

type One = { n: number; x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; color: string; turn: number; bend: number[] };
/** The most there are at once, so that one effect never slows a map down. */
const MOST = 1200, TURN = Math.PI * 2, rad = (degrees: number) => (degrees * Math.PI) / 180;
const glowing = new Map<string, HTMLCanvasElement>();
/** A dot that fades to nothing at its edge, made once for each color. */
function softDot(color: string): HTMLCanvasElement {
  const had = glowing.get(color);
  if (had) return had;
  const c = document.createElement("canvas"), g = (c.width = c.height = 64, c.getContext("2d")!), fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, is] of [[0, ""], [0.5, "77"], [1, "00"]] as const) fade.addColorStop(at, color + is);
  g.fillStyle = fade; g.fillRect(0, 0, 64, 64);
  if (glowing.size > 200) glowing.clear();
  glowing.set(color, c);
  return c;
}

/** One effect playing in a circle around (0, 0). What it is can change while it plays. */
export class EffectPlayer {
  private all: One[] = [];
  private due: number[] = [];
  constructor(public effect: VisualEffect, public radius: number, private readonly random: () => number = Math.random) {}
  /** How many there are now. */
  get count() { return this.all.length; }
  clear() { this.all = []; this.due = []; }

  step(seconds: number) {
    const { random } = this, { layers, intensity } = this.effect;
    layers.forEach((l, n) => {
      const vary = () => 1 + (random() * 2 - 1) * l.variation;
      let due = (this.due[n] ?? 0) + l.amount * intensity * seconds;
      for (; due >= 1; due--) {
        if (this.all.length >= MOST || !l.colors.length) continue;
        const around = random() * TURN, out = l.middle ? 0 : Math.sqrt(random()) * this.radius, way = rad(l.direction + (random() - 0.5) * l.spread), speed = l.speed * vary();
        this.all.push({ n, x: Math.cos(around) * out, y: Math.sin(around) * out, vx: Math.cos(way) * speed, vy: Math.sin(way) * speed, age: 0, life: Math.max(0.05, l.life * vary()), size: vary(),
          color: l.colors[Math.floor(random() * l.colors.length)]!, turn: l.spin || l.shape === "zigzag" ? random() * TURN : way, bend: Array.from({ length: 7 }, () => random() - 0.5) });
      }
      this.due[n] = due;
    });
    this.all = this.all.filter((p) => (p.age += seconds) < p.life && p.n < layers.length);
    for (const p of this.all) {
      const l = layers[p.n]!, slower = Math.pow(1 - l.drag, seconds * 3);
      p.vx *= slower; p.vy *= slower; p.x += p.vx * seconds; p.y += p.vy * seconds; p.turn += rad(l.spin) * seconds;
      if (l.shape === "zigzag" && random() < 0.3) p.bend = p.bend.map(() => random() - 0.5);
    }
  }

  /** Draws it around (x, y), at so many pixels to one of the map's unit. */
  draw(g: CanvasRenderingContext2D, x: number, y: number, scale: number) {
    const { layers, intensity, fallOff } = this.effect;
    for (const p of this.all) {
      const l = layers[p.n];
      if (!l) continue;
      const t = p.age / p.life, size = (l.sizeAtStart + (l.sizeAtEnd - l.sizeAtStart) * t) * p.size * scale;
      // A ring around the middle is as far out everywhere, so it's its own edge.
      const far = l.shape === "ring" && l.middle ? 0 : Math.hypot(p.x, p.y) / this.radius, edge = fallOff ? Math.min(1, Math.max(0, (1 - far) / fallOff)) : far <= 1 ? 1 : 0;
      const seen = Math.min(1, (l.opacityAtStart + (l.opacityAtEnd - l.opacityAtStart) * t) * Math.min(1, t * 8) * edge * Math.min(1, 0.4 + 0.6 * intensity));
      if (seen <= 0.01 || size <= 0.1 || !intensity) continue;
      g.save();
      g.globalAlpha = seen; g.globalCompositeOperation = l.glows ? "lighter" : "source-over";
      g.translate(x + p.x * scale, y + p.y * scale); g.rotate(p.turn);
      g.fillStyle = g.strokeStyle = p.color; g.lineCap = g.lineJoin = "round";
      g.beginPath();
      if (l.shape === "soft dot") g.drawImage(softDot(p.color), -size, -size, 2 * size, 2 * size);
      else if (l.shape === "streak") { g.lineWidth = Math.max(1, size * 0.25); g.moveTo(-size * 2.4, 0); g.lineTo(0, 0); g.stroke(); }
      else if (l.shape === "shard") { g.moveTo(size, 0); g.lineTo(-size * 0.6, size * 0.55); g.lineTo(-size * 0.3, -size * 0.65); g.fill(); }
      else if (l.shape === "zigzag") {
        g.moveTo(-size, 0); p.bend.forEach((b, i) => g.lineTo(-size + ((i + 1) * size) / 4, b * size * 0.5));
        g.lineWidth = scale * 0.3; g.globalAlpha = seen * 0.3; g.stroke(); g.lineWidth = Math.max(1, scale * 0.07); g.globalAlpha = seen; g.stroke();
      } else { g.arc(0, 0, size, 0, TURN); if (l.shape === "ring") { g.lineWidth = Math.max(1.2, scale * 0.12); g.stroke(); } else g.fill(); }
      g.restore();
    }
  }
}
