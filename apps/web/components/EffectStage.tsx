"use client";
import { useEffect, useRef, useState } from "react";
import { EffectPlayer } from "@wanderlust/vfx/visual-effect";
import type { Fx } from "../lib/effects";

/** How far out from the middle an effect is shown, and how much of the map there is to see, both in the map's unit. */
const RADIUS = 10, ACROSS = 26;
const FLOORS = { Wood: ["#4a3826", "#3b2b1c"], Stone: ["#4b4945", "#3a3835"], Grass: ["#34422f", "#2c3928"], Dark: ["#14171c", "#1b1f26"] } as const;
type Floor = keyof typeof FLOORS;

/** Ground to see it on: nothing of any map. */
function ground(g: CanvasRenderingContext2D, floor: Floor, w: number, h: number, ft: number) {
  const [fill, line] = FLOORS[floor];
  g.fillStyle = fill; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = line; g.lineWidth = 2;
  if (floor === "Wood") for (let y = 0, n = 0; y < h; y += ft * 1.6, n++) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); for (let x = (n % 2) * ft * 4; x < w; x += ft * 9) { g.moveTo(x, y); g.lineTo(x, y + ft * 1.6); } g.stroke(); }
  if (floor === "Stone") for (let y = 0; y < h; y += ft * 5) for (let x = 0; x < w; x += ft * 5) g.strokeRect(x, y, ft * 5, ft * 5);
  if (floor === "Grass") for (const [x, y, r] of [[0.14, 0.2, 3], [0.86, 0.25, 3.6], [0.2, 0.82, 4], [0.82, 0.8, 2.6]] as const) { g.beginPath(); g.arc(x * w, y * h, r * ft, 0, 7); g.fill(); }
}
/** Where a sound is loudest, and as far as it's heard: louder is stronger. */
function heard(g: CanvasRenderingContext2D, fx: Fx, w: number, h: number, ft: number) {
  const x = w / 2, y = h / 2, r = RADIUS * ft, fade = g.createRadialGradient(x, y, 0, x, y, r), loud = fx.volume * 0.75;
  fade.addColorStop(0, `rgba(106,182,255,${loud})`); fade.addColorStop(1, `rgba(106,182,255,${loud * (1 - fx.fallOff)})`);
  g.fillStyle = fade; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = "#ffc400"; g.lineWidth = 2; g.setLineDash([7, 5]); g.stroke(); g.setLineDash([]);
  g.fillStyle = "#fff"; g.font = "600 13px Montserrat Variable, sans-serif"; g.textAlign = "center";
  g.fillText("Loudest here", x, y); g.fillText("Heard as far as this line", x, y - r + 24);
}

/** One effect, playing on a bit of floor. What's changed shows at once. */
export function EffectStage({ fx }: { fx: Fx }) {
  const canvas = useRef<HTMLCanvasElement>(null), now = useRef(fx), [floor, setFloor] = useState<Floor>("Wood");
  now.current = fx;
  useEffect(() => {
    const el = canvas.current!, g = el.getContext("2d")!, player = new EffectPlayer(now.current, RADIUS), slow = matchMedia("(prefers-reduced-motion: reduce)").matches, back = document.createElement("canvas");
    let w = 0, h = 0, ft = 1, frame = 0, last = performance.now(), before = now.current.id;
    const size = () => {
      const d = Math.min(2, devicePixelRatio || 1);
      w = el.clientWidth; h = el.clientHeight; ft = Math.min(w, h) / ACROSS;
      for (const c of [el, back]) { c.width = w * d; c.height = h * d; c.getContext("2d")!.setTransform(d, 0, 0, d, 0, 0); }
      if (w && h) ground(back.getContext("2d")!, floor, w, h, ft);
    };
    const ahead = () => { player.clear(); player.effect = now.current; for (let i = 0; i < 60; i++) player.step(1 / 30); }; // as if it had been playing
    const tick = (at: number) => {
      const seconds = Math.min(0.05, (at - last) / 1000), is = now.current;
      last = at; frame = requestAnimationFrame(tick);
      if (is.id !== before) { before = is.id; ahead(); }
      player.effect = is;
      if (!w || !h) return;
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.drawImage(back, 0, 0, w, h);
      if (is.kind === "audio") return heard(g, is, w, h, ft);
      player.step(slow ? seconds * 0.15 : seconds);
      player.draw(g, w / 2, h / 2, ft);
    };
    const sized = new ResizeObserver(size);
    sized.observe(el); size(); ahead();
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); sized.disconnect(); };
  }, [floor]);
  return (
    <div className="fx-stage">
      <canvas ref={canvas} role="img" aria-label={`${fx.name}, playing`} />
      <div className="fx-floors" role="group" aria-label="Show it on"><span>Show it on</span>{(Object.keys(FLOORS) as Floor[]).map((f) => <button key={f} type="button" aria-pressed={f === floor} onClick={() => setFloor(f)}>{f}</button>)}</div>
    </div>
  );
}

/** A still of an effect, for a list or to choose one by. */
export function EffectThumb({ layers, intensity = 1, fallOff = 0.4 }: Pick<Fx, "layers"> & Partial<Pick<Fx, "intensity" | "fallOff">>) {
  const canvas = useRef<HTMLCanvasElement>(null), drawn = JSON.stringify([layers, intensity, fallOff]);
  useEffect(() => {
    const g = canvas.current!.getContext("2d")!, player = new EffectPlayer({ layers, intensity, fallOff }, RADIUS);
    for (let i = 0; i < 100; i++) player.step(1 / 30);
    g.clearRect(0, 0, 150, 116);
    player.draw(g, 75, 58, 8);
  }, [drawn]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={canvas} width={150} height={116} aria-hidden="true" />;
}
