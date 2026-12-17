"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DEADLINE_UNITS, OBJECTIVE_DEFAULTS, type DeadlineUnit, type Objective, type ObjectiveFields, type Outcome, type ScopeRef } from "@wanderlust/contracts";
import { addObjective, removeObjective, saveObjective } from "../app/objectives-actions";
import { assignObjective, settleObjective } from "../app/discoveries-actions";
import type { ObjectiveState } from "@wanderlust/contracts";
import { useConfirm } from "./Confirm";
import { Button, Chip, Field, Input, Section, Select, TabbedEditor, Textarea } from "@wanderlust/ui";

/**
 * An objective (F5b): what it asks, whom it's for, its deadline, the discoveries that complete it, its condition, its
 * reward and penalty. One made below this scope is shown, not changed (decision 1).
 */

export type Choice = { id: string; name: string };
const blank = (): ObjectiveFields => ({ name: "", ...OBJECTIVE_DEFAULTS, characters: [], completedBy: [], reward: { ...OBJECTIVE_DEFAULTS.reward }, penalty: { ...OBJECTIVE_DEFAULTS.penalty } });
const UNIT_WORDS: Record<DeadlineUnit, string> = { hours: "hours", days: "days", weeks: "weeks" };

export function ObjectiveForm({ scope, base, initial, inherited, characters, discoveries, scripts }: {
  scope: ScopeRef; base: string; initial: Objective | null; inherited: string | null;
  /** A campaign's or a run's characters (a world has none). */ characters: Choice[] | null;
  discoveries: Choice[]; scripts: Choice[];
}) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Objective | null>(initial);
  const [form, setForm] = useState<ObjectiveFields>(initial?.fields ?? blank());
  const [adding, setAdding] = useState("");
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, start] = useTransition();
  const confirm = useConfirm();
  const names = new Map([...(characters ?? []), ...discoveries, ...scripts].map((c) => [c.id, c.name]));
  const nameOf = (id: string | null) => (id ? names.get(id) ?? loaded?.names[id] ?? "Gone" : "");
  const set = (p: Partial<ObjectiveFields>) => setForm((f) => ({ ...f, ...p }));
  const dirty = !loaded || JSON.stringify(form) !== JSON.stringify(loaded.fields);

  const save = () =>
    start(async () => {
      setNote(null);
      const r = loaded ? await saveObjective(scope, loaded, form) : await addObjective(scope, form);
      if (!r.ok) return setNote({ text: r.message, error: true });
      if (!loaded) return router.replace(`${base}/objectives/${r.value.id}`);
      setLoaded(r.value);
      setForm(r.value.fields);
      router.refresh();
      setNote({ text: "Saved." });
    });
  const remove = () =>
    start(async () => {
      if (!loaded) return;
      if (!(await confirm({ title: `Remove ${loaded.fields.name}?`, message: "Discoveries attached to it stay, attached to nothing.", confirm: "Remove", danger: true }))) return;
      const r = await removeObjective(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.replace(`${base}/objectives`);
    });

  if (inherited && loaded) return <ObjectiveSummary objective={loaded} mark={inherited} />;
  const free = discoveries.filter((d) => !form.completedBy.includes(d.id));
  const pick = (value: string | null, list: Choice[], onChange: (v: string | null) => void, none: string, label: string, id: string) => (
    <Field id={id} label={label}>
      <Select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">{none}</option>
        {list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        {value && !list.some((c) => c.id === value) && <option value={value}>{nameOf(value)}</option>}
      </Select>
    </Field>
  );
  const outcome = (which: "reward" | "penalty", o: Outcome) => (
    <Section title={which === "reward" ? "Reward" : "Penalty"}>
      <Field id={`objective-${which}`} label={which === "reward" ? "What players are promised" : "What players are warned of"}>
        <Input id={`objective-${which}`} value={o.text} onChange={(e) => set({ [which]: { ...o, text: e.target.value } })} />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        {pick(o.discovery, discoveries, (v) => set({ [which]: { ...o, discovery: v } }), "No discovery", "Reveals", `objective-${which}-discovery`)}
        {pick(o.script, scripts, (v) => set({ [which]: { ...o, script: v } }), "No script", "Runs", `objective-${which}-script`)}
      </div>
    </Section>
  );
  /** Tabs with unsaved changes (the Unsaved dot), against what was loaded. */
  const TAB_KEYS: [string, (keyof ObjectiveFields)[]][] = [
    ["overview", ["name", "text", "gmText", "party", "characters"]], ["completion", ["deadline", "completedBy", "completes", "condition"]], ["outcomes", ["reward", "penalty"]],
  ];
  const changed = loaded ? TAB_KEYS.filter(([, ks]) => ks.some((k) => JSON.stringify(form[k]) !== JSON.stringify(loaded.fields[k]))).map(([t]) => t) : [];
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save(); }} aria-busy={busy}>
      <fieldset disabled={busy} className="m-0 min-w-0 border-0 p-0">
        <TabbedEditor
          label="Objective"
          changed={changed}
          tabs={[
            {
              key: "overview",
              label: "Overview",
              content: (
                <>
                  <Section title="Overview">
                    <Field id="objective-name" label="Name"><Input id="objective-name" required value={form.name} placeholder="Like Find the duke's ring" onChange={(e) => set({ name: e.target.value })} /></Field>
                    <Field id="objective-text" label="What it asks" hint="Players read this."><Textarea id="objective-text" rows={3} value={form.text} onChange={(e) => set({ text: e.target.value })} /></Field>
                    <Field id="objective-gm" label="Your notes" hint="Only you read these."><Textarea id="objective-gm" rows={2} value={form.gmText} onChange={(e) => set({ gmText: e.target.value })} /></Field>
                    {scope.campaignId && !scope.runId && loaded?.origin === "campaign" && <span><Chip tone="teal">This campaign&apos;s</Chip></span>}
                    {scope.runId && loaded?.origin === "run" && <span><Chip tone="teal">This run&apos;s</Chip></span>}
                  </Section>
                  <Section title="Whom it's for">
                    {characters === null ? <span className="text-small text-fg-secondary">The whole party. A world has no characters; a campaign&apos;s objective can be for some of them.</span> : (
                      <>
                        <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-2">
                          <label className="flex items-center gap-2 text-body"><input type="radio" checked={form.party} onChange={() => set({ party: true })} /> The whole party</label>
                          <label className="flex items-center gap-2 text-body"><input type="radio" checked={!form.party} onChange={() => set({ party: false })} /> Chosen characters</label>
                        </p>
                        {!form.party && (characters.length ? (
                          <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-2">
                            {characters.map((c) => (
                              <label key={c.id} className="flex items-center gap-2 text-body"><input type="checkbox" checked={form.characters.includes(c.id)}
                                onChange={(e) => set({ characters: e.target.checked ? [...form.characters, c.id] : form.characters.filter((x) => x !== c.id) })} /> {c.name}</label>
                            ))}
                          </p>
                        ) : <span className="text-small text-fg-secondary">This campaign has no characters yet.</span>)}
                      </>
                    )}
                  </Section>
                </>
              ),
            },
            {
              key: "completion",
              label: "Deadline and completion",
              content: (
                <>
                  <Section title="Deadline">
                    <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <label className="flex items-center gap-2 text-body"><input type="checkbox" checked={!!form.deadline} onChange={(e) => set({ deadline: e.target.checked ? { amount: 3, unit: "days" } : null })} /> It has a deadline</label>
                      {form.deadline && (
                        <>
                          <Input type="number" min={1} aria-label="How long" className="w-20!" value={form.deadline.amount}
                            onChange={(e) => set({ deadline: { ...form.deadline!, amount: Math.max(1, Math.round(Number(e.target.value) || 1)) } })} />
                          <Select aria-label="Unit" className="w-auto!" value={form.deadline.unit} onChange={(e) => set({ deadline: { ...form.deadline!, unit: e.target.value as DeadlineUnit } })}>
                            {DEADLINE_UNITS.map((u) => <option key={u} value={u}>{UNIT_WORDS[u]}</option>)}
                          </Select>
                          <span className="text-small text-fg-secondary">of game time after it&apos;s given</span>
                        </>
                      )}
                    </p>
                  </Section>
                  <Section title="Completed by revealing">
                    {form.completedBy.length ? (
                      <ul className="m-0 flex list-none flex-col gap-2 p-0">
                        {form.completedBy.map((id) => (
                          <li key={id} className="flex items-center justify-between gap-2 rounded-[8px] border border-line-subtle bg-surface-1 px-3 py-2">
                            <span className="text-label">{nameOf(id)}</span>
                            <Button kind="ghost" onClick={() => set({ completedBy: form.completedBy.filter((x) => x !== id) })}>Take it off</Button>
                          </li>
                        ))}
                      </ul>
                    ) : <span className="text-small text-fg-secondary">No discoveries: you settle it yourself in the run.</span>}
                    <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <span className="w-full md:max-w-xs">
                        <Select aria-label="A discovery" value={adding} onChange={(e) => setAdding(e.target.value)}>
                          <option value="">{free.length ? "Choose a discovery" : discoveries.length ? "(All are listed)" : "(No discoveries here yet)"}</option>
                          {free.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </Select>
                      </span>
                      <Button disabled={!adding} onClick={() => { set({ completedBy: [...form.completedBy, adding] }); setAdding(""); }}>Add</Button>
                    </p>
                    {form.completedBy.length > 1 && (
                      <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <label className="flex items-center gap-2 text-body"><input type="radio" checked={form.completes === "any"} onChange={() => set({ completes: "any" })} /> Any one of them completes it</label>
                        <label className="flex items-center gap-2 text-body"><input type="radio" checked={form.completes === "all"} onChange={() => set({ completes: "all" })} /> It takes all of them</label>
                      </p>
                    )}
                  </Section>
                  <Section title="Condition" description="Scripts are chosen now and run once play runs them.">
                    <div className="md:max-w-md">{pick(form.condition, scripts, (v) => set({ condition: v }), "None", "A script that says when it's done", "objective-condition")}</div>
                  </Section>
                </>
              ),
            },
            { key: "outcomes", label: "Reward and penalty", content: <>{outcome("reward", form.reward)}{outcome("penalty", form.penalty)}</> },
          ]}
          actions={
            <>
              {note && <span className={note.error ? "text-small text-danger" : "text-small text-success"} role="status">{note.text}</span>}
              {loaded && <Button kind="danger" onClick={remove}>Remove</Button>}
              <Button kind="primary" type="submit" disabled={!dirty}>{loaded ? "Save objective" : "Add objective"}</Button>
            </>
          }
        />
      </fieldset>
    </form>
  );
}

/** One made below this scope, read only. */
function ObjectiveSummary({ objective: o, mark }: { objective: Objective; mark: string }) {
  const f = o.fields;
  const n = (id: string | null) => (id ? o.names[id] ?? "Gone" : null);
  const line = (label: string, x: Outcome) => (x.text || x.discovery || x.script) && (
    <p><strong>{label}:</strong> {[x.text, n(x.discovery) && `reveals ${n(x.discovery)}`, n(x.script) && `runs ${n(x.script)}`].filter(Boolean).join("; ")}</p>
  );
  return (
    <div className="item-form">
      <p className="mark">{mark}</p>
      <p className="prose">{f.text || <span className="muted">(It asks nothing yet)</span>}</p>
      {f.gmText && <p className="muted">Your notes: {f.gmText}</p>}
      <p><strong>For:</strong> {f.party ? "the whole party" : f.characters.map((c) => n(c)).join(", ")}</p>
      {f.deadline && <p><strong>Deadline:</strong> {f.deadline.amount} {f.deadline.unit} of game time after it&apos;s given</p>}
      {f.completedBy.length > 0 && <p><strong>Completed by revealing:</strong> {f.completedBy.map(n).join(f.completes === "all" ? " and " : " or ")}</p>}
      {f.condition && <p><strong>Condition:</strong> {n(f.condition)}</p>}
      {line("Reward", f.reward)}
      {line("Penalty", f.penalty)}
    </div>
  );
}

const STATE_WORDS: Record<ObjectiveState["state"], string> = { open: "Not assigned yet", assigned: "Assigned", succeeded: "Succeeded", failed: "Failed" };
/** F5e1: an objective in the run: its state, Assign (to the party or chosen characters), and Succeeded or Failed. */
export function ObjectiveInRun({ scope, objectiveId, state, cast }: { scope: ScopeRef; objectiveId: string; state: ObjectiveState; cast: { id: string; name: string }[] }) {
  const router = useRouter();
  const [to, setTo] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const act = (f: () => Promise<{ ok: true } | { ok: false; message: string }>, done: string) => start(async () => {
    const r = await f();
    setNote(r.ok ? done : r.message);
    if (r.ok) router.refresh();
  });
  return (
    <section className="field-block" aria-label="In this run">
      <h3>In this run</h3>
      <p>{STATE_WORDS[state.state]}{state.state !== "open" ? `, for ${state.to ? state.to.map((c) => c.name).join(", ") : "the whole party"}` : ""}</p>
      {state.state === "assigned" ? (
        <p className="actions">
          <button type="button" disabled={busy} onClick={() => act(() => settleObjective(scope, objectiveId, "succeeded"), "Settled: it succeeded.")}>Succeeded</button>
          <button type="button" className="secondary" disabled={busy} onClick={() => act(() => settleObjective(scope, objectiveId, "failed"), "Settled: it failed.")}>Failed</button>
        </p>
      ) : (
        <>
          <p className="actions">{cast.map((c) => (
            <label key={c.id} className="inline"><input type="checkbox" checked={to.includes(c.id)} onChange={(e) => setTo(e.target.checked ? [...to, c.id] : to.filter((x) => x !== c.id))} /> {c.name}</label>
          ))}</p>
          <p className="actions">
            <button type="button" disabled={busy} onClick={() => act(() => assignObjective(scope, objectiveId, to.length ? to : null), "Assigned.")}>{to.length ? "Assign to them" : "Assign to the whole party"}</button>
          </p>
        </>
      )}
      {note && <p role="status">{note}</p>}
    </section>
  );
}
