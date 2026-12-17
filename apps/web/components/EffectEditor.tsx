"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Effect, EffectFields, ScopeRef } from "@wanderlust/contracts";
import { LIFECYCLE_SENTENCE, compileLifecycle, lifecycleSentences, render, type Filled } from "@wanderlust/engine/effectGrammar";
import { NEW_EFFECT_LIFECYCLE } from "@wanderlust/engine/effects";
import { addEffect, removeEffect, revertEffect, saveEffect } from "../app/effects-actions";
import { EffectBuilder } from "./EffectBuilder";
import { useConfirm } from "./Confirm";
import { Button, Chip, Field, Input, Section, TabbedEditor, Textarea } from "@wanderlust/ui";

const BLANK = { name: "", description: "", rules: [], duration: { n: 1, unit: "rounds" }, ...NEW_EFFECT_LIFECYCLE } as EffectFields;
type Part = "name" | "description" | "rules" | "lifecycle";
const PARTS: [Part, string][] = [["name", "Name"], ["description", "Description"], ["rules", "Rules"], ["lifecycle", "How long it lasts"]];
const lifecycleOf = ({ name: _n, description: _d, rules: _r, ...rest }: EffectFields) => rest;
const partOf = (f: EffectFields, p: Part) => (p === "lifecycle" ? lifecycleOf(f) : f[p]);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const sentence = (r: Filled, lifecycle = false) => { try { return lifecycle ? render(r, LIFECYCLE_SENTENCE) : render(r); } catch { return "…"; } };
const lifecycleRules = (f: EffectFields) => lifecycleSentences(f as Parameters<typeof lifecycleSentences>[0]);
/** A part as the conflict view shows it, in words. */
const shown = (f: EffectFields, p: Part) =>
  p === "rules" ? (f.rules.length ? f.rules.map((r) => sentence(r)).join(" ") : "(none)")
  : p === "lifecycle" ? lifecycleRules(f).map((r) => sentence(r, true)).join(" ")
  : String(f[p] || "(none)");

/**
 * An effect's page (F2a): its name and description, its rules as sentences, and how long it lasts, also as sentences
 * (the frozen app's builder). Saved with the revision it was loaded at; if someone saved meanwhile, the page shows
 * both versions of each part that differs and lets the person choose. A rule the game can't run is refused, saying why.
 */
export function EffectEditor({ scope, base, initial, effects }: { scope: ScopeRef; base: string; initial: Effect | null; effects: string[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [loaded, setLoaded] = useState<Effect | null>(initial);
  const [form, setForm] = useState<EffectFields>(initial?.fields ?? BLANK);
  /** Bumped to start the builders again from the form (after "Take theirs" or a revert). */
  const [generation, setGeneration] = useState(0);
  const [lifecycleProblem, setLifecycleProblem] = useState<string | null>(null);
  const [conflict, setConflict] = useState<{ saved: Effect; mine: EffectFields } | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, start] = useTransition();
  const dirty = !loaded || !same(form, loaded.fields);
  const reset = (e: Effect) => { setLoaded(e); setForm(e.fields); setGeneration((g) => g + 1); };

  const setLifecycle = (rules: Filled[]) => {
    const c = compileLifecycle(rules);
    if (!c.lifecycle) return setLifecycleProblem(c.problem ?? "say how long it lasts");
    setLifecycleProblem(null);
    setForm((f) => ({ ...f, ...(c.lifecycle as Partial<EffectFields>) }));
  };

  const save = (over: Effect | null = loaded, mine: EffectFields = form) =>
    start(async () => {
      setNote(null);
      if (lifecycleProblem) return setNote({ text: `How long it lasts: ${lifecycleProblem}.`, error: true });
      const changes = over ? Object.fromEntries(Object.entries(mine).filter(([k, v]) => !same(v, (over.fields as Record<string, unknown>)[k]))) as Partial<EffectFields> : mine;
      const r = over ? await saveEffect(scope, over, changes) : await addEffect(scope, mine);
      if (r.ok) {
        if (!over) return router.push(`${base}/effects/${r.value.id}`);
        reset(r.value);
        setConflict(null);
        return setNote({ text: "Saved." });
      }
      if (r.saved) { setLoaded(r.saved); return setConflict({ saved: r.saved, mine }); }
      setNote({ text: r.message, error: true });
    });

  const remove = async () => {
    if (!loaded || !(await confirm({ title: `Remove ${loaded.fields.name}?`, message: "It stays in published versions.", confirm: "Remove", danger: true }))) return;
    start(async () => {
      const r = await removeEffect(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(`${base}/effects`);
    });
  };
  const revert = () =>
    loaded && start(async () => {
      const r = await revertEffect(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      reset(r.value);
      setNote({ text: "Back to the world's." });
    });

  /** Tabs with unsaved changes (the Unsaved dot), against what was loaded. */
  const changed = loaded ? (["overview", "rules", "lifecycle"] as const).filter((t) =>
    t === "overview" ? !same([form.name, form.description], [loaded.fields.name, loaded.fields.description])
    : t === "rules" ? !same(form.rules, loaded.fields.rules) : !same(lifecycleOf(form), lifecycleOf(loaded.fields))) : [];
  const differs = conflict ? PARTS.filter(([p]) => !same(partOf(conflict.mine, p), partOf(conflict.saved.fields, p))) : [];
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save(); }} aria-busy={busy}>
      {conflict && (
        <section className="note" role="alert">
          <p><strong>{conflict.saved.fields.name} was changed while you were editing.</strong></p>
          <div className="both">
            <span />
            <span className="head">Yours</span>
            <span className="head">Saved</span>
            {differs.map(([p, label]) => (
              <div key={p} className="both-row">
                <span className="field">{label}</span>
                <span>{shown(conflict.mine, p)}</span>
                <span>{shown(conflict.saved.fields, p)}</span>
              </div>
            ))}
            <span />
            <span><button type="button" onClick={() => save(conflict.saved, conflict.mine)} disabled={busy}>Keep mine</button></span>
            <span><button type="button" className="secondary" disabled={busy}
              onClick={() => { reset(conflict.saved); setConflict(null); setNote(null); }}>Take theirs</button></span>
          </div>
        </section>
      )}
      <fieldset disabled={busy} className="m-0 min-w-0 border-0 p-0">
        <TabbedEditor
          label="Effect"
          changed={changed}
          tabs={[
            {
              key: "overview",
              label: "Overview",
              content: (
                <Section title="Overview">
                  <Field id="effect-name" label="Name"><Input id="effect-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} autoFocus={!initial} /></Field>
                  <Field id="effect-description" label="Description"><Textarea id="effect-description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={4000} /></Field>
                  {loaded?.origin === "changed-here" && <span><Chip tone="amber">Changed in this campaign</Chip></span>}
                </Section>
              ),
            },
            {
              key: "rules",
              label: "Rules",
              content: <Section title="Rules" description="What the effect does, as sentences."><EffectBuilder key={`rules-${generation}`} initial={form.rules} effects={effects} onChange={(rules) => setForm((f) => ({ ...f, rules }))} /></Section>,
            },
            {
              key: "lifecycle",
              label: "How long it lasts",
              content: <Section title="How long it lasts"><EffectBuilder key={`life-${generation}`} grammar="lifecycle" initial={lifecycleRules(form)} onChange={setLifecycle} /></Section>,
            },
          ]}
          actions={
            <>
              {note && <span className={note.error ? "text-small text-danger" : "text-small text-success"} role="status">{note.text}</span>}
              {loaded && <Button kind="danger" onClick={remove}>Remove</Button>}
              {loaded?.origin === "changed-here" && <Button onClick={revert}>Revert to the world&apos;s</Button>}
              <Button kind="primary" type="submit" disabled={!dirty}>{loaded ? "Save effect" : "Add effect"}</Button>
            </>
          }
        />
      </fieldset>
    </form>
  );
}
