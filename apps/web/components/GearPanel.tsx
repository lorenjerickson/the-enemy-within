"use client";
import { useRef, useState } from "react";
import type { EquipSlot, Gear, Item } from "@wanderlust/contracts";
import { gearProblems, move, put, stackAt, stacks, take, targets, type At, type GearItem, type Target } from "@wanderlust/engine/gear";
import { useGearRules } from "./System";

/**
 * A character's gear (F3b; BACKLOG 44): each slot its creature has and what's in it, every container with its
 * contents. Two ways to move anything: pick an item (on the character, or from the catalogue), then where it goes,
 * places it can't go greyed out saying why; or pick a slot or container, then one of the things that fit it. The
 * same panel will serve the Tavern and play.
 */

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
export function gearItemOf(i: Item): GearItem {
  const f = i.fields as Record<string, unknown>;
  return {
    id: i.id, name: i.fields.name, slots: (f.slots as EquipSlot[] | undefined) ?? [], hands: (f.hands as number | undefined) ?? 0,
    maxStack: f.stackable ? ((f.maxStack as number | null | undefined) ?? null) : null,
    capacity: f.type === "container" ? ((f.capacity as number | null | undefined) ?? null) : null,
    size: (f.size as GearItem["size"] | undefined) ?? null,
  };
}
const same = (a: Target, b: Target) => a.slot === b.slot && JSON.stringify(a.into ?? null) === JSON.stringify(b.into ?? null);
/** What's picked: an item from the catalogue (no `from`), or a stack on the character. */
type Picked = { item: string; count: number; from?: At };

export function GearPanel({ gear, own, creatureName, slots, items, onChange, catalogue = true, stash = [], bare = false }: {
  gear: Gear; own: boolean; creatureName: string;
  /** C1a rework: a GM's character, whose gear is simply its own (no "from" mark, no giving back). */
  bare?: boolean;
  /** The player's Tavern stash, as much as is left to put back: picking from it adds that much. */
  stash?: { item: string; name: string; count: number }[];
  /** F3c2b: false for a player, who moves and takes out what their character has, but adds nothing from the catalogue. */
  catalogue?: boolean;
  /** The slots its creature has. */
  slots: EquipSlot[];
  /** The campaign's items: the catalogue, and the names of what's in the gear. */
  items: Item[];
  /** A new gear (it becomes its own), or undefined to use the creature's again. */
  onChange: (g: Gear | undefined) => void;
}) {
  const rules = useGearRules();
  const whyNot = rules.whyNot;
  const list = items.map(gearItemOf);
  const name = (id: string) => list.find((i) => i.id === id)?.name ?? "An item no longer here";
  const [picked, setPicked] = useState<Picked | null>(null);
  const [choosing, setChoosing] = useState<{ target: Target; name: string } | null>(null);
  const chooser = useRef<HTMLDialogElement>(null);
  const places = targets(gear, slots, list);
  const problems = gearProblems(gear, slots, list, rules);

  const go = (p: Picked, t: Target) => {
    onChange(p.from ? move(gear, list, p.from, t) : put(gear, list, { item: p.item, count: p.count, contents: [] }, t));
    setPicked(null);
    setChoosing(null);
    chooser.current?.close();
  };
  const placeHere = (t: Target) => {
    const why = picked ? whyNot(gear, slots, list, picked.item, picked.count, t, picked.from) : null;
    return (
      <span className="place">
        <button type="button" className="secondary" disabled={!!why} onClick={() => picked && go(picked, t)}>Put it here</button>
        {why && <span className="muted small">{why}</span>}
      </span>
    );
  };
  const open = (t: Target, label: string) => { setPicked(null); setChoosing({ target: t, name: label }); chooser.current?.showModal(); };
  const setCount = (at: At, count: number) => {
    const g = structuredClone(gear);
    const s = stackAt(g, at);
    if (s) s.count = Math.max(1, Math.round(count));
    onChange(g);
  };

  const all = stacks(gear);
  const row = (slot: EquipSlot) => {
    const here = all.filter((s) => s.at.slot === slot);
    return (
      <li key={slot}>
        <span className="speed-name">{cap(slot)}</span>
        {!here.length && (
          <>
            <span className="muted">Empty</span>
            {picked ? placeHere({ slot }) : <button type="button" className="secondary" onClick={() => open({ slot }, `the ${slot}`)}>Put something here</button>}
          </>
        )}
        {here.length > 0 && (
          <ul className="stacks">
            {here.map(({ at, stack, depth }) => {
              const box = places.find((p) => p.target.into && same(p.target, { slot, into: at.path }));
              const stackable = (list.find((i) => i.id === stack.item)?.maxStack ?? 1) > 1;
              const isPicked = picked?.from && picked.from.slot === at.slot && JSON.stringify(picked.from.path) === JSON.stringify(at.path);
              return (
                <li key={at.path.join(".")} style={{ marginLeft: `${depth * 1.5}rem` }} className={isPicked ? "picked" : undefined}>
                  <strong>{name(stack.item)}</strong>
                  {stackable
                    ? <input type="number" min={1} max={catalogue ? undefined : stack.count} aria-label={`How many ${name(stack.item)}`} value={stack.count} onChange={(e) => setCount(at, Number(e.target.value || 1))} />
                    : stack.count > 1 && <span> ×{stack.count}</span>}
                  {!picked && <button type="button" className="secondary" onClick={() => setPicked({ item: stack.item, count: stack.count, from: at })}>Move</button>}
                  {!picked && <button type="button" className="secondary" onClick={() => onChange(take(gear, at).gear)}>Take out</button>}
                  {box && (picked ? placeHere(box.target) : <button type="button" className="secondary" onClick={() => open(box.target, box.name)}>Put something in</button>)}
                </li>
              );
            })}
          </ul>
        )}
      </li>
    );
  };

  /** For "place, then pick": the character's other stacks and the catalogue, each with why it can't go, if it can't. */
  const candidates = choosing ? [
    ...all.filter((s) => !(choosing.target.into && s.at.slot === choosing.target.slot && JSON.stringify(s.at.path) === JSON.stringify(choosing.target.into)))
      .map((s) => ({ key: `on-${s.at.slot}-${s.at.path.join(".")}`, label: `${name(s.stack.item)}${s.stack.count > 1 ? ` ×${s.stack.count}` : ""}`, where: `now in the ${s.at.slot}`, p: { item: s.stack.item, count: s.stack.count, from: s.at } as Picked })),
    ...(catalogue ? list : []).map((i) => ({ key: `new-${i.id}`, label: i.name, where: "from the catalogue", p: { item: i.id, count: 1 } as Picked })),
    ...stash.map((x) => ({ key: `stash-${x.item}`, label: `${x.name}${x.count > 1 ? ` ×${x.count}` : ""}`, where: "from your Tavern stash", p: { item: x.item, count: x.count } as Picked })),
  ].map((c) => ({ ...c, why: whyNot(gear, slots, list, c.p.item, c.p.count, choosing.target, c.p.from) })) : [];

  return (
    <fieldset className="gear">
      <legend>{bare ? "What it carries" : "Equipment"}</legend>
      <p>
        {bare ? null : own ? <span className="mark">Its own</span> : <span className="muted">From {creatureName}</span>}
        {!bare && own && catalogue && <button type="button" className="secondary" onClick={() => { setPicked(null); onChange(undefined); }}>Use {creatureName}&apos;s</button>}
      </p>
      {picked && (
        <p className="picking" role="status">
          {picked.from ? "Moving" : "Adding"} the {name(picked.item)}: choose where it goes.{" "}
          <button type="button" className="secondary" onClick={() => setPicked(null)}>Cancel</button>
        </p>
      )}
      {slots.length ? <ul className="slots-list">{slots.map(row)}</ul> : <p className="muted">{bare ? "It has" : `${creatureName} has`} no slots, so it carries nothing.</p>}
      {problems.length > 0 && <p className="error" role="alert">{problems.join(" ")}</p>}
      {catalogue && <details className="catalogue">
        <summary>Add from the catalogue</summary>
        <ul className="picker-list">
          {list.map((i) => (
            <li key={i.id}><button type="button" className="secondary" aria-pressed={picked?.item === i.id && !picked.from} onClick={() => setPicked({ item: i.id, count: 1 })}>{i.name}</button></li>
          ))}
        </ul>
      </details>}
      {stash.length > 0 && <details className="catalogue">
        <summary>Put back from your Tavern stash</summary>
        <ul className="picker-list">
          {stash.map((x) => (
            <li key={x.item}><button type="button" className="secondary" aria-pressed={picked?.item === x.item && !picked.from} onClick={() => setPicked({ item: x.item, count: x.count })}>{x.name}{x.count > 1 ? ` ×${x.count}` : ""}</button></li>
          ))}
        </ul>
      </details>}
      <dialog ref={chooser} className="confirm" aria-labelledby="gear-choose-title" onClose={() => setChoosing(null)}>
        <h2 id="gear-choose-title">What goes in {choosing?.name}?</h2>
        <ul className="picker-list">
          {candidates.map((c) => (
            <li key={c.key}>
              <button type="button" className="secondary" disabled={!!c.why} onClick={() => choosing && go(c.p, choosing.target)}>{c.label}</button>
              <span className="muted small"> {c.why ?? c.where}</span>
            </li>
          ))}
        </ul>
        <p className="actions end"><button type="button" className="secondary" onClick={() => chooser.current?.close()}>Cancel</button></p>
      </dialog>
    </fieldset>
  );
}
