"use client";
import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import type { StartingPoint, SystemView } from "@wanderlust/contracts";
import { Button, Field, IconButton, Input, buttonClasses, cx } from "@wanderlust/ui";
import { createSystem, setSystemAttributes } from "../app/actions";

const nice = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * V1 (frame 1): New system's form. "Start from" is any system I have access to (the shared ones, then my own) or
 * nothing; "Create system" waits for a name and a choice.
 */
export function NewSystemForm({ points }: { points: StartingPoint[] }) {
  const [name, setName] = useState("");
  const [from, setFrom] = useState<string | null>(null);
  const [measures, setMeasures] = useState<"metric" | "imperial" | null>(null);
  const [outcome, run, pending] = useActionState(createSystem, {});
  // V4a (frame 1): a system from nothing chooses how it measures; a copy measures as its source does.
  const scratch = from === "nothing";
  const ready = name.trim().length > 0 && !!from && (!scratch || !!measures);
  const measuring = [
    { id: "metric" as const, title: "Metric", line: `Decimeters, meters, kilometers; grams, kilograms, metric tons. Everything built on ${name.trim() || "it"} uses them.` },
    { id: "imperial" as const, title: "Imperial", line: "Inches, feet, yards, miles; ounces, pounds, tons. A copy of Turn of the Century is imperial." },
  ];
  const choices = [
    { id: "nothing", title: "Nothing yet", line: "Only the platform's own concepts: characters, creatures, items, areas, dice, time, sight and knowledge." },
    ...points.map((p) => ({ id: p.id, title: `A copy of ${p.name}`, line: `${p.line} Its kinds, rules and examples come with the copy. The copy is yours; the original never changes.` })),
  ];
  return (
    <form action={run} className="flex max-w-[960px] flex-col gap-6" aria-busy={pending}>
      <Field id="system-name" label="Name" className="max-w-[640px]">
        <Input name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus autoComplete="off" />
      </Field>
      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="mb-1.5 p-0 text-label text-fg-secondary">Start from</legend>
        <div className="grid gap-3 md:grid-cols-2">
          {choices.map((c) => (
            <label key={c.id} className={cx(
              "flex cursor-pointer flex-col gap-1 rounded-[8px] border px-4 py-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber",
              from === c.id ? "border-amber bg-amber-tint" : "border-line bg-surface-1 hover:bg-surface-2",
            )}>
              <input type="radio" name="from" value={c.id} checked={from === c.id} onChange={() => setFrom(c.id)} className="sr-only" />
              <span className="text-body-strong text-fg">{c.title}</span>
              <span className="text-small text-fg-secondary">{c.line}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {scratch && (
        <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
          <legend className="mb-1.5 p-0 text-label text-fg-secondary">Measures in</legend>
          <div className="grid gap-3 md:grid-cols-2">
            {measuring.map((c) => (
              <label key={c.id} className={cx(
                "flex cursor-pointer flex-col gap-1 rounded-[8px] border px-4 py-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber",
                measures === c.id ? "border-amber bg-amber-tint" : "border-line bg-surface-1 hover:bg-surface-2",
              )}>
                <input type="radio" name="measures" value={c.id} checked={measures === c.id} onChange={() => setMeasures(c.id)} className="sr-only" />
                <span className="text-body-strong text-fg">{c.title}</span>
                <span className="text-small text-fg-secondary">{c.line}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {from && !scratch && <p className="m-0 text-small text-fg-secondary">The copy measures as its source does. You can change that on its Lists.</p>}
      {outcome.error && <p className="m-0 text-small text-danger" role="alert">{outcome.error}</p>}
      <div className="flex items-center gap-3">
        <Button type="submit" kind="primary" disabled={!ready || pending} aria-describedby={ready ? undefined : "create-system-waits"}>Create system</Button>
        <Link href="/systems" className={buttonClasses("ghost")}>Cancel</Link>
        {!ready && <span id="create-system-waits" className="text-small text-fg-secondary">{!name.trim() ? "Name it first." : !from ? "Choose what it starts from." : "Choose how it measures."}</span>}
      </div>
    </form>
  );
}

/**
 * V1 (frame 2, step 4): the character's attributes, each change saved at once and checked against the whole system,
 * beside a sample character built from it (as a GM's character editor will show one). A refused change is put back,
 * with what needs it.
 */
export function CharacterAttributes({ system }: { system: SystemView }) {
  const [view, setView] = useState(system);
  const [problems, setProblems] = useState<{ at: number | null; lines: string[] }>({ at: null, lines: [] });
  const [status, setStatus] = useState("");
  const [adding, setAdding] = useState("");
  const [editing, setEditing] = useState<{ i: number; name: string } | null>(null);
  const [saving, start] = useTransition();
  const names = view.attributes.map((a) => a.name);

  // A refusal shows under the row it's about (null: the add field); a saved change is announced, and focus goes back to its row.
  const save = (next: string[], at: number | null, said: string, done?: () => void, focus?: string) => start(async () => {
    const r = await setSystemAttributes(view.id, next, view.revision);
    if (r.view) {
      setView(r.view); setProblems({ at: null, lines: [] }); setStatus(said); done?.();
      if (focus) requestAnimationFrame(() => document.getElementById(focus)?.focus());
    } else { setStatus(""); setProblems({ at, lines: r.problems ?? ["That change couldn't be saved."] }); }
  });
  const add = () => { const n = adding.trim(); if (n) save([...names, n], null, `${nice(n)} added.`, () => setAdding(""), "new-attribute"); };
  const rename = () => {
    if (!editing) return;
    const n = editing.name.trim();
    if (!n || n.toLowerCase() === names[editing.i]) { setEditing(null); return; }
    const i = editing.i;
    save(names.map((x, j) => (j === i ? n : x)), i, `${nice(names[i]!)} renamed to ${nice(n)}.`, () => setEditing(null), `rename-${i}`);
  };
  const move = (i: number, by: -1 | 1) => { const next = [...names]; [next[i], next[i + by]] = [next[i + by]!, next[i]!]; save(next, i, `${nice(names[i]!)} moved ${by < 0 ? "up" : "down"}.`, undefined, `move-${by < 0 ? "up" : "down"}-${i + by}`); };

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section aria-labelledby="attrs-h" aria-busy={saving} className="flex flex-col rounded-[8px] border border-line bg-surface-1 px-4 py-3">
        <h2 id="attrs-h" className="m-0 text-body-strong text-fg">Attributes</h2>
        <p className="m-0 mb-1 text-small text-fg-muted">Each change is saved at once. One the system uses can&apos;t be removed or renamed.</p>
        {names.length === 0 && <p className="m-0 py-2 text-small text-fg-muted">No attributes yet. Add the first below.</p>}
        <ol className="m-0 list-none p-0">
          {view.attributes.map((a, i) => (
            <li key={a.name} className="flex flex-wrap items-center gap-2 border-b border-line-subtle py-1.5 last:border-0">
              {editing?.i === i ? (
                <form className="flex flex-1 items-center gap-2" onSubmit={(e) => { e.preventDefault(); rename(); }}>
                  <Input aria-label={`New name for ${nice(a.name)}`} value={editing.name} onChange={(e) => setEditing({ i, name: e.target.value })} autoFocus onFocus={(e) => e.currentTarget.select()} maxLength={30}
                    onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); }} />
                  <Button type="submit" kind="primary" disabled={saving}>Save</Button>
                  <Button type="button" kind="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                </form>
              ) : (
                <>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-body text-fg">{nice(a.name)}</span>
                    {a.usedBy.length > 0 && <span className="text-small text-fg-muted">Used by {a.usedBy.join(", ")}</span>}
                  </span>
                  <IconButton id={`move-up-${i}`} icon="chevU" label={`Move ${nice(a.name)} up`} disabled={saving || i === 0} onClick={() => move(i, -1)} />
                  <IconButton id={`move-down-${i}`} icon="chevD" label={`Move ${nice(a.name)} down`} disabled={saving || i === names.length - 1} onClick={() => move(i, 1)} />
                  <IconButton id={`rename-${i}`} icon="edit" label={`Rename ${nice(a.name)}`} disabled={saving} onClick={() => { setProblems({ at: null, lines: [] }); setEditing({ i, name: nice(a.name) }); }} />
                  <IconButton icon="trash" label={`Remove ${nice(a.name)}`} disabled={saving} onClick={() => save(names.filter((_, j) => j !== i), i, `${nice(a.name)} removed.`, undefined, "new-attribute")} />
                </>
              )}
              {problems.at === i && <Refusal lines={problems.lines} />}
            </li>
          ))}
        </ol>
        <form className="flex items-end gap-2 pt-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Field id="new-attribute" label="Add an attribute" className="flex-1">
            <Input value={adding} onChange={(e) => setAdding(e.target.value)} maxLength={30} autoComplete="off" placeholder="Nerve" />
          </Field>
          <Button type="submit" kind="secondary" disabled={saving || !adding.trim()}>Add</Button>
        </form>
        {problems.at === null && problems.lines.length > 0 && <Refusal lines={problems.lines} />}
        <p role="status" className="sr-only">{status}</p>
      </section>
      <section aria-labelledby="sample-h" className="flex flex-col rounded-[8px] border border-line bg-surface-1 px-4 py-3">
        <h2 id="sample-h" className="m-0 text-body-strong text-fg">A sample character</h2>
        <p className="m-0 mb-1 text-small text-fg-muted">Built from {view.name}, as a GM&apos;s character editor will show one.</p>
        {view.sample.attributes.length === 0 ? <p className="m-0 py-2 text-small text-fg-muted">No attributes yet.</p> : (
          <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-4">
            {view.sample.attributes.map((a) => (
              <div key={a.name} className="contents">
                <dt className="border-b border-line-subtle py-1.5 text-body text-fg">{nice(a.name)}</dt>
                <dd className="m-0 border-b border-line-subtle py-1.5 text-right text-body text-fg tabular-nums">{a.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}

/** A refused change, in the designer's words, under what it's about. */
function Refusal({ lines }: { lines: string[] }) {
  return (
    <div role="alert" className="mt-1 flex w-full basis-full flex-col gap-1 rounded-[6px] border border-danger px-3 py-2">
      {lines.map((p) => <p key={p} className="m-0 text-small text-danger">{p}</p>)}
    </div>
  );
}
