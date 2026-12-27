"use client";
import { useState } from "react";
import { hasDice } from "@wanderlust/engine/dice";
import type { Lit } from "../lib/condition-graph";

/** What a Use a default gives when nothing is connected to it: typed, or picked when the value can only be a few things. Its type is the value's. */
export function DefaultValue({ type, choices, value, change }: { type: string; choices?: string[]; value: Lit | undefined; change: (v: Lit | undefined) => void }) {
  const [typing, setTyping] = useState<string | null>(null);
  const picks: [string, Lit][] | undefined = choices?.map((c) => [c, c]) ?? (type === "bool" ? [["Yes", true], ["No", false]] : type.endsWith("[]") ? [["Empty list", []]] : undefined);
  const same = (a: Lit | undefined, b: Lit) => JSON.stringify(a) === JSON.stringify(b), number = ["int", "amount", "diceFormula"].includes(type);
  const read = (s: string): Lit | undefined => (type !== "text" && /^\s*-?\d{1,9}(\.\d{1,4})?\s*$/.test(s) ? Number(s) : type !== "text" && hasDice(s) ? s.trim() : number || !s ? undefined : s);
  if (!picks && !number && type !== "text" && type !== "any" && type !== "other") return null; // an entity or a map: only ever connected
  const shown = typing ?? (value === undefined || value === null || typeof value === "object" ? "" : String(value));
  return <section className="sg-pick nodrag nopan nowheel">
    {picks ? <select aria-label="Default" value={picks.findIndex(([, v]) => same(value, v))} onChange={(e) => change(picks[Number(e.target.value)]?.[1])}><option value={-1}>Default…</option>{picks.map(([words], i) => <option key={words} value={i}>{words}</option>)}</select>
      : <input aria-label="Default" placeholder="Default…" maxLength={100} value={shown} onKeyDown={(e) => e.stopPropagation()} onChange={(e) => { setTyping(e.target.value); const v = read(e.target.value); if (v !== undefined || !e.target.value) change(v); }} onBlur={() => setTyping(null)} />}
  </section>;
}
