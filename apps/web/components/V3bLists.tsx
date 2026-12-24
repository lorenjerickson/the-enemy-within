"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import type { SystemView } from "@wanderlust/contracts";
import { Button, IconButton, Input, buttonClasses } from "@wanderlust/ui";
import { setSystemList } from "../app/actions";

const nice = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const card = "flex flex-col rounded-[8px] border border-line bg-surface-1 px-4 py-3";
const chip = "rounded-[4px] bg-surface-3 px-1.5 py-0.5 text-small text-fg-muted";
type List = SystemView["lists"][number];
/** An event that carries one of the list's values (damage is dealt), where a rule on a value is written. */
export type Carrier = { event: string; phrase: string; field: string; who: string };

function Refusal({ lines }: { lines: string[] }) {
  return <ul role="alert" className="m-0 w-full list-none rounded-[6px] border border-danger bg-danger-tint px-3 py-2 text-small text-fg">{lines.map((l) => <li key={l}>{l}</li>)}</ul>;
}

/**
 * V3b (frame 9): a list of my system's own that I change (damage types): each value says what uses it; add, rename,
 * reorder and remove, each saved at once and checked whole. A value a rule or example uses can't be removed or renamed.
 */
export function ListValues({ system, list: id, carrier }: { system: SystemView; list: string; carrier?: Carrier }) {
  const [view, setView] = useState(system);
  useEffect(() => { if (system.revision > view.revision) setView(system); }, [system]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = view.lists.find((l) => l.id === id)!;
  // An enum made on the canvas keeps its own name, so its values are just values.
  const one = id === "damageType" ? list.name.toLowerCase().replace(/s$/, "") : "value";
  const [problems, setProblems] = useState<{ at: number | null; lines: string[] }>({ at: null, lines: [] });
  const [status, setStatus] = useState("");
  const [added, setAdded] = useState<string | null>(null);
  const [adding, setAdding] = useState("");
  const [editing, setEditing] = useState<{ i: number; v: string } | null>(null);
  const [saving, start] = useTransition();
  // Focus goes where the designer was once the save is done (the buttons are disabled while it runs).
  const [focusId, setFocusId] = useState<string | null>(null);
  useEffect(() => { if (!saving && focusId) { document.getElementById(focusId)?.focus(); setFocusId(null); } }, [saving, focusId]);
  const current = list.values.map((v) => v.value);
  const save = (next: string[], at: number | null, said: string, done?: () => void, focus?: string, back?: string) => start(async () => {
    const r = await setSystemList(view.id, id, next, view.revision);
    if (r.view) { setView(r.view); setProblems({ at: null, lines: [] }); setStatus(said); done?.(); if (focus) setFocusId(focus); }
    else { setStatus(""); setProblems({ at, lines: r.problems ?? ["That change couldn't be saved."] }); if (back) setFocusId(back); }
  });
  const move = (i: number, by: -1 | 1) => {
    const next = [...current]; [next[i], next[i + by]] = [next[i + by]!, next[i]!];
    const to = i + by, end = to === 0 || to === current.length - 1;
    save(next, i, `${nice(current[i]!)} moved ${by < 0 ? "up" : "down"}.`, undefined, `${id}-value-${end ? (by < 0 ? "down" : "up") : by < 0 ? "up" : "down"}-${to}`, `${id}-value-${by < 0 ? "up" : "down"}-${i}`);
  };
  const remove = (i: number) => save(current.filter((_, j) => j !== i), i, `${nice(current[i]!)} removed.`, undefined, current.length > 1 ? `${id}-value-remove-${Math.min(i, current.length - 2)}` : `${id}-add-value`, `${id}-value-remove-${i}`);
  const ruleOn = (v?: string) => carrier && `/systems/${view.id}/rules/new?when=${encodeURIComponent(carrier.event)}&who=${encodeURIComponent(carrier.who)}${v ? `&on=${encodeURIComponent(carrier.field)}&is=${encodeURIComponent(v)}` : ""}`;
  // The rules a refused value's users name, to open and change.
  const usersOf = (v: List["values"][number]) => view.written.filter((r) => v.users.some((u) => u.includes(r.name)));
  const next = added && current.includes(added) ? added : null;
  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby={`${id}-h`} aria-busy={saving} className={card}>
        <h2 id={`${id}-h`} className="m-0 text-body-strong text-fg">{list.name}</h2>
        <p className="m-0 mb-1 text-small text-fg-muted">Each change is saved at once. A {one} a rule or example uses can&apos;t be removed or renamed.</p>
        <ol className="m-0 list-none p-0">
          {list.values.map((v, i) => (
            <li key={v.value} className={`flex flex-wrap items-center gap-2 border-b border-line-subtle py-1.5 last:border-0 ${v.value === next ? "rounded-[4px] bg-surface-2 px-1" : ""}`}>
              {editing?.i === i ? (
                <form className="flex flex-1 flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); save(current.map((x, j) => (j === i ? editing.v : x)), i, `${nice(editing.v.trim())} saved.`, () => setEditing(null), `${id}-value-edit-${i}`); }}
                  onKeyDown={(e) => { if (e.key === "Escape") { setEditing(null); requestAnimationFrame(() => document.getElementById(`${id}-value-edit-${i}`)?.focus()); } }}>
                  <Input id={`${id}-value-name-${i}`} aria-label={`New name for ${v.value}`} value={editing.v} onChange={(e) => setEditing({ i, v: e.target.value })} className="max-w-[240px]" autoFocus />
                  <Button type="submit" kind="primary" disabled={saving}>Save</Button>
                  <Button type="button" kind="ghost" onClick={() => { setEditing(null); requestAnimationFrame(() => document.getElementById(`${id}-value-edit-${i}`)?.focus()); }}>Cancel</Button>
                </form>
              ) : (
                <>
                  <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                    <span className="text-body text-fg">{nice(v.value)}</span>
                    <span className="text-small text-fg-muted">{v.users.length ? `used by ${v.users.join(" and ")}` : "not used yet"}</span>
                  </span>
                  <IconButton id={`${id}-value-up-${i}`} icon="chevU" label={`Move ${v.value} up`} disabled={saving || i === 0} onClick={() => move(i, -1)} />
                  <IconButton id={`${id}-value-down-${i}`} icon="chevD" label={`Move ${v.value} down`} disabled={saving || i === list.values.length - 1} onClick={() => move(i, 1)} />
                  <IconButton id={`${id}-value-edit-${i}`} icon="edit" label={`Rename ${v.value}`} disabled={saving} onClick={() => { setProblems({ at: null, lines: [] }); setEditing({ i, v: v.value }); }} />
                  <IconButton id={`${id}-value-remove-${i}`} icon="trash" label={`Remove ${v.value}`} disabled={saving} onClick={() => remove(i)} />
                </>
              )}
              {problems.at === i && <Refusal lines={problems.lines} />}
              {problems.at === i && usersOf(v).length > 0 && (
                <p className="m-0 flex w-full flex-wrap gap-3 text-small">
                  {usersOf(v).flatMap((r) => [
                    <Link key={`r-${r.id}`} href={`/systems/${view.id}/rules/${encodeURIComponent(r.id)}`} className="text-amber underline-offset-2 hover:underline">Open the rule {r.name}</Link>,
                    <Link key={`e-${r.id}`} href={`/systems/${view.id}/rules/${encodeURIComponent(r.id)}/examples`} className="text-amber underline-offset-2 hover:underline">Its examples</Link>,
                  ])}
                </p>
              )}
            </li>
          ))}
        </ol>
        <form className="flex flex-wrap items-end gap-2 border-t border-line-subtle pt-3" onSubmit={(e) => { e.preventDefault(); const v = adding.trim().toLowerCase(); if (v) save([...current, v], null, `${nice(v)} added.`, () => { setAdding(""); setAdded(v); }, `${id}-add-value`); }}>
          <label className="flex flex-col gap-1">
            <span className="text-label text-fg-secondary">Add a {one}</span>
            <Input id={`${id}-add-value`} value={adding} onChange={(e) => setAdding(e.target.value)} className="max-w-[240px]" />
          </label>
          <Button type="submit" kind="secondary" icon="plus" disabled={saving || !adding.trim()}>Add</Button>
          {problems.at === null && problems.lines.length > 0 && <Refusal lines={problems.lines} />}
        </form>
        <p role="status" className="m-0 pt-2 text-small text-fg-secondary">{saving ? "Checking against the whole system…" : status}</p>
      </section>
      {carrier && (
        <section aria-label="Next" className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-line bg-surface-1 px-4 py-3">
          <p className="m-0 text-small text-fg">
            {next ? <>{nice(next)} added. Next: write a rule on it: &ldquo;When {carrier.phrase}, if the {carrier.field.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()} is {next}, …&rdquo;</>
              : <>A rule can react to a {one}: &ldquo;When {carrier.phrase}, if the {carrier.field.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()} is …&rdquo; Choose which in the rule.</>}
          </p>
          <Link href={ruleOn(next ?? undefined)!} className={buttonClasses(next ? "primary" : "secondary")}>{next ? `Write a rule on ${next}` : "Write a rule"}</Link>
        </section>
      )}
    </div>
  );
}

/** V3b (frame 9): a list shown, not changed, until effects: the platform's values marked, then the system's, with where each is used. */
export function ShownList({ list }: { list: List }) {
  return (
    <section aria-labelledby={`${list.id}-h`} className={card}>
      <h2 id={`${list.id}-h`} className="m-0 text-body-strong text-fg">{list.name}</h2>
      {list.groups ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0 pt-1">
          {list.groups.map((g) => (
            <li key={g.group} className="flex flex-col gap-0.5">
              <span className="text-body text-fg">{g.group} <span className="text-small text-fg-muted">{g.from ? `(each of its ${g.from === "attribute" ? "attributes" : g.from === "skill" ? "skills" : "movement types"})` : "(the system's own)"}</span></span>
              <span className="text-small text-fg-muted">{g.targets.map((t) => t.label).join(", ")}</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="m-0 list-none p-0">
          {list.platform.map((v) => <li key={v} className="flex items-center justify-between gap-2 border-b border-line-subtle py-1.5"><span className="text-body text-fg">{v}</span><span className={chip}>Platform</span></li>)}
          {list.values.map((v) => <li key={v.value} className="flex items-center justify-between gap-2 border-b border-line-subtle py-1.5 last:border-0"><span className="text-body text-fg">{v.value}</span><span className="text-small text-fg-muted">the system&apos;s</span></li>)}
        </ul>
      )}
      <p className="m-0 pt-2 text-small text-fg-muted">You can&apos;t change these yet.{list.platform.length ? " The platform's units are the same in every system." : ""}</p>
    </section>
  );
}
