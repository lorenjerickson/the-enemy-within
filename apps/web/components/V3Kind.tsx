"use client";
import { byName } from "@wanderlust/contracts";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { EventIn, FieldIn, SystemView } from "@wanderlust/contracts";
import { Button, Field, IconButton, Input, buttonClasses, cx } from "@wanderlust/ui";
import { addSystemEvent, addSystemKind, setEventPhrase, setKindFields } from "../app/actions";
import { TYPES, fieldWords, kindName } from "../lib/kinds";

const words = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase();
const nice = (s: string) => { const w = words(s); return w.charAt(0).toUpperCase() + w.slice(1); };
const article = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");
const select = "h-9 rounded-[6px] border border-line bg-surface-2 px-2 text-body text-fg";
const card = "flex flex-col rounded-[8px] border border-line bg-surface-1 px-4 py-3";
type Kind = SystemView["kinds"][number];
type Ev = Kind["events"][number];

function Refusal({ lines }: { lines: string[] }) {
  return <ul role="alert" className="m-0 w-full list-none rounded-[6px] border border-danger bg-danger-tint px-3 py-2 text-small text-fg">{lines.map((l) => <li key={l}>{l}</li>)}</ul>;
}

/** The system's view, kept here and taken from the page when the page has a newer one (no remount: focus stays). */
function useLatest(system: SystemView) {
  const [view, setView] = useState(system);
  useEffect(() => { if (system.revision > view.revision) setView(system); }, [system]); // eslint-disable-line react-hooks/exhaustive-deps
  return [view, (v: SystemView) => setView((cur) => (v.revision >= cur.revision ? v : cur))] as const;
}

/** V3 (frame 8): Add a kind: a name; it opens on its own page, with no data yet. */
export function AddKindForm({ system }: { system: SystemView }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const [pending, run] = useTransition();
  const add = () => run(async () => {
    const r = await addSystemKind(system.id, name, system.revision);
    if (!r.view) { setProblems(r.problems ?? ["That kind couldn't be added."]); return; }
    const made = r.view.kinds.find((k) => k.mine && k.name.toLowerCase() === name.trim().toLowerCase());
    router.push(`/systems/${system.id}/kinds/${made?.id ?? ""}?added=1`); router.refresh();
  });
  return (
    <div className="flex max-w-[720px] flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="m-0 text-display text-fg">Add a kind</h1>
        <p className="m-0 text-small text-fg-secondary">A kind is something {system.name} is made of, beside the platform&apos;s own: an omen, a relic, a faction. Name it; its data and what can happen to it come next.</p>
      </header>
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); add(); }} aria-busy={pending}>
        <Field id="kind-name" label="Name">
          <Input id="kind-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoFocus autoComplete="off" placeholder="Omen" />
        </Field>
        {problems.length > 0 && <Refusal lines={problems} />}
        <div className="flex items-center gap-2">
          <Button type="submit" kind="primary" disabled={pending || !name.trim()}>Add the kind</Button>
          <Link href={`/systems/${system.id}`} className={buttonClasses("ghost")}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}


type Draft = { name: string; type: string; values: string };
const toIn = (d: Draft): FieldIn => ({ name: d.name.trim(), type: d.type, ...(d.type === "enum" ? { values: d.values.split(",").map((v) => v.trim()).filter(Boolean) } : {}) });
const fromField = (f: Kind["fields"][number]): Draft => ({ name: words(f.name), type: f.type, values: (f.values ?? []).join(", ") });

/** One field's name and type, as typed: the type a chooser, a list's choices beside it, a link a kind to choose. */
function FieldDraft({ d, set, kinds, self, idPrefix }: { d: Draft; set: (d: Draft) => void; kinds: Kind[]; self: string; idPrefix: string }) {
  return (
    <>
      <Field id={`${idPrefix}-name`} label="Name" className="w-44"><Input id={`${idPrefix}-name`} value={d.name} onChange={(e) => set({ ...d, name: e.target.value })} maxLength={30} autoComplete="off" /></Field>
      <label className="flex flex-col gap-1.5 text-label text-fg-secondary">Type
        <select aria-label="Type" className={select} value={d.type} onChange={(e) => set({ ...d, type: e.target.value })}>
          {TYPES.map(([t, w]) => <option key={t} value={t}>{w}</option>)}
          <optgroup label="A link to another kind">
            {byName(kinds.filter((k) => k.id !== self)).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </optgroup>
        </select></label>
      {d.type === "enum" && <Field id={`${idPrefix}-values`} label="Its choices, with commas" className="w-56"><Input id={`${idPrefix}-values`} value={d.values} onChange={(e) => set({ ...d, values: e.target.value })} placeholder="faint, clear, dire" autoComplete="off" /></Field>}
    </>
  );
}

/**
 * V3 (frame 8): a kind of my own's data, each change saved at once and checked against the whole system (V1's
 * attributes' shape): add, change, reorder, remove. A field a rule or example uses is refused, saying which.
 */
export function KindData({ system, kind: id }: { system: SystemView; kind: string }) {
  const [view, setView] = useLatest(system);
  const kind = view.kinds.find((k) => k.id === id)!;
  const [problems, setProblems] = useState<{ at: number | null; lines: string[] }>({ at: null, lines: [] });
  const [status, setStatus] = useState("");
  const [adding, setAdding] = useState<Draft>({ name: "", type: "int", values: "" });
  const [editing, setEditing] = useState<{ i: number; d: Draft } | null>(null);
  const [saving, start] = useTransition();
  const current = kind.fields.map(fromField);
  const save = (next: Draft[], at: number | null, said: string, done?: () => void, focus?: string) => start(async () => {
    const r = await setKindFields(view.id, id, next.map(toIn), view.revision);
    if (r.view) {
      setView(r.view); setProblems({ at: null, lines: [] }); setStatus(said); done?.();
      if (focus) requestAnimationFrame(() => document.getElementById(focus)?.focus());
    } else { setStatus(""); setProblems({ at, lines: r.problems ?? ["That change couldn't be saved."] }); }
  });
  const move = (i: number, by: -1 | 1) => { const next = [...current]; [next[i], next[i + by]] = [next[i + by]!, next[i]!]; save(next, i, `${nice(current[i]!.name)} moved ${by < 0 ? "up" : "down"}.`, undefined, `field-${by < 0 ? "up" : "down"}-${i + by}`); };
  return (
    <section aria-labelledby="data-h" aria-busy={saving} className={card}>
      <h2 id="data-h" className="m-0 text-body-strong text-fg">Data</h2>
      <p className="m-0 mb-1 text-small text-fg-muted">Every {words(kind.name)} has this data. Each change is saved at once; data a rule or example uses can&apos;t be removed or renamed.</p>
      {kind.fields.length === 0 && <p className="m-0 py-2 text-small text-fg-muted">No data yet. Add the first below.</p>}
      <ol className="m-0 list-none p-0">
        {kind.fields.map((f, i) => (
          <li key={f.name} className="flex flex-wrap items-center gap-2 border-b border-line-subtle py-1.5 last:border-0">
            {editing?.i === i ? (
              <form className="flex flex-1 flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); save(current.map((x, j) => (j === i ? editing.d : x)), i, `${nice(editing.d.name)} saved.`, () => setEditing(null), `field-edit-${i}`); }}
                onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); }}>
                <FieldDraft d={editing.d} set={(d) => setEditing({ i, d })} kinds={view.kinds} self={id} idPrefix={`edit-${i}`} />
                <Button type="submit" kind="primary" disabled={saving}>Save</Button>
                <Button type="button" kind="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              </form>
            ) : (
              <>
                <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                  <span className="text-body text-fg">{nice(f.name)}</span>
                  {f.link ? <Link href={`/systems/${view.id}/kinds/${f.type}`} className="text-small text-fg-muted underline-offset-2 hover:underline">{fieldWords(f, view.kinds)} →</Link>
                    : <span className="text-small text-fg-muted">{fieldWords(f, view.kinds)}</span>}
                </span>
                <IconButton id={`field-up-${i}`} icon="chevU" label={`Move ${nice(f.name)} up`} disabled={saving || i === 0} onClick={() => move(i, -1)} />
                <IconButton id={`field-down-${i}`} icon="chevD" label={`Move ${nice(f.name)} down`} disabled={saving || i === kind.fields.length - 1} onClick={() => move(i, 1)} />
                <IconButton id={`field-edit-${i}`} icon="edit" label={`Change ${nice(f.name)}`} disabled={saving} onClick={() => { setProblems({ at: null, lines: [] }); setEditing({ i, d: fromField(f) }); }} />
                <IconButton icon="trash" label={`Remove ${nice(f.name)}`} disabled={saving} onClick={() => save(current.filter((_, j) => j !== i), i, `${nice(f.name)} removed.`, undefined, "add-field-name")} />
              </>
            )}
            {problems.at === i && <Refusal lines={problems.lines} />}
          </li>
        ))}
      </ol>
      <form className="flex flex-wrap items-end gap-2 border-t border-line-subtle pt-3" onSubmit={(e) => { e.preventDefault(); if (adding.name.trim()) save([...current, adding], null, `${nice(adding.name)} added.`, () => setAdding({ name: "", type: "int", values: "" }), "add-field-name"); }}>
        <span className="w-full text-label text-fg-secondary">Add data</span>
        <FieldDraft d={adding} set={setAdding} kinds={view.kinds} self={id} idPrefix="add-field" />
        <Button type="submit" kind="secondary" icon="plus" disabled={saving || !adding.name.trim()}>Add</Button>
        {problems.at === null && problems.lines.length > 0 && <Refusal lines={problems.lines} />}
      </form>
      <p role="status" className="m-0 pt-2 text-small text-fg-secondary">{saving ? "Checking against the whole system…" : status}</p>
    </section>
  );
}

/**
 * V3 (frame 8): what can happen to a kind, each event in the system's words. A row opens to show who takes part and
 * what it carries, with its rules; its words can change. Add an event: write what happens, who else takes part, what
 * it carries.
 */
export function KindEvents({ system, kind: id, platform }: { system: SystemView; kind: string; platform: { name: string; rules: number }[] }) {
  const router = useRouter();
  const [view, setView] = useLatest(system);
  const kind = view.kinds.find((k) => k.id === id)!;
  const [open, setOpen] = useState<string | null>(null);
  const [phrase, setPhrase] = useState<{ name: string; text: string } | null>(null);
  const [problems, setProblems] = useState<{ at: string | null; lines: string[] }>({ at: null, lines: [] });
  const [status, setStatus] = useState("");
  const [pending, run] = useTransition();
  const blank = (): EventIn => ({ phrase: "", owner: { role: id, kind: id }, others: [], fields: [] });
  const [draft, setDraft] = useState<EventIn | null>(null);
  const done = (r: { view?: SystemView; problems?: string[] }, at: string | null, said: string, then?: () => void) => {
    if (!r.view) { setStatus(""); setProblems({ at, lines: r.problems ?? ["That couldn't be saved."] }); return; }
    setView(r.view); setProblems({ at: null, lines: [] }); setStatus(said); then?.(); router.refresh();
  };
  const refocus = (el: string) => requestAnimationFrame(() => document.getElementById(el)?.focus());
  const closeDraft = () => { setDraft(null); setProblems({ at: null, lines: [] }); refocus("add-event"); };
  const closePhrase = (name: string) => { setPhrase(null); refocus(`words-${name}`); };
  const savePhrase = () => phrase && run(async () => done(await setEventPhrase(view.id, phrase.name, phrase.text, view.revision), phrase.name, `Its words are now "${phrase.text.trim()}".`, () => closePhrase(phrase.name)));
  const addEvent = () => draft && run(async () => done(await addSystemEvent(view.id, draft, view.revision), "new", `"${draft.phrase.trim()}" added.`, () => { setDraft(null); refocus("add-event"); }));
  const kindOf = (k: string) => kindName(k, view.kinds);
  const rows: (Ev & { platform?: boolean })[] = [...kind.events, ...platform.map((p) => ({ ...p, phrase: words(p.name), owner: null, roles: [], fields: [], written: [], platform: true }))];
  const writeHref = (e: Ev) => `/systems/${view.id}/rules/new?when=${encodeURIComponent(e.name)}`;
  return (
    <section aria-labelledby="events-h" aria-busy={pending} className={card}>
      <h2 id="events-h" className="m-0 mb-1 text-body-strong text-fg">What happens to {article(kind.name)} {words(kind.name)}</h2>
      {rows.length === 0 && <p className="m-0 py-2 text-small text-fg-muted">Nothing yet. Add an event below: write what happens.</p>}
      <ul className="m-0 list-none p-0">
        {rows.map((e) => (
          <li key={e.name} className="flex flex-col border-b border-line-subtle py-1.5 last:border-0">
            <span className="flex items-center justify-between gap-2">
              {e.platform ? <span className="text-body text-fg">{e.phrase}</span> : (
                <button type="button" className="flex min-w-0 items-center gap-1.5 bg-transparent p-0 text-left text-body text-fg" aria-expanded={open === e.name} onClick={() => setOpen(open === e.name ? null : e.name)}>
                  <span aria-hidden className="text-fg-muted">{open === e.name ? "▾" : "▸"}</span>{e.phrase}
                </button>
              )}
              <span className="flex shrink-0 items-center gap-1.5">
                {e.platform ? <span className="rounded-[4px] bg-surface-3 px-1.5 py-0.5 text-small text-fg-muted">Platform</span>
                  : e.rules ? <span className="rounded-[4px] bg-teal-tint px-1.5 py-0.5 text-small text-teal">{e.rules} rule{e.rules === 1 ? "" : "s"}</span>
                  : <Link href={writeHref(e)} className={buttonClasses("ghost", "h-7 px-2 text-small")} aria-label={`Write a rule on "${e.phrase}"`}>Write a rule</Link>}
              </span>
            </span>
            {open === e.name && !e.platform && (
              <div className="flex flex-col gap-1.5 py-2 pl-5 text-small">
                <span className="text-fg-secondary">
                  {(() => {
                    const about = e.owner ?? e.roles[0]?.role;
                    const who = (r: Ev["roles"][number]) => `the ${words(r.role)}${words(r.role) === words(kindOf(r.kind)) ? "" : ` (${kindOf(r.kind)})`}${r.optional ? ", if there is one" : ""}`;
                    const rest = e.roles.filter((r) => r.role !== about);
                    const main = e.roles.find((r) => r.role === about);
                    return <>It happens to {main ? who(main) : "nothing"}{rest.length > 0 && <>; {rest.map(who).join(", ")} {rest.length === 1 ? "takes" : "take"} part</>}.</>;
                  })()}
                </span>
                <span className="text-fg-secondary">Carries: {e.fields.length ? e.fields.map((f) => `${words(f.field)} (${TYPES.find(([t]) => t === f.type)?.[1] ?? words(f.type)})`).join(", ") : "nothing"}</span>
                <span className="flex flex-wrap items-center gap-2 text-fg">
                  {e.written.map((r) => <Link key={r.id} href={`/systems/${view.id}/rules/${encodeURIComponent(r.id)}`} className="underline-offset-2 hover:underline">Rule: {r.name} · Open rule</Link>)}
                  <Link href={writeHref(e)} className={buttonClasses("ghost", "h-7 px-2 text-small")}>Write {e.rules ? "another" : "a"} rule</Link>
                  {phrase?.name !== e.name && <Button id={`words-${e.name}`} kind="ghost" className="h-7 px-2 text-small" onClick={() => { setProblems({ at: null, lines: [] }); setPhrase({ name: e.name, text: e.phrase }); }}>Change its words</Button>}
                </span>
                {phrase?.name === e.name && (
                  <form className="flex flex-wrap items-end gap-2" onSubmit={(x) => { x.preventDefault(); savePhrase(); }} onKeyDown={(x) => { if (x.key === "Escape") closePhrase(e.name); }}>
                    <Field id={`phrase-${e.name}`} label="What happens, in your words" className="w-80"><Input id={`phrase-${e.name}`} value={phrase.text} onChange={(x) => setPhrase({ ...phrase, text: x.target.value })} maxLength={80} autoFocus autoComplete="off" /></Field>
                    <Button type="submit" kind="primary" disabled={pending || !phrase.text.trim()}>Save</Button>
                    <Button type="button" kind="ghost" onClick={() => closePhrase(e.name)}>Cancel</Button>
                  </form>
                )}
                {problems.at === e.name && <Refusal lines={problems.lines} />}
              </div>
            )}
          </li>
        ))}
      </ul>
      {draft ? (
        <form className="flex flex-col gap-3 border-t border-line-subtle pt-3" onSubmit={(x) => { x.preventDefault(); addEvent(); }} onKeyDown={(x) => { if (x.key === "Escape") closeDraft(); }}>
          <Field id="event-phrase" label={`What happens to ${article(kind.name)} ${words(kind.name)}, in your words`}>
            <Input id="event-phrase" value={draft.phrase} onChange={(x) => setDraft({ ...draft, phrase: x.target.value })} maxLength={80} autoFocus autoComplete="off" placeholder={`${article(kind.name)} ${words(kind.name)} comes true`} />
          </Field>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-1 p-0 text-label text-fg-secondary">Who else takes part</legend>
            {draft.others.map((o, i) => (
              <span key={i} className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1.5 text-label text-fg-secondary">Kind
                  <select aria-label={`Kind of the one taking part (${i + 1})`} className={select} value={o.kind} onChange={(x) => setDraft({ ...draft, others: draft.others.map((y, j) => (j === i ? { ...y, kind: x.target.value, role: y.role === y.kind ? x.target.value : y.role } : y)) })}>
                    {byName(view.kinds).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                  </select></label>
                <Field id={`event-role-${i}`} label="Called" className="w-40"><Input id={`event-role-${i}`} value={o.role} onChange={(x) => setDraft({ ...draft, others: draft.others.map((y, j) => (j === i ? { ...y, role: x.target.value } : y)) })} maxLength={30} autoComplete="off" /></Field>
                <IconButton icon="trash" label={`Remove the ${words(o.role) || "one taking part"}`} onClick={() => setDraft({ ...draft, others: draft.others.filter((_, j) => j !== i) })} />
              </span>
            ))}
            <Button type="button" kind="ghost" icon="plus" className="self-start" onClick={() => setDraft({ ...draft, others: [...draft.others, { role: "character", kind: "character" }] })}>Someone or something else takes part</Button>
          </fieldset>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-1 p-0 text-label text-fg-secondary">What it carries</legend>
            {draft.fields.map((f, i) => (
              <span key={i} className="flex flex-wrap items-end gap-2">
                <Field id={`event-field-${i}`} label="Name" className="w-44"><Input id={`event-field-${i}`} value={f.name} onChange={(x) => setDraft({ ...draft, fields: draft.fields.map((y, j) => (j === i ? { ...y, name: x.target.value } : y)) })} maxLength={30} autoComplete="off" placeholder="how clearly" /></Field>
                <label className="flex flex-col gap-1.5 text-label text-fg-secondary">Type
                  <select aria-label={`Type of ${f.name || "this value"}`} className={select} value={f.type} onChange={(x) => setDraft({ ...draft, fields: draft.fields.map((y, j) => (j === i ? { ...y, type: x.target.value as never } : y)) })}>
                    {TYPES.filter(([t]) => t !== "enum").map(([t, w]) => <option key={t} value={t}>{w}</option>)}
                  </select></label>
                <IconButton icon="trash" label={`Remove ${f.name || "this value"}`} onClick={() => setDraft({ ...draft, fields: draft.fields.filter((_, j) => j !== i) })} />
              </span>
            ))}
            <Button type="button" kind="ghost" icon="plus" className="self-start" onClick={() => setDraft({ ...draft, fields: [...draft.fields, { name: "", type: "int" }] })}>It carries a value</Button>
          </fieldset>
          {problems.at === "new" && <Refusal lines={problems.lines} />}
          <span className="flex items-center gap-2">
            <Button type="submit" kind="primary" disabled={pending || !draft.phrase.trim()}>Add the event</Button>
            <Button type="button" kind="ghost" onClick={closeDraft}>Cancel</Button>
          </span>
        </form>
      ) : (
        <Button id="add-event" kind="ghost" icon="plus" className="mt-1 self-start" onClick={() => setDraft(blank())}>Add an event</Button>
      )}
      <p role="status" className={cx("m-0 pt-1 text-small text-fg-secondary", !status && !pending && "sr-only")}>{pending ? "Checking against the whole system…" : status}</p>
    </section>
  );
}
