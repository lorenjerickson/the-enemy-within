"use client";
import { useState, useTransition } from "react";
import type { ChangeMyCharacter, EquipSlot, Gear, MakeOptions, MyCharacter } from "@wanderlust/contracts";
import { changeMyCharacter } from "../app/players-actions";
import { GearPanel } from "./GearPanel";
import { useConfirm } from "./Confirm";

/** How many of each item a gear holds, inside containers too. */
const counts = (g: Gear | undefined, into = new Map<string, number>()) => {
  const add = (st: { item: string; count: number; contents: { item: string; count: number; contents: never[] }[] }): void => {
    into.set(st.item, (into.get(st.item) ?? 0) + st.count);
    st.contents.forEach(add as never);
  };
  for (const st of Object.values(g ?? {})) if (st) add(st as never);
  return into;
};

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });

/**
 * F3c2b: a player's own character in the Tavern: its sheet and what it can do, the Gear panel (moving and taking out
 * what it has; the GM adds anything new), what's theirs to change (name, description, background, artwork), and its
 * short history. Its creature, profession, rank and health stay as made: the GM changes those.
 */
export function PlayerCharacter({ w, c, initial, images }: { w: string; c: string; initial: MyCharacter; images: MakeOptions["images"] }) {
  const [mine, setMine] = useState(initial);
  const ch = mine.character!;
  const own = ch.fields.own;
  const start = () => ({
    name: ch.fields.name, description: own.description ?? "", background: own.background ?? "",
    image: own.image ?? "", tokenOverhead: own.tokenOverhead ?? "", tokenSide: own.tokenSide ?? "",
  });
  const [form, setForm] = useState(start);
  const [gear, setGear] = useState<Gear | undefined>(undefined);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, go] = useTransition();
  const was = start();
  const dirty = gear !== undefined || (Object.keys(form) as (keyof typeof form)[]).some((k) => form[k] !== was[k]);
  const url = (id: string) => images.find((m) => m.id === id)?.url ?? null;
  const confirm = useConfirm();
  // The Tavern stash, less what's been put back (or plus what's been taken out) since the last save.
  const saved = counts(ch.gear), now = counts(gear ?? ch.gear);
  const stash = [...new Set([...mine.stash.map((x) => x.item), ...saved.keys(), ...now.keys()])].map((item) => ({
    item, name: mine.stash.find((x) => x.item === item)?.name ?? mine.items.find((i) => i.id === item)?.fields.name ?? "An item no longer here",
    count: (mine.stash.find((x) => x.item === item)?.count ?? 0) + (saved.get(item) ?? 0) - (now.get(item) ?? 0),
  })).filter((x) => x.count > 0).sort((a, b) => a.name.localeCompare(b.name));
  const throwAway = async (x: { item: string; name: string; count: number }) => {
    if (!(await confirm({ title: `Throw away ${x.count > 1 ? `${x.count} ${x.name}` : `the ${x.name}`}?`, message: "It's gone from your stash; only your GM can give it back.", confirm: "Throw away", danger: true }))) return;
    go(async () => {
      const r = await changeMyCharacter(w, c, ch.revision, { drop: { [x.item]: x.count } });
      if (!r.ok) { setNote({ text: r.message, error: true }); return; }
      setMine(r.value);
      setNote({ text: `Threw away the ${x.name}.` });
    });
  };

  const save = () => go(async () => {
    setNote(null);
    const change: ChangeMyCharacter = {};
    if (form.name.trim() !== was.name) change.name = form.name.trim();
    for (const k of ["description", "background", "image", "tokenOverhead", "tokenSide"] as const) {
      if (form[k] !== was[k]) change[k] = form[k].trim() ? form[k].trim() : null;
    }
    if (gear !== undefined) change.gear = gear;
    const r = await changeMyCharacter(w, c, ch.revision, change);
    if (!r.ok) { setNote({ text: r.message, error: true }); return; }
    setMine(r.value);
    setGear(undefined);
    const o = r.value.character!.fields.own;
    setForm({ name: r.value.character!.fields.name, description: o.description ?? "", background: o.background ?? "", image: o.image ?? "", tokenOverhead: o.tokenOverhead ?? "", tokenSide: o.tokenSide ?? "" });
    setNote({ text: "Saved." });
  });

  return (
    <form className="player-character" onSubmit={(e) => { e.preventDefault(); save(); }} aria-busy={busy}>
      <header className="sheet-head">
        {url(ch.sheet.image ?? "") ? <img src={url(ch.sheet.image!)!} alt="" className="portrait" /> : null}
        <div>
          <h1>{ch.fields.name}</h1>
          <p>{ch.card}</p>
          {mine.health && <p>Health <strong>{mine.health.total}</strong> <span className="muted">(you rolled {mine.health.rolls.join(" + ")} on {mine.health.dice})</span></p>}
        </div>
      </header>

      <fieldset>
        <legend>Yours to change</legend>
        <label>Name <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} /></label>
        <label>Description <textarea rows={3} value={form.description} maxLength={4000} placeholder={ch.sheet.description || "What they look like"} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        <label>Background <textarea rows={3} value={form.background} maxLength={4000} placeholder="Where they come from" onChange={(e) => setForm({ ...form, background: e.target.value })} /></label>
        {images.length > 0 && (["image", "tokenOverhead", "tokenSide"] as const).map((k) => (
          <label key={k}>{k === "image" ? "Portrait" : k === "tokenOverhead" ? "Overhead token" : "Side-on token"}
            <select value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })}>
              <option value="">{ch.creatureName}&apos;s</option>
              {images.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            {form[k] && url(form[k]) && <img className="thumb" src={url(form[k])!} alt="" />}
          </label>
        ))}
        <p className="muted small">What it is ({ch.creatureName}){ch.rank ? `, its rank (${ch.rank.name})` : ""} and its health are your GM&apos;s to change.</p>
      </fieldset>

      <GearPanel gear={gear ?? ch.gear} own={gear !== undefined || !!own.gear} creatureName={ch.creatureName}
        slots={Object.keys(ch.sheet.equipment ?? {}) as EquipSlot[]} items={mine.items} onChange={(g) => g && setGear(g)} catalogue={false} stash={stash} />
      <section className="stash">
        <h2>Your Tavern stash</h2>
        {stash.length ? (
          <ul>
            {stash.map((x) => (
              <li key={x.item}>{x.name}{x.count > 1 ? ` ×${x.count}` : ""}{" "}
                <button type="button" className="secondary" disabled={busy || dirty} title={dirty ? "Save your changes first" : undefined} onClick={() => throwAway(x)}>Throw away</button>
              </li>
            ))}
          </ul>
        ) : <p className="muted">Empty. What you take out of your gear waits here, to put back from the Gear panel.</p>}
        {stash.length > 0 && <p className="muted small">Put things back from the Gear panel. Changes to your stash are kept when you save.</p>}
      </section>

      <p className="actions"><button type="submit" disabled={!dirty || busy || !form.name.trim()}>Save</button></p>
      {note && <p className={note.error ? "error" : "done"} role="status">{note.text}</p>}

      <section className="abilities">
        <h2>What it can do</h2>
        {dirty && <p className="muted small">As last saved. Save to see your changes here.</p>}
        <dl>
          {[...ch.abilities.attributes, ...ch.abilities.speeds].map((a) => (
            <div key={a.name}><dt>{a.name}</dt><dd>{a.value}{a.from.length > 0 && <span className="muted"> ({a.from.join("; ")})</span>}</dd></div>
          ))}
        </dl>
        {ch.abilities.actions.length > 0 && (
          <>
            <h3>Actions</h3>
            <ul>{ch.abilities.actions.map((a, i) => <li key={i}>{a.name} <span className="muted">from {a.from.join(", ")}</span></li>)}</ul>
          </>
        )}
        {ch.abilities.effects.length > 0 && (
          <>
            <h3>Effects it always has</h3>
            <ul>{ch.abilities.effects.map((a, i) => <li key={i}>{a.name} <span className="muted">from {a.from.join(", ")}</span></li>)}</ul>
          </>
        )}
      </section>

      <section className="history">
        <h2>History</h2>
        <ul>{[...mine.history].reverse().map((h, i) => <li key={i}><span className="muted">{day(h.at)}</span> {h.text}</li>)}</ul>
      </section>
    </form>
  );
}
