"use client";
import { memo, useEffect, useState } from "react";
import { brightnessOf } from "@wanderlust/engine/structureLines";
import { isColor, litAt } from "@wanderlust/engine/system/light";
import type { Drawn } from "../lib/level-areas";
import type { Light, Spot } from "../lib/level-board";

/** How many spots across it's worked out for, or down when it's taller. What's between them is smoothed. */
const FINE = 192;
/** And how many more past each edge, so that what's smoothed there isn't lighter. */
const PAST = 3;
const tint = (c?: string) => (isColor(c) ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : [255, 255, 255]);

/** The dark on a level and the light in it: darker the less light there is with no lights on, and each light's own color where it shines. */
export const LevelLight = memo(function LevelLight({ lights, without, width, height }: { lights: (Light & { area: Drawn; cut: Spot[] | null })[]; without: number; width: number; height: number }) {
  const [drawn, setDrawn] = useState<{ dark: string; glow: string | null } | null>(null);
  const most = Math.max(width, height), cell = most / FINE, across = Math.ceil(width / cell) + PAST * 2, down = Math.ceil(height / cell) + PAST * 2;
  useEffect(() => {
    if (without >= 1 && !lights.length) return setDrawn(null);
    const make = () => { const c = document.createElement("canvas"); c.width = across; c.height = down; const g = c.getContext("2d")!; return { c, g, img: g.createImageData(across, down) }; };
    const dark = make(), glow = lights.length ? make() : null, tints = lights.map((l) => tint(l.color));
    for (let y = 0; y < down; y++) for (let x = 0; x < across; x++) {
      const k = (y * across + x) * 4, p = { x: (x + 0.5 - PAST) * cell, y: (y + 0.5 - PAST) * cell }, lit = lights.map((l) => litAt(l.area, p, l.fades, l.cut, cell * 1.5)), all = lit.reduce((n, v) => n + v, 0);
      dark.img.data[k + 3] = Math.round(0.75 * (1 - brightnessOf(without, lit)) * 255);
      if (!glow) continue;
      // Its color stays whole and only how much of it shows fades, so a dim edge isn't a ring of another color.
      for (const i of [0, 1, 2]) glow.img.data[k + i] = all > 0 ? tints.reduce((n, t, j) => n + t[i]! * lit[j]!, 0) / all : tints[0]![i]!;
      glow.img.data[k + 3] = Math.round(Math.min(1, all) * 0.4 * 255);
    }
    for (const d of [dark, glow]) d?.g.putImageData(d.img, 0, 0);
    setDrawn({ dark: dark.c.toDataURL(), glow: glow?.c.toDataURL() ?? null });
  }, [lights, without, across, down, cell]);
  if (!drawn) return null;
  return (
    <g className="pointer-events-none" aria-hidden="true">
      <defs><filter id="level-light" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={cell * 0.8} /></filter><clipPath id="level-light-edge"><rect width={width} height={height} /></clipPath></defs>
      <g clipPath="url(#level-light-edge)">
      {[drawn.dark, drawn.glow].map((href, i) => href && <image key={i} href={href} x={-PAST * cell} y={-PAST * cell} width={across * cell} height={down * cell} preserveAspectRatio="none" filter="url(#level-light)" />)}</g>
    </g>
  );
});
