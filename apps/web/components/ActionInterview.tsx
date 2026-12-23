"use client";
import { useMemo, useState, useTransition } from "react";
import { Button, Chip, Input, Select, Textarea } from "@wanderlust/ui";
import { useRouter } from "next/navigation";
import type { Action, ActionFields, Effect as SavedEffect, ScopeRef } from "@wanderlust/contracts";
import { actionCard } from "@wanderlust/engine/actionCard";
import { AFFECTS, affectsFor, answerLine, answersFromAction, fieldsFromAnswers, questions, type Affect, type ActionType, type Answers, type Question } from "@wanderlust/engine/actionInterview";
import { useSystem } from "./System";
import { effectFromFields } from "@wanderlust/engine/effectGrammar";
import { isDiceFormula, isModifierFormula } from "@wanderlust/engine/itemTypes";
import type { ModifierTarget } from "@wanderlust/engine/modifiers";
import { useSystemLists } from "./SystemLists";
import { addAction, removeAction, revertAction, saveAction } from "../app/actions-actions";
import { useConfirm } from "./Confirm";

// What Aid can raise: attributes, skills, rolls, and to-hit or damage (health and defense have their own questions).
const aidGroups = (groups: [string, [string, string][]][]) => groups.filter(([g]) => g !== "Movement").map(([g, opts]) => [g, opts.filter(([t]) => t !== "health" && t !== "defense")] as const);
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

/** A choice in the interview: a bordered row with its radio or tick; picked, in amber. */
const CHOICE = "flex cursor-pointer items-start gap-2.5 rounded-[8px] border border-line-subtle bg-surface-1 p-3 hover:border-line";
const CHOICE_ON = "flex cursor-pointer items-start gap-2.5 rounded-[8px] border border-amber bg-amber-tint p-3";
function Choices<T extends string>({ value, options, onPick }: { value: T; options: [T, string, string?][]; onPick: (v: T) => void }) {
  return (
    <div className="grid gap-2 md:grid-cols-2">
      {options.map(([v, label, about]) => (
        <label key={v} className={value === v ? CHOICE_ON : CHOICE}>
          <input type="radio" checked={value === v} onChange={() => onPick(v)} />
          <span className="flex flex-col gap-0.5"><strong className="text-label">{label}</strong>{about && <span className="text-small text-fg-secondary">{about}</span>}</span>
        </label>
      ))}
    </div>
  );
}
const Num = ({ value, onChange, min = 0, step = 1, label }: { value: number; onChange: (n: number) => void; min?: number; step?: number; label: string }) => (
  <Input type="number" className="w-24!" aria-label={label} min={min} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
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
  // V3b: damage types, durations and what Aid can raise come from the world's system.
  const lists = useSystemLists();
  const { attributes } = useSystem();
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
    <Shell className="flex flex-col gap-4" aria-busy={busy} {...(onSave ? { role: "group", "aria-label": "Action" } : {})} onSubmit={(e: React.FormEvent) => { e.preventDefault(); if (allOk) save(); }}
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
      <section className="flex flex-col gap-1 rounded-[8px] border border-line-subtle bg-surface-1 p-4" aria-live="polite">
        <span className="text-caption uppercase tracking-wide text-fg-secondary">The card reads</span>
        <strong className="text-title">{a.name || "This action"}</strong>
        <p className="m-0 text-body">{read(fields)}</p>
      </section>
      <div className="grid gap-5 md:grid-cols-[minmax(200px,260px)_1fr]">
        <ol className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Answers so far">
          {qs.map((q) => seen.has(q) && (
            <li key={q}>
              <button type="button" aria-current={q === at ? "step" : undefined} onClick={() => setAt(q)}
                className={`flex w-full cursor-pointer flex-col items-start gap-0.5 rounded-[6px] border-0 border-l-2 px-3 py-2 text-left ${q === at ? "border-amber bg-surface-2 text-fg" : "border-transparent bg-transparent text-fg-secondary hover:bg-surface-1"}`}>
                <span className="text-small text-fg-secondary">{answerLine(q, a)[0]}</span><span className="text-small">{answerLine(q, a)[1]}</span>
              </button>
            </li>
          ))}
        </ol>
        <fieldset disabled={busy} className="m-0 flex min-w-0 flex-col gap-3 rounded-[8px] border border-line-subtle p-4" data-question={at} data-bad={ok ? undefined : ""}>
          <p className="text-small text-fg-secondary">Question {i + 1} of {qs.length}</p>
          {at === "name" && (<>
            <label className="flex flex-col gap-1.5 text-label">What&apos;s it called, and what is it, in your words?
              <Input autoFocus value={a.name} onChange={(e) => set({ name: e.target.value })} placeholder="Name (e.g. Circle of Flames)" maxLength={120} /></label>
            <Textarea rows={3} value={a.description} onChange={(e) => set({ description: e.target.value })} placeholder="Description (optional): how it looks and feels" maxLength={4000} />
          </>)}
          {at === "type" && (<>
            <p className="m-0 text-label text-fg">What kind of action is it, and how long does it take?</p>
            <Choices value={a.type} options={TYPES} onPick={(type) => set({ type })} />
            <p className="m-0 flex flex-wrap items-center gap-2">Takes <Num label="Seconds" min={0} value={a.seconds} onChange={(seconds) => set({ seconds: Math.round(seconds) })} /> seconds of the six-second round <span className="text-small text-fg-secondary">(most attacks take 2; quick things 1)</span></p>
          </>)}
          {at === "who" && (<><p className="m-0 text-label text-fg">Who does it apply to?</p><Choices value={a.who} options={WHO} onPick={(who) => set({ who })} /></>)}
          {at === "targetWho" && (<><p className="m-0 text-label text-fg">Which creatures can be picked?</p>
            <Choices value={a.targetWho} options={[["", "Anyone"], ["enemy", "Enemies"], ["friendly", "Friends"]]} onPick={(targetWho) => set({ targetWho })} /></>)}
          {at === "count" && (<><p className="m-0 text-label text-fg">How many?</p>
            <p className="m-0 flex flex-wrap items-center gap-2"><Select className="w-auto!" value={a.count} onChange={(e) => set({ count: e.target.value as Answers["count"] })}><option value="exactly">Exactly</option><option value="upto">Up to</option></Select>
              <Num label="How many" min={2} value={a.n} onChange={(n) => set({ n: Math.round(n) })} /> creatures</p></>)}
          {at === "range" && (<><p className="m-0 text-label text-fg">How far away can they be?</p>
            {itemRangeFt !== undefined && <label className="flex items-center gap-2"><input type="checkbox" className="tick" checked={a.rangeFt === 0} onChange={(e) => set({ rangeFt: e.target.checked ? 0 : 5 })} /> As far as the item reaches ({itemRangeFt} feet)</label>}
            {!(itemRangeFt !== undefined && a.rangeFt === 0) && <p className="m-0 flex flex-wrap items-center gap-2"><Num label="Feet" min={5} step={5} value={a.rangeFt || 5} onChange={(rangeFt) => set({ rangeFt })} /> feet <span className="text-small text-fg-secondary">(5 = within reach)</span></p>}</>)}
          {at === "shape" && (<><p className="m-0 text-label text-fg">What shape is the area?</p>
            <Choices value={a.shape} options={[["circle", "Circle", "Aimed at a spot"], ["cone", "Cone", "Spreading out from you"], ["line", "Line", "Straight out from you"]]} onPick={(shape) => set({ shape })} /></>)}
          {at === "place" && (<><p className="m-0 text-label text-fg">Where does it go?</p>
            <Choices value={a.place} options={[["spot", "A spot they pick", "Aimed on the map, within a distance you set"], ["here", "Where they stand", "Centred on them as they use it; it stays there if they move"], ["follow", "On them, moving with them", "Not possible yet"]]} onPick={(place) => set({ place })} />
            {a.place === "follow" && <p className="m-0 text-small text-danger">An area that moves with its user isn&apos;t possible yet. For now, make it an effect with an aura, put on yourself.</p>}</>)}
          {at === "areaSize" && (<><p className="m-0 text-label text-fg">How big is it{a.shape === "circle" && a.place === "spot" ? ", and how far away can it be aimed" : ""}?</p>
            <p className="m-0 flex flex-wrap items-center gap-2"><Num label="Size in feet" min={5} step={5} value={a.areaFt} onChange={(areaFt) => set({ areaFt })} /> feet {a.shape === "circle" ? "radius" : "long"}
              {a.shape === "circle" && a.place === "spot" && <> aimed up to <Num label="Aimed up to, feet" step={5} value={a.rangeFt} onChange={(rangeFt) => set({ rangeFt })} /> feet away</>}</p></>)}
          {at === "lasts" && (<><p className="m-0 text-label text-fg">Does the area stay on the map after this round?</p>
            <Choices value={a.lasts ? "yes" : "no"} options={[["no", "No", "It happens once."], ["yes", "Yes", "It lingers, catching whoever is in it each round (you'll say how long)."]]} onPick={(v) => set({ lasts: v === "yes" })} /></>)}
          {at === "affects" && (<><p className="m-0 text-label text-fg">How does it affect {you ? "you" : "them"}? (pick any)</p>
            <div className="grid gap-2 md:grid-cols-2">
              {affectsFor(a).map((x) => (
                <label key={x} className={a.affects.includes(x) ? CHOICE_ON : CHOICE}>
                  <input type="checkbox" checked={a.affects.includes(x)} onChange={(e) => set({ affects: AFFECTS.filter((y) => (y === x ? e.target.checked : a.affects.includes(y))) })} />
                  <span className="flex flex-col gap-0.5"><strong className="text-label">{AFFECT_LABELS[x][0]}</strong><span className="text-small text-fg-secondary">{AFFECT_LABELS[x][1]}</span></span>
                </label>
              ))}
            </div></>)}
          {at === "damage" && (<><p className="m-0 text-label text-fg">How much damage, and of what type?</p>
            <p className="m-0 flex flex-wrap items-center gap-2"><Input autoFocus className="w-32!" aria-label="Damage dice" value={a.damage} onChange={(e) => set({ damage: e.target.value })} placeholder="e.g. 1d8 or 2d6+1" />
              <Select className="w-auto!" aria-label="Damage type" value={a.damageType} onChange={(e) => set({ damageType: e.target.value as Answers["damageType"] })}><option value="">no type</option>{lists.damageTypes.map((t) => <option key={t} value={t}>{t}</option>)}</Select></p></>)}
          {at === "damageSave" && (<><p className="m-0 text-label text-fg">Can those caught make a save against the damage?</p>
            <Choices value={a.damageSave ? "yes" : "no"} options={[["no", "No", "Everyone caught takes it in full."], ["yes", "Yes", "A save for half or none."]]} onPick={(v) => set({ damageSave: v === "yes" })} />
            {a.damageSave && <p className="m-0 flex flex-wrap items-center gap-2"><Select className="w-auto!" aria-label="Save" value={a.saveAttr} onChange={(e) => set({ saveAttr: e.target.value as Answers["saveAttr"] })}>{attributes.map((x) => <option key={x} value={x}>{cap(x)}</option>)}</Select>
              save, DC <Num label="DC" min={1} value={a.saveDc} onChange={(saveDc) => set({ saveDc: Math.round(saveDc) })} />
              <Select className="w-auto!" aria-label="On a success" value={a.saveHalf ? "half" : "none"} onChange={(e) => set({ saveHalf: e.target.value === "half" })}><option value="half">half damage on a success</option><option value="none">no damage on a success</option></Select></p>}</>)}
          {at === "toHit" && (<><p className="m-0 text-label text-fg">It needs a successful attack roll. Any bonus to hit?</p>
            <Input autoFocus className="w-32!" aria-label="Bonus to hit" value={a.attackBonus} onChange={(e) => set({ attackBonus: e.target.value })} placeholder="none, or e.g. +2" /></>)}
          {at === "defend" && (<><p className="m-0 text-label text-fg">How much does it raise {you ? "your" : "their"} defense?</p>
            <p className="m-0 flex flex-wrap items-center gap-2">+<Input autoFocus className="w-32!" aria-label="Defense" value={a.defend} onChange={(e) => set({ defend: e.target.value })} placeholder="e.g. 2" /></p></>)}
          {at === "heal" && (<><p className="m-0 text-label text-fg">How much does it heal?</p>
            <Input autoFocus className="w-32!" aria-label="Healing" value={a.heal} onChange={(e) => set({ heal: e.target.value })} placeholder="e.g. 2d4+2" /></>)}
          {at === "aid" && (<><p className="m-0 text-label text-fg">Which skill, attribute or roll does it help, and by how much?</p>
            <p className="m-0 flex flex-wrap items-center gap-2"><Select className="w-auto!" aria-label="Helps" value={a.aidTarget} onChange={(e) => set({ aidTarget: e.target.value as ModifierTarget | "" })}><option value="">Pick one…</option>
              {aidGroups(lists.modifierTargets).map(([g, opts]) => <optgroup key={g} label={g}>{opts.map(([t, label]) => <option key={t} value={t}>{label}</option>)}</optgroup>)}</Select>
              +<Input className="w-32!" aria-label="By" value={a.aid} onChange={(e) => set({ aid: e.target.value })} placeholder="e.g. 1d4" /></p></>)}
          {at === "duration" && (<><p className="m-0 text-label text-fg">How long does it last?</p>
            <p className="m-0 flex flex-wrap items-center gap-2"><Num label="How long" min={1} value={a.durationAmount} onChange={(n) => set({ durationAmount: Math.round(n) })} />
              <Select className="w-auto!" aria-label="Unit" value={a.durationUnit} onChange={(e) => set({ durationUnit: e.target.value as Answers["durationUnit"] })}>{lists.durations.map((u) => <option key={u} value={u}>{u}{a.durationAmount > 1 && !u.endsWith("rest") ? "s" : ""}</option>)}</Select></p></>)}
          {at === "effects" && (<><p className="m-0 text-label text-fg">Which effects does it apply{a.affects.includes("attack") ? (a.who === "area" ? " to everyone caught" : " on a hit") : ""}?</p>
            <div className="grid gap-2 md:grid-cols-2">
              {effects.map((e) => (
                <label key={e.id} className={a.effects.includes(e.fields.name) ? CHOICE_ON : CHOICE}>
                  <input type="checkbox" checked={a.effects.includes(e.fields.name)} onChange={(ev) => set({ effects: ev.target.checked ? [...a.effects, e.fields.name] : a.effects.filter((n) => n !== e.fields.name) })} />
                  <span className="flex min-w-0 flex-col gap-0.5"><strong className="text-label">{e.fields.name}</strong><span className="line-clamp-2 text-small text-fg-secondary">{e.sentences.join(" ") || "No rules yet."}</span></span>
                </label>
              ))}
            </div>
            <p className="text-small text-fg-secondary">Each lasts, and is resisted, as the effect says. Change those in the effect itself.</p></>)}
          <p className="m-0 flex flex-wrap items-center justify-end gap-2 border-t border-line-subtle pt-3">
            <Button disabled={i === 0} onClick={() => setAt(qs[i - 1]!)}>Back</Button>
            {!last && <Button kind="primary" disabled={!ok} onClick={next}>Next</Button>}
            <Button type={onSave ? "button" : "submit"} onClick={onSave ? () => allOk && save() : undefined} kind={last ? "primary" : "secondary"} disabled={!allOk || (!onSave && !dirty)} title={allOk ? undefined : "Some answers still need filling in"}>{onSave ? "Done" : "Save action"}</Button>
          </p>
        </fieldset>
      </div>
      {!onSave && (loaded || note) && (
        <p className="m-0 flex flex-wrap items-center gap-2">
          {loaded?.origin === "changed-here" && <Chip tone="amber">Changed in this campaign</Chip>}
          {note && <span className={note.error ? "text-small text-danger" : "text-small text-success"} role="status">{note.text}</span>}
          <span className="ml-auto flex gap-2">
            {loaded?.origin === "changed-here" && <Button onClick={revert} disabled={busy}>Revert to the world&apos;s</Button>}
            {loaded && <Button kind="danger" onClick={remove} disabled={busy}>Remove</Button>}
          </span>
        </p>
      )}
      {onSave && note && <p className={note.error ? "m-0 text-small text-danger" : "m-0 text-small text-success"} role="status">{note.text}</p>}
    </Shell>
  );
}
