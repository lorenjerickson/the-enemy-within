"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Action, ActionFields, Effect as SavedEffect, ScopeRef } from "@wanderlust/contracts";
import { actionCard } from "@wanderlust/engine/actionCard";
import { AFFECTS, affectsFor, answerLine, answersFromAction, fieldsFromAnswers, questions, type Affect, type ActionType, type Answers, type Question } from "@wanderlust/engine/actionInterview";
import { DAMAGE_TYPES, DURATION_UNITS } from "@wanderlust/engine/actions";
import { ATTRIBUTES } from "@wanderlust/engine/attributes";
import { effectFromFields } from "@wanderlust/engine/effectGrammar";
import { isDiceFormula, isModifierFormula } from "@wanderlust/engine/itemTypes";
import { MODIFIER_TARGET_GROUPS, type ModifierTarget } from "@wanderlust/engine/modifiers";
import { addAction, removeAction, revertAction, saveAction } from "../app/actions-actions";
import { useConfirm } from "./Confirm";

// What Aid can raise: attributes, skills, rolls, and to-hit or damage (health and defense have their own questions).
const AID_GROUPS = MODIFIER_TARGET_GROUPS.filter(([g]) => g !== "Movement").map(([g, opts]) => [g, opts.filter(([t]) => t !== "health" && t !== "defense")] as const);
const AFFECT_LABELS: Record<Affect, [string, string]> = {
  attack: ["Attack", "Deals damage"], defend: ["Defend", "Raises defense for a while"], heal: ["Heal", "Gives back health"],
  aid: ["Aid", "A bonus to a skill, attribute or roll for a while"], effect: ["Apply an effect", "Prone, Poisoned, Burning… from your effects"],
};
const TYPES: [ActionType, string, string][] = [
  ["action", "Action", "The round's one action."], ["bonus", "Bonus action", "The round's one bonus action, on top of the action."],
  ["reaction", "Reaction", "The round's one reaction: it readies something on its user."], ["free", "Free", "Costs only its time: as many as fit in the round."],
];
const WHO: [Answers["who"], string, string][] = [
  ["self", "Yourself", "Only whoever uses it."], ["one", "One creature", "Picked on the map."],
  ["several", "Several creatures", "A number of them, each picked."], ["area", "Everyone in an area", "A shape on the map: whoever is in it."],
];
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function Choices<T extends string>({ value, options, onPick }: { value: T; options: [T, string, string?][]; onPick: (v: T) => void }) {
  return (
    <div className="choices">
      {options.map(([v, label, about]) => (
        <label key={v} className={value === v ? "choice picked" : "choice"}>
          <input type="radio" checked={value === v} onChange={() => onPick(v)} />
          <span><strong>{label}</strong>{about && <span className="muted small">{about}</span>}</span>
        </label>
      ))}
    </div>
  );
}
const Num = ({ value, onChange, min = 0, step = 1, label }: { value: number; onChange: (n: number) => void; min?: number; step?: number; label: string }) => (
  <input type="number" className="number" aria-label={label} min={min} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
);

/**
 * An action's page (F2b): the frozen app's interview, one question at a time, each answer deciding what's asked next;
 * the answers so far beside it (click one to go back); the card read back live, as a player will see it. Saved with the
 * revision it was loaded at; if someone saved meanwhile, both cards are shown to choose between.
 */
export function ActionInterview({ scope, base, initial, effects, onSave, itemRangeFt }: {
  scope: ScopeRef; base: string; initial: Action | null; effects: SavedEffect[];
  /** F2c, an item's own action: the answers go back to the item's page instead of the library, read at the item's reach. */
  onSave?: (fields: ActionFields) => void; itemRangeFt?: number;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [loaded, setLoaded] = useState<Action | null>(initial);
  const [a, setA] = useState<Answers>(() => answersFromAction(initial?.fields as never));
  const [at, go] = useState<Question>("name");
  const [seen, setSeen] = useState<Set<Question>>(() => new Set(initial ? questions(answersFromAction(initial.fields as never)) : ["name"]));
  const [conflict, setConflict] = useState<{ saved: Action; mine: ActionFields } | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, start] = useTransition();
  const setAt = (q: Question) => { go(q); setSeen((x) => new Set(x).add(q)); };
  const set = (p: Partial<Answers>) => setA((x) => ({ ...x, ...p }));
  const byName = useMemo(() => {
    const ids = new Map(effects.map((e, i) => [e.fields.name, i + 1]));
    return new Map(effects.map((e, i) => [e.fields.name, effectFromFields(e.fields as never, i + 1, (n) => ids.get(n) ?? -1)]));
  }, [effects]);
  const read = (f: ActionFields) => { try { return actionCard(f as never, (n) => byName.get(n), itemRangeFt); } catch { return "…"; } };
  const qs = questions(a);
  const i = Math.max(0, qs.indexOf(at));
  const fields = fieldsFromAnswers(a) as ActionFields;
  const last = i === qs.length - 1;
  const compact = (v: string) => v.toLowerCase().replace(/\s/g, "");
  const valid = (q: Question) => q === "name" ? !!a.name.trim()
    : q === "affects" ? a.affects.some((x) => affectsFor(a).includes(x))
    : q === "damage" ? isDiceFormula(compact(a.damage))
    : q === "toHit" ? !a.attackBonus || /^[+-]?\d+$/.test(compact(a.attackBonus))
    : q === "defend" ? isModifierFormula(compact(a.defend))
    : q === "heal" ? isModifierFormula(compact(a.heal))
    : q === "aid" ? !!a.aidTarget && isModifierFormula(compact(a.aid))
    : q === "effects" ? a.effects.length > 0
    : q === "place" ? a.place !== "follow"
    : true;
  const ok = valid(at), allOk = qs.every(valid);
  const next = () => { if (ok && !last) setAt(qs[i + 1]!); };
  const dirty = !loaded || !same(loaded.fields, fields);

  const save = (over: Action | null = loaded, mine: ActionFields = fields) =>
    onSave ? onSave(mine) : start(async () => {
      setNote(null);
      const changes = over ? Object.fromEntries(Object.entries(mine).filter(([k, v]) => !same(v, (over.fields as Record<string, unknown>)[k]))) as Partial<ActionFields> : mine;
      const r = over ? await saveAction(scope, over, changes) : await addAction(scope, mine);
      if (r.ok) {
        if (!over) return router.push(`${base}/actions/${r.value.id}`);
        setLoaded(r.value); setA(answersFromAction(r.value.fields as never)); setConflict(null);
        return setNote({ text: "Saved." });
      }
      if (r.saved) { setLoaded(r.saved); return setConflict({ saved: r.saved, mine }); }
      setNote({ text: r.message, error: true });
    });
  const remove = async () => {
    if (!loaded || !(await confirm({ title: `Remove ${loaded.fields.name}?`, message: "It stays in published versions.", confirm: "Remove", danger: true }))) return;
    start(async () => {
      const r = await removeAction(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(`${base}/actions`);
    });
  };
  const revert = () => loaded && start(async () => {
    const r = await revertAction(scope, loaded);
    if (!r.ok) return setNote({ text: r.message, error: true });
    setLoaded(r.value); setA(answersFromAction(r.value.fields as never));
    setNote({ text: "Back to the world's." });
  });

  const you = a.who === "self" || a.type === "reaction";
  const Shell = (onSave ? "div" : "form") as "form";
  return (
    <Shell className="item-form action-form" aria-busy={busy} {...(onSave ? { role: "group", "aria-label": "Action" } : {})} onSubmit={(e: React.FormEvent) => { e.preventDefault(); if (allOk) save(); }}
      onKeyDown={(e: React.KeyboardEvent) => {
        const tag = (e.target as HTMLElement).tagName;
        if (e.key !== "Enter" || tag === "TEXTAREA" || tag === "BUTTON") return;
        e.preventDefault();
        if (!last) next(); else if (allOk) save();
      }}>
      {conflict && (
        <section className="note" role="alert">
          <p><strong>{conflict.saved.fields.name} was changed while you were editing.</strong></p>
          <div className="both">
            <span /><span className="head">Yours</span><span className="head">Saved</span>
            <div className="both-row"><span className="field">What it does</span><span>{read(conflict.mine)}</span><span>{conflict.saved.card}</span></div>
            <span />
            <span><button type="button" onClick={() => save(conflict.saved, conflict.mine)} disabled={busy}>Keep mine</button></span>
            <span><button type="button" className="secondary" disabled={busy} onClick={() => { setA(answersFromAction(conflict.saved.fields as never)); setConflict(null); setNote(null); }}>Take theirs</button></span>
          </div>
        </section>
      )}
      <section className="card-reads" aria-live="polite">
        <span className="muted small">The card reads</span>
        <strong>{a.name || "This action"}</strong>
        <p>{read(fields)}</p>
      </section>
      <div className="interview">
        <ol className="answers">
          {qs.map((q) => seen.has(q) && (
            <li key={q}>
              <button type="button" className={q === at ? "answer at" : "answer"} onClick={() => setAt(q)}>
                <span className="muted">{answerLine(q, a)[0]}</span><span>{answerLine(q, a)[1]}</span>
              </button>
            </li>
          ))}
        </ol>
        <fieldset disabled={busy} className="question" data-question={at} data-bad={ok ? undefined : ""}>
          <p className="muted small">Question {i + 1} of {qs.length}</p>
          {at === "name" && (<>
            <label>What&apos;s it called, and what is it, in your words?
              <input autoFocus value={a.name} onChange={(e) => set({ name: e.target.value })} placeholder="Name (e.g. Circle of Flames)" maxLength={120} /></label>
            <textarea rows={3} value={a.description} onChange={(e) => set({ description: e.target.value })} placeholder="Description (optional): how it looks and feels" maxLength={4000} />
          </>)}
          {at === "type" && (<>
            <p className="ask">What kind of action is it, and how long does it take?</p>
            <Choices value={a.type} options={TYPES} onPick={(type) => set({ type })} />
            <p className="inline">Takes <Num label="Seconds" min={0} value={a.seconds} onChange={(seconds) => set({ seconds: Math.round(seconds) })} /> seconds of the six-second round <span className="muted small">(most attacks take 2; quick things 1)</span></p>
          </>)}
          {at === "who" && (<><p className="ask">Who does it apply to?</p><Choices value={a.who} options={WHO} onPick={(who) => set({ who })} /></>)}
          {at === "targetWho" && (<><p className="ask">Which creatures can be picked?</p>
            <Choices value={a.targetWho} options={[["", "Anyone"], ["enemy", "Enemies"], ["friendly", "Friends"]]} onPick={(targetWho) => set({ targetWho })} /></>)}
          {at === "count" && (<><p className="ask">How many?</p>
            <p className="inline"><select value={a.count} onChange={(e) => set({ count: e.target.value as Answers["count"] })}><option value="exactly">Exactly</option><option value="upto">Up to</option></select>
              <Num label="How many" min={2} value={a.n} onChange={(n) => set({ n: Math.round(n) })} /> creatures</p></>)}
          {at === "range" && (<><p className="ask">How far away can they be?</p>
            {itemRangeFt !== undefined && <label className="inline"><input type="checkbox" className="tick" checked={a.rangeFt === 0} onChange={(e) => set({ rangeFt: e.target.checked ? 0 : 5 })} /> As far as the item reaches ({itemRangeFt} feet)</label>}
            {!(itemRangeFt !== undefined && a.rangeFt === 0) && <p className="inline"><Num label="Feet" min={5} step={5} value={a.rangeFt || 5} onChange={(rangeFt) => set({ rangeFt })} /> feet <span className="muted small">(5 = within reach)</span></p>}</>)}
          {at === "shape" && (<><p className="ask">What shape is the area?</p>
            <Choices value={a.shape} options={[["circle", "Circle", "Aimed at a spot"], ["cone", "Cone", "Spreading out from you"], ["line", "Line", "Straight out from you"]]} onPick={(shape) => set({ shape })} /></>)}
          {at === "place" && (<><p className="ask">Where does it go?</p>
            <Choices value={a.place} options={[["spot", "A spot they pick", "Aimed on the map, within a distance you set"], ["here", "Where they stand", "Centred on them as they use it; it stays there if they move"], ["follow", "On them, moving with them", "Not possible yet"]]} onPick={(place) => set({ place })} />
            {a.place === "follow" && <p className="error">An area that moves with its user isn&apos;t possible yet. For now, make it an effect with an aura, put on yourself.</p>}</>)}
          {at === "areaSize" && (<><p className="ask">How big is it{a.shape === "circle" && a.place === "spot" ? ", and how far away can it be aimed" : ""}?</p>
            <p className="inline"><Num label="Size in feet" min={5} step={5} value={a.areaFt} onChange={(areaFt) => set({ areaFt })} /> feet {a.shape === "circle" ? "radius" : "long"}
              {a.shape === "circle" && a.place === "spot" && <> aimed up to <Num label="Aimed up to, feet" step={5} value={a.rangeFt} onChange={(rangeFt) => set({ rangeFt })} /> feet away</>}</p></>)}
          {at === "lasts" && (<><p className="ask">Does the area stay on the map after this round?</p>
            <Choices value={a.lasts ? "yes" : "no"} options={[["no", "No", "It happens once."], ["yes", "Yes", "It lingers, catching whoever is in it each round (you'll say how long)."]]} onPick={(v) => set({ lasts: v === "yes" })} /></>)}
          {at === "affects" && (<><p className="ask">How does it affect {you ? "you" : "them"}? (pick any)</p>
            <div className="choices">
              {affectsFor(a).map((x) => (
                <label key={x} className={a.affects.includes(x) ? "choice picked" : "choice"}>
                  <input type="checkbox" checked={a.affects.includes(x)} onChange={(e) => set({ affects: AFFECTS.filter((y) => (y === x ? e.target.checked : a.affects.includes(y))) })} />
                  <span><strong>{AFFECT_LABELS[x][0]}</strong><span className="muted small">{AFFECT_LABELS[x][1]}</span></span>
                </label>
              ))}
            </div></>)}
          {at === "damage" && (<><p className="ask">How much damage, and of what type?</p>
            <p className="inline"><input autoFocus className="dice" aria-label="Damage dice" value={a.damage} onChange={(e) => set({ damage: e.target.value })} placeholder="e.g. 1d8 or 2d6+1" />
              <select aria-label="Damage type" value={a.damageType} onChange={(e) => set({ damageType: e.target.value as Answers["damageType"] })}><option value="">no type</option>{DAMAGE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></p></>)}
          {at === "damageSave" && (<><p className="ask">Can those caught make a save against the damage?</p>
            <Choices value={a.damageSave ? "yes" : "no"} options={[["no", "No", "Everyone caught takes it in full."], ["yes", "Yes", "A save for half or none."]]} onPick={(v) => set({ damageSave: v === "yes" })} />
            {a.damageSave && <p className="inline"><select aria-label="Save" value={a.saveAttr} onChange={(e) => set({ saveAttr: e.target.value as Answers["saveAttr"] })}>{ATTRIBUTES.map((x) => <option key={x} value={x}>{cap(x)}</option>)}</select>
              save, DC <Num label="DC" min={1} value={a.saveDc} onChange={(saveDc) => set({ saveDc: Math.round(saveDc) })} />
              <select aria-label="On a success" value={a.saveHalf ? "half" : "none"} onChange={(e) => set({ saveHalf: e.target.value === "half" })}><option value="half">half damage on a success</option><option value="none">no damage on a success</option></select></p>}</>)}
          {at === "toHit" && (<><p className="ask">It needs a successful attack roll. Any bonus to hit?</p>
            <input autoFocus className="dice" aria-label="Bonus to hit" value={a.attackBonus} onChange={(e) => set({ attackBonus: e.target.value })} placeholder="none, or e.g. +2" /></>)}
          {at === "defend" && (<><p className="ask">How much does it raise {you ? "your" : "their"} defense?</p>
            <p className="inline">+<input autoFocus className="dice" aria-label="Defense" value={a.defend} onChange={(e) => set({ defend: e.target.value })} placeholder="e.g. 2" /></p></>)}
          {at === "heal" && (<><p className="ask">How much does it heal?</p>
            <input autoFocus className="dice" aria-label="Healing" value={a.heal} onChange={(e) => set({ heal: e.target.value })} placeholder="e.g. 2d4+2" /></>)}
          {at === "aid" && (<><p className="ask">Which skill, attribute or roll does it help, and by how much?</p>
            <p className="inline"><select aria-label="Helps" value={a.aidTarget} onChange={(e) => set({ aidTarget: e.target.value as ModifierTarget | "" })}><option value="">Pick one…</option>
              {AID_GROUPS.map(([g, opts]) => <optgroup key={g} label={g}>{opts.map(([t, label]) => <option key={t} value={t}>{label}</option>)}</optgroup>)}</select>
              +<input className="dice" aria-label="By" value={a.aid} onChange={(e) => set({ aid: e.target.value })} placeholder="e.g. 1d4" /></p></>)}
          {at === "duration" && (<><p className="ask">How long does it last?</p>
            <p className="inline"><Num label="How long" min={1} value={a.durationAmount} onChange={(n) => set({ durationAmount: Math.round(n) })} />
              <select aria-label="Unit" value={a.durationUnit} onChange={(e) => set({ durationUnit: e.target.value as Answers["durationUnit"] })}>{DURATION_UNITS.filter(Boolean).map((u) => <option key={u} value={u}>{u}{a.durationAmount > 1 && !u.endsWith("rest") ? "s" : ""}</option>)}</select></p></>)}
          {at === "effects" && (<><p className="ask">Which effects does it apply{a.affects.includes("attack") ? (a.who === "area" ? " to everyone caught" : " on a hit") : ""}?</p>
            <div className="choices">
              {effects.map((e) => (
                <label key={e.id} className={a.effects.includes(e.fields.name) ? "choice picked" : "choice"}>
                  <input type="checkbox" checked={a.effects.includes(e.fields.name)} onChange={(ev) => set({ effects: ev.target.checked ? [...a.effects, e.fields.name] : a.effects.filter((n) => n !== e.fields.name) })} />
                  <span><strong>{e.fields.name}</strong><span className="muted small clamp">{e.sentences.join(" ") || "No rules yet."}</span></span>
                </label>
              ))}
            </div>
            <p className="muted small">Each lasts, and is resisted, as the effect says. Change those in the effect itself.</p></>)}
          <p className="actions">
            <button type="button" className="secondary" disabled={i === 0} onClick={() => setAt(qs[i - 1]!)}>Back</button>
            {!last && <button type="button" disabled={!ok} onClick={next}>Next</button>}
            <button type={onSave ? "button" : "submit"} onClick={onSave ? () => allOk && save() : undefined} className={last ? "" : "secondary"} disabled={!allOk || (!onSave && !dirty)} title={allOk ? undefined : "Some answers still need filling in"}>{onSave ? "Done" : "Save action"}</button>
          </p>
        </fieldset>
      </div>
      {!onSave && loaded?.origin === "changed-here" && <p className="mark">Changed in this campaign</p>}
      {!onSave && <p className="actions">
        {loaded?.origin === "changed-here" && <button type="button" className="secondary" onClick={revert} disabled={busy}>Revert to the world&apos;s</button>}
        {loaded && <button type="button" className="danger" onClick={remove} disabled={busy}>Remove</button>}
      </p>}
      {note && <p className={note.error ? "error" : "done"} role="status">{note.text}</p>}
    </Shell>
  );
}
