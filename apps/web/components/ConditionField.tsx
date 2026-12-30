"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ConditionDraft, HeldAsks, HeldBlank, SystemView } from "@wanderlust/contracts";
import { nice } from "@wanderlust/engine/system/phrases";
import { Button, Field, Select } from "@wanderlust/ui";
import { inputsOf, type TypedAsk } from "../lib/held";
import { Control, type Media } from "./HeldEditor";

const OwnCondition = dynamic(() => import("./OwnCondition").then((m) => m.OwnCondition), { ssr: false });
type Choice = { id: string; name: string };
/** The system's conditions, what World's lists have for each type, and the system, when a new one can be drawn from it. */
export type Asking = { asks: HeldAsks; gives: Record<string, Choice[]>; system: SystemView | null };
const NEW = "new", DRAWN = "drawn";

/** A field that holds a condition: one of the system's, or one drawn here for this alone, and what each of its inputs is. */
export function ConditionField({ id, b, of, thing, asking, media, value, set }: { id: string; b: HeldBlank; of: Choice; thing: string; asking: Asking; media: Media; value: TypedAsk; set: (v: TypedAsk) => void }) {
  const { asks, gives, system } = asking, drawn = value && "drawn" in value.asks ? value.asks.drawn : undefined, [drawing, draw] = useState(false);
  const inputs = value ? inputsOf(asks, value) : [], picked = drawn ? DRAWN : value ? (value.asks as { condition: string }).condition : "";
  const missing = inputs.some((i) => { const t = asks.types[i.type]; return !t?.app && !(value!.with[i.id] ?? "").trim(); });
  function choose(v: string) {
    if (v === NEW) return draw(true);
    if (v !== picked) set(v ? { asks: { condition: v }, with: {} } : null);
  }
  /** What an input was given stays while it's the same one, of the same type. */
  function keep(next: ConditionDraft) {
    const same = new Set(drawn?.inputs.filter((i) => next.inputs.some((n) => n.id === i.id && n.type === i.type)).map((i) => i.id));
    set({ asks: { drawn: next }, with: Object.fromEntries(Object.entries(value?.with ?? {}).filter(([k]) => same.has(k))) });
    draw(false);
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2">
        <Field id={id} label={b.label} className="grow">
          <Select value={picked} onChange={(e) => choose(e.target.value)}>
            <option value="">—</option>
            {drawn && <option value={DRAWN}>{drawn.name}</option>}
            {asks.conditions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            {picked && !drawn && !asks.conditions.some((c) => c.id === picked) && <option value={picked}>One the system doesn’t have any more</option>}
            {system && <option value={NEW}>Draw a new one…</option>}
          </Select>
        </Field>
        {drawn && system && <Button type="button" aria-label={`Edit the drawing of ${b.label}`} onClick={() => draw(true)}>Edit drawing</Button>}
      </div>
      {inputs.length > 0 && <div className="flex flex-col gap-3 border-0 border-l border-solid border-line pl-4">
        {inputs.map((i) => {
          const t = asks.types[i.type], name = nice(i.name), what = system?.vocabulary.types.find((x) => x.id === i.type)?.label ?? t?.holds;
          if (t?.app) return <p key={i.id} className="m-0 text-small text-fg-muted">{name} is given when it’s asked: it’s the {t.app} being played.</p>;
          if (!t?.type) return <p key={i.id} className="m-0 text-small text-fg-muted">{name} can’t be given here{what ? `: ${t?.noList ? `World has no list of ${what} to pick from` : `it’s ${what}`}` : ""}.</p>;
          const self = t.type === "pick" && t.of.includes(of.id), picks = [...(self ? [{ id: "self", name: `This ${of.name}` }] : []), ...(gives[i.type] ?? [])];
          return <Field key={i.id} id={`${id}-${i.id}`} label={name} hint={t.type === "pick" && !picks.length ? `There’s nothing to pick yet: add it in ${t.from.map((l) => l.label).join(" or ")}.` : undefined}>
            <Control b={{ ...t, label: name }} picks={picks} media={media} value={value!.with[i.id] ?? ""} set={(v) => set({ ...value!, with: { ...value!.with, [i.id]: v } })} />
          </Field>;
        })}
        {missing && <p className="m-0 text-small text-fg-muted">Until it’s given everything, the answer is no.</p>}
      </div>}
      {drawing && system && <Over><OwnCondition system={system} draft={drawn} trail={[thing, b.label]} back={thing} keep={keep} close={() => draw(false)} /></Over>}
    </div>
  );
}

/** Over the whole page, which waits under it. */
function Over({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => box.current?.showModal(), []);
  return createPortal(<dialog ref={box} className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none border-0 p-0" onCancel={(e) => e.preventDefault()}>{children}</dialog>, document.body);
}
