"use client";
import type { Part } from "../lib/level-finds";
import { SavedArea } from "./SavedText";

/** Who each of what's said about something is for (Loren, 2026-12-31). */
const FOR: Partial<Record<NonNullable<Part["find"]>, string>> = { public: "Learned through casual observation", private: "Known only by the GM", revealed: "Learned through closer examination" };

/** What's said about something, the same wherever it's filled in: side by side where there's room for that. Each is saved as it's typed. */
export function Described({ id, parts, values, save, disabled }: { id: string; parts: Part[]; values: Record<string, unknown>; save: (key: string, s: string) => void; disabled?: boolean }) {
  return <div className="grid gap-3.5 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">{parts.map((p) => <SavedArea key={p.key} id={`${id}-${p.key}`} label={p.label} hint={p.find && FOR[p.find]} disabled={disabled} value={String(values[p.key] ?? "")} save={(s) => save(p.key, s)} />)}</div>;
}
