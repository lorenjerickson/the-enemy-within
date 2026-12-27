"use client";
import { AmountInput } from "./AmountInput";

type Said = number | string | boolean;
/** What a Constant is: a number or dice, words, or a yes or no. Dice are written as words, so which one it is is kept apart. */
export type ConstantOf = "amount" | "text" | "yesno";

/** A Constant's kind and its value, on the block, on every canvas. */
export function ConstantValue({ kind, value, change }: { kind: ConstantOf; value?: Said; change: (kind: ConstantOf, value: Said) => void }) {
  return <>
    <select className="nodrag nopan sg-choose" aria-label="Kind of constant" value={kind} onChange={(e) => { const k = e.target.value as ConstantOf; change(k, k === "amount" ? 0 : k === "text" ? "" : true); }}>
      <option value="amount">Number or dice</option><option value="text">Text</option><option value="yesno">Yes or no</option>
    </select>
    {kind === "amount" ? <AmountInput value={value as number | string} change={(v) => change(kind, v)} />
      : kind === "text" ? <input className="nodrag nopan sg-choose" aria-label="Value" maxLength={100} value={String(value ?? "")} onKeyDown={(e) => e.stopPropagation()} onChange={(e) => change(kind, e.target.value)} />
      : <select className="nodrag nopan sg-choose" aria-label="Value" value={value === false ? "no" : "yes"} onChange={(e) => change(kind, e.target.value === "yes")}><option value="yes">Yes</option><option value="no">No</option></select>}
  </>;
}
