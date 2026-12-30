"use client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { brightnessOf } from "@wanderlust/engine/structureLines";
import { baseAt, lightNow, litFrom } from "@wanderlust/engine/system/light";
import type { Drawn } from "../lib/level-areas";
import type { Light, Spot } from "../lib/level-board";

/** How many spots across it's worked out for, or down when it's taller. What's between them is smoothed. */
const FINE = 192;
/** And how many more past each edge, so that what's smoothed there isn't lighter. */
const PAST = 3;
/** How many times a second it's drawn while an effect moves a light. */
const A_SECOND = 30;
type Lamp = Light & { id: string; area: Drawn; cut: Spot[] | null };

/** The dark on a level and the light in it: darker the less light there is with no lights on, and each light's own color where it shines, as its effects have it now. Someone who has asked for less motion sees the lights without them. */
export const LevelLight = memo(function LevelLight({ lights, without, width, height }: { lights: Lamp[]; without: number; width: number; height: number }) {
  const dark = useRef<SVGImageElement>(null), glow = useRef<SVGImageElement>(null), [still, setStill] = useState(false), shown = without < 1 || lights.length > 0;
  const most = Math.max(width, height), cell = most / FINE, across = Math.ceil(width / cell) + PAST * 2, down = Math.ceil(height / cell) + PAST * 2;
  useEffect(() => { const less = window.matchMedia("(prefers-reduced-motion: reduce)"), see = () => setStill(less.matches); see(); less.addEventListener("change", see); return () => less.removeEventListener("change", see); }, []);
  // What doesn't change as a light does: which of them reach each spot, and how.
  const spots = useMemo(() => Array.from({ length: across * down }, (_, k) => { const p = { x: ((k % across) + 0.5 - PAST) * cell, y: (Math.floor(k / across) + 0.5 - PAST) * cell }; return lights.flatMap((l, i) => { const base = baseAt(l.area, p, l.cut, cell * 1.5); return base ? [{ i, base }] : []; }); }), [lights, across, down, cell]);
  useEffect(() => {
    const layer = (image: SVGImageElement | null) => { const c = document.createElement("canvas"); c.width = across; c.height = down; const on = c.getContext("2d"); return image && on ? { image, c, on } : null; }, d = layer(dark.current), g = layer(glow.current);
    if (!d || !g) return;
    const darkness = d.on.createImageData(across, down), light = g.on.createImageData(across, down);
    const draw = (ms: number) => {
      const now = lights.map((l) => { const n = lightNow(still ? { ...l, effects: [] } : l, ms); return { ...n, tint: [1, 3, 5].map((i) => parseInt(n.color.slice(i, i + 2), 16)) }; }), first = now[0]?.tint ?? [255, 255, 255];
      spots.forEach((on, c) => {
        const k = c * 4, lit = on.map(({ i, base }) => litFrom(base, now[i]!.fades, now[i]!.strength, now[i]!.reach)), all = lit.reduce((n, v) => n + v, 0);
        darkness.data[k + 3] = Math.round(0.75 * (1 - brightnessOf(without, lit)) * 255);
        // Its color stays whole and only how much of it shows fades, so a dim edge isn't a ring of another color.
        for (const p of [0, 1, 2]) light.data[k + p] = all > 0 ? on.reduce((n, { i }, j) => n + now[i]!.tint[p]! * lit[j]!, 0) / all : now[on[0]?.i ?? 0]?.tint[p] ?? first[p]!;
        light.data[k + 3] = Math.round(Math.min(1, all) * 0.4 * 255);
      });
      for (const [to, from] of [[d, darkness], [g, light]] as const) { to.on.putImageData(from, 0, 0); to.image.setAttribute("href", to.c.toDataURL()); }
    };
    draw(Date.now());
    if (still || !lights.some((l) => l.effects?.length)) return;
    let frame = 0, last = 0;
    const go = (t: number) => { if (t - last >= 1000 / A_SECOND - 2) { last = t; draw(Date.now()); } frame = requestAnimationFrame(go); };
    frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [spots, lights, without, still, across, down, shown]);
  if (!shown) return null;
  return (
    <g className="pointer-events-none" aria-hidden="true">
      <defs><filter id="level-light" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={cell * 0.8} /></filter><clipPath id="level-light-edge"><rect width={width} height={height} /></clipPath></defs>
      <g clipPath="url(#level-light-edge)">
        {[dark, glow].map((ref, i) => <image key={i} ref={ref} x={-PAST * cell} y={-PAST * cell} width={across * cell} height={down * cell} preserveAspectRatio="none" filter="url(#level-light)" />)}
      </g>
    </g>
  );
});
