"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Effect, EffectFields, ScopeRef } from "@wanderlust/contracts";
import { LIFECYCLE_SENTENCE, compileLifecycle, lifecycleSentences, render, type Filled } from "@wanderlust/engine/effectGrammar";
import { NEW_EFFECT_LIFECYCLE } from "@wanderlust/engine/effects";
import { addEffect, removeEffect, revertEffect, saveEffect } from "../app/effects-actions";
import { EffectBuilder } from "./EffectBuilder";
import { useConfirm } from "./Confirm";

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

  const differs = conflict ? PARTS.filter(([p]) => !same(partOf(conflict.mine, p), partOf(conflict.saved.fields, p))) : [];
  return (
    <form className="item-form effect-form" onSubmit={(e) => { e.preventDefault(); save(); }} aria-busy={busy}>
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
      <fieldset disabled={busy}>
        <label>Name <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} autoFocus={!initial} /></label>
        <label>Description <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={4000} /></label>
        <EffectBuilder key={`rules-${generation}`} initial={form.rules} effects={effects} onChange={(rules) => setForm((f) => ({ ...f, rules }))} />
        <EffectBuilder key={`life-${generation}`} grammar="lifecycle" initial={lifecycleRules(form)} onChange={setLifecycle} />
        {loaded?.origin === "changed-here" && <p className="mark">Changed in this campaign</p>}
        <p className="actions">
          <button type="submit" disabled={!dirty}>Save</button>
          {loaded?.origin === "changed-here" && <button type="button" className="secondary" onClick={revert}>Revert to the world&apos;s</button>}
          {loaded && <button type="button" className="danger" onClick={remove}>Remove</button>}
        </p>
      </fieldset>
      {note && <p className={note.error ? "error" : "done"} role="status">{note.text}</p>}
    </form>
  );
}
