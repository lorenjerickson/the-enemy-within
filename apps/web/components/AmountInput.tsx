import { useState } from "react";
import { addDice, isDice } from "@wanderlust/engine/dice";

/** A number, or dice such as 1d6 + 2, typed where it's used. */
export function AmountInput({ label = "Value", value, change }: { label?: string; value?: number | string; change: (v: number | string) => void }) {
  const [typing, setTyping] = useState<string | null>(null);
  const read = (text: string) => (/^\s*-?(\d{1,9}(\.\d{0,6})?|\.\d{1,6})\s*$/.test(text) ? Number(text) : isDice(text) && !/\d{5}d/i.test(text) ? addDice([text]) : undefined);
  const wrong = typing !== null && read(typing) === undefined;
  return <>
    <input className="nodrag nopan sg-choose" aria-label={label} aria-invalid={wrong} maxLength={60} value={typing ?? value ?? ""} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); }}
      onChange={(e) => { setTyping(e.target.value); const v = read(e.target.value); if (v !== undefined) change(v); }} onBlur={() => setTyping(null)} />
    {wrong && <div className="sg-status">Write a number, or dice such as 1d6 + 2.</div>}
  </>;
}
