"use client";
import { useEffect, useState } from "react";
import type { HeldBlank, HeldThing } from "@wanderlust/contracts";
import { Field } from "@wanderlust/ui";
import { typedFrom } from "../lib/held";
import { Control, type Media } from "./HeldControl";

/** Whether a field is filled in right where it is, in the map editor. */
export const plainly = (b: HeldBlank) => !!b.type && !b.many && !b.keys && !b.leads && ["number", "text", "dice", "choice", "color", "media", "yes-no"].includes(b.type);
/** One of the fields the designer gave it: kept once it's left, or chosen. */
export function HeldSetting({ id, b, library, value, set }: { id: string; b: HeldBlank; library: Media; value: HeldThing["values"]; set: (s: string) => void }) {
  const is = typedFrom([b], value)[b.key] as string, [text, setText] = useState(is), at = b.type === "choice" || b.type === "media";
  useEffect(() => setText(is), [is]);
  const control = <Control b={b} picks={[]} media={library} value={text} set={(s) => { setText(s); if (at) set(s); }} />;
  return <div onBlur={() => { if (!at && text !== is) set(text); }}>{b.type === "media" ? <><span className="mb-1.5 block text-small text-fg-secondary">{b.label}</span>{control}</> : <Field id={id} label={b.label}>{control}</Field>}</div>;
}
