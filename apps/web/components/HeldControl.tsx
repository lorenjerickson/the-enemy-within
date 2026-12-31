"use client";
import type { HeldBlank, MediaAsset } from "@wanderlust/contracts";
import { Input, Select } from "@wanderlust/ui";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import type { Choice } from "../lib/held";
import { MediaField } from "./MediaField";

/** The world's media, and how something new joins it. */
export type Media = { worldId: string; assets: MediaAsset[]; added: (a: MediaAsset) => void };
export const shown = (v: string) => nice(asWords(v));

/** One value of a field, by its type; the empty one is nothing. */
export function Control({ b, picks, media, value, set, ...rest }: { b: HeldBlank; picks: Choice[]; media: Media; value: string; set: (v: string) => void; id?: string; "aria-label"?: string }) {
  if (b.type === "media") return <MediaField {...media} label={rest["aria-label"] ?? b.label} value={value} set={set} />;
  if (b.type === "yes-no" || b.type === "choice" || b.type === "pick") return (
    <Select {...rest} value={value} onChange={(e) => set(e.target.value)}>
      <option value="">—</option>
      {b.type === "yes-no" ? <><option value="yes">Yes</option><option value="no">No</option></> : b.type === "pick" ? picks.map((p) => <option key={p.id} value={p.id}>{p.name}</option>) : b.choices.map((c) => <option key={c} value={c}>{shown(c)}</option>)}
    </Select>
  );
  if (b.type === "color") return (
    <span className="flex items-center gap-2">
      <input type="color" aria-label={`Pick ${rest["aria-label"] ?? b.label}`} className="h-9 w-12 shrink-0 cursor-pointer rounded-[6px] border border-line bg-surface-1 p-1" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff"} onChange={(e) => set(e.target.value)} />
      <Input {...rest} type="text" placeholder="Nothing yet, or like #ffd27f" value={value} onChange={(e) => set(e.target.value)} />
    </span>
  );
  return <Input {...rest} type={b.type === "number" ? "number" : "text"} step={b.type === "number" ? "any" : undefined} placeholder={b.type === "dice" ? "Like 2d6 + 1" : undefined} value={value} onChange={(e) => set(e.target.value)} />;
}
