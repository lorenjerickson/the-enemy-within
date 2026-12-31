"use client";
import { useState } from "react";
import { Button, Input } from "@wanderlust/ui";
import { colorOfPixels, colorTyped } from "../lib/level-background";

/** The color of the picture at a spot, given as how far across and down it is, 0 to 1; nothing where it's see-through. */
export async function colorAt(url: string, x: number, y: number): Promise<string | null> {
  // Asked for again, because what's shown can't be read.
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(String(r.status));
  const image = await createImageBitmap(await r.blob()), canvas = document.createElement("canvas"), size = 5, half = 2;
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!, at = (n: number, all: number) => Math.min(Math.max(Math.floor(n * all) - half, 0), Math.max(all - size, 0));
  c.drawImage(image, -at(x, image.width), -at(y, image.height));
  image.close();
  return colorOfPixels(c.getImageData(0, 0, size, size).data);
}

/** The Background layer: the color around the level's picture. `pick`: whether the next click on the picture says it. */
export function BackgroundSettings({ color, set, picking, pick, note }: { color: string | null; set: (color: string | null, soon: boolean) => void; picking: boolean; /** Not there while there's no picture. */ pick?: (on: boolean) => void; note: string | null }) {
  const [typed, setTyped] = useState<string | null>(null), wrong = typed !== null && !!typed.trim() && !colorTyped(typed);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-auto">
      <section className="flex flex-col gap-3.5 px-4 pb-4">
        <h3 className="m-0 text-small font-semibold text-fg-secondary">Color</h3>
        <div className="flex items-center gap-2.5">
          <input type="color" aria-label="Background color" value={color ?? "#1b2129"} onChange={(e) => { setTyped(null); set(e.target.value, true); }} className="h-10 w-14 shrink-0 cursor-pointer rounded-[6px] border border-line bg-surface-2 p-1" />
          <span className="w-[120px]"><Input aria-label="Background color, as text" placeholder="No color" aria-invalid={wrong || undefined} value={typed ?? color ?? ""} onChange={(e) => { setTyped(e.target.value); const c = colorTyped(e.target.value); if (c) set(c, true); }} onBlur={() => { if (typed !== null && !typed.trim() && color) set(null, false); setTyped(null); }} /></span>
        </div>
        {pick && <button type="button" aria-pressed={picking} onClick={() => pick(!picking)} className={`flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[6px] border text-small font-semibold text-fg ${picking ? "border-amber bg-amber-tint" : "border-line bg-surface-2"}`}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-amber"><path d="M14 6l4 4M4 20l1-4L15 6a2.8 2.8 0 0 1 4 0 2.8 2.8 0 0 1 0 4L9 19z" /></svg>Pick it from the picture</button>}
        <p className="m-0 text-small text-fg-secondary">{picking ? "Click the picture where it’s the color you want." : "What shows around the picture, and through any of it that’s see-through."}</p>
        {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
      </section>
      {color && <div className="mt-auto border-t border-line-subtle px-4 py-3.5"><Button kind="danger" className="w-full" onClick={() => { setTyped(null); set(null, false); }}>Clear background</Button></div>}
    </div>
  );
}
