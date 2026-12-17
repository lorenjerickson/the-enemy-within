"use client";
import { useState } from "react";
import { Button, Chip, Field, Input, Section, Select } from "@wanderlust/ui";
import { NO_GEAR, type Action, type ActionFields, type Effect, type EffectFields, type EquipSlot, type ItemAction, type ItemEffect, type ItemFields, type ScopeRef } from "@wanderlust/contracts";
import { isTuned, tune, tunablesOf, type Tunable } from "@wanderlust/engine/effectCopy";
import { render } from "@wanderlust/engine/effectGrammar";
import { itemActionCard } from "@wanderlust/engine/itemCard";
import { ActionInterview } from "./ActionInterview";

/**
 * F2c: the rest of an item's page. Its gear, by type as in the frozen app; the effects it grants while equipped, each
 * its own copy, tuned in place (only what a copy may change); and its actions, each its own copy, taken from the
 * Actions tab or written here with the interview.
 */

const SLOTS: EquipSlot[] = ["head", "neck", "shoulders", "back", "chest", "arms", "hands", "off hand", "main hand", "legs", "feet", "waist", "finger", "container"];
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const sentences = (e: EffectFields) => e.rules.map((r) => { try { return render(r); } catch { return "(a rule that no longer reads)"; } }).join(" ");
type Set = <K extends keyof ItemFields>(k: K, v: ItemFields[K]) => void;

export function GearFields({ form, set }: { form: ItemFields; set: Set }) {
  const g = { ...NO_GEAR, ...form };
  const num = (v: string) => (v === "" ? null : Math.round(Number(v)));
  const tick = "flex items-center gap-2 text-body text-fg";
  return (
    <div className="flex flex-col gap-4" role="group" aria-label="Gear">
      <div className="grid gap-4 md:grid-cols-4">
        <Field id="gear-durability" label="Durability (1–100)"><Input type="number" min={1} max={100} value={g.durability} onChange={(e) => set("durability", num(e.target.value) ?? 100)} /></Field>
        <Field id="gear-hands" label="Held in">
          <Select value={g.hands} onChange={(e) => set("hands", Number(e.target.value))}>
            <option value={0}>No hands</option><option value={1}>One hand</option><option value={2}>Two hands</option>
          </Select>
        </Field>
        {form.type === "armor" && <Field id="gear-defense" label="Defense dice"><Input value={g.defense} onChange={(e) => set("defense", e.target.value.trim())} placeholder="e.g. 1d4" /></Field>}
        {form.type === "container" && <Field id="gear-capacity" label="Capacity (items or stacks)"><Input type="number" min={1} value={g.capacity ?? ""} onChange={(e) => set("capacity", num(e.target.value))} /></Field>}
        {form.type === "container" && (
          <Field id="gear-size" label="Size (holds only smaller containers)">
            <Select value={g.size ?? "medium"} onChange={(e) => set("size", e.target.value as "small" | "medium" | "large")}>
              <option value="small">Small, like a pouch</option><option value="medium">Medium, like a belt</option><option value="large">Large, like a backpack</option>
            </Select>
          </Field>
        )}
      </div>
      {form.type === "weapon" && (
        <div className="grid gap-4 md:grid-cols-4">
          <Field id="gear-damage" label="Damage dice"><Input value={g.damage} onChange={(e) => set("damage", e.target.value.trim())} placeholder="e.g. 2d6" /></Field>
          <Field id="gear-attack" label="To-hit"><Input value={g.attack} onChange={(e) => set("attack", e.target.value.trim())} placeholder="e.g. +1 or 1d4" /></Field>
          <Field id="gear-range" label="Range in feet (5: melee reach)"><Input type="number" min={5} step={5} value={g.rangeFt} onChange={(e) => set("rangeFt", num(e.target.value) ?? 5)} /></Field>
        </div>
      )}
      <div className="flex items-end gap-4">
        <label className={tick}><input type="checkbox" className="accent-amber" checked={g.stackable} onChange={(e) => set("stackable", e.target.checked)} /> Stackable</label>
        {g.stackable && <Field id="gear-stack" label="Max stack"><Input type="number" min={2} value={g.maxStack ?? ""} onChange={(e) => set("maxStack", num(e.target.value))} className="w-28" /></Field>}
      </div>
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-label text-fg-secondary">Equipment slots (none: it can&apos;t be equipped)</legend>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-7">
          {SLOTS.map((s) => (
            <label key={s} className={tick}><input type="checkbox" className="accent-amber" checked={g.slots.includes(s)}
              onChange={(e) => set("slots", e.target.checked ? [...g.slots, s] : g.slots.filter((x) => x !== s))} /> {cap(s)}</label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

/** The tunables of one copy, filled in from it, each checked as it's typed. */
function Tune({ copy, onChange }: { copy: EffectFields; onChange: (next: EffectFields) => void }) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<Record<string, string>>({});
  const change = (t: Tunable, raw: string) => {
    setDraft((d) => ({ ...d, [t.path]: raw }));
    try {
      onChange(tune(copy, { [t.path]: t.kind === "number" ? Number(raw) : raw }));
      setProblem(({ [t.path]: _, ...rest }) => rest);
    } catch (e) {
      setProblem((p) => ({ ...p, [t.path]: (e as Error).message }));
    }
  };
  return (
    <div className="tune">
      {tunablesOf(copy).map((t) => (
        <label key={t.path}>
          <span className="muted small">{t.label}</span>
          <input value={problem[t.path] ? draft[t.path] ?? "" : String(t.value)} onChange={(e) => change(t, e.target.value)} type={t.kind === "number" ? "number" : "text"} min={t.min} max={t.max}
            aria-invalid={!!problem[t.path]} />
          {problem[t.path] && <span className="error small">{problem[t.path]}</span>}
        </label>
      ))}
    </div>
  );
}

export function EffectsWhileEquipped({ form, set, effects }: { form: ItemFields; set: Set; effects: Effect[] }) {
  return <CopiedEffects title="Effects while equipped" list={form.effects ?? []} onChange={(l) => set("effects", l as ItemEffect[])} effects={effects} owner="item" />;
}

/** A held copy: a row of name, what it does and its buttons (U3b: U1's fields and buttons). */
const COPY_LIST = "m-0 flex list-none flex-col gap-2 p-0";
const COPY = "flex flex-col gap-1.5 rounded-[8px] border border-line-subtle bg-surface-1 p-3";

type EffectCopyLike = { from: string; effect: EffectFields; whenUnequipped?: ItemEffect["whenUnequipped"] };

/** Effects an item or a creature holds as its own copies (F2c, F2d): Tune, Put back, take it off; an item's say what happens when it's taken off. */
export function CopiedEffects({ title, list, onChange, effects, owner }: { title: string; list: EffectCopyLike[]; onChange: (l: EffectCopyLike[]) => void; effects: Effect[]; owner: "item" | "creature" }) {
  const library = new Map(effects.map((e) => [e.fields.name, e.fields]));
  const [open, setOpen] = useState<number | null>(null);
  const put = (i: number, next: EffectCopyLike | null) => onChange(next ? list.map((x, j) => (j === i ? next : x)) : list.filter((_, j) => j !== i));
  return (
    <Section title={title}>
      {list.length ? (
        <ul className={COPY_LIST}>
          {list.map((ie, i) => {
            const from = library.get(ie.from);
            const tuned = from ? isTuned(ie.effect, from) : false;
            return (
              <li key={i} className={COPY}>
                <span className="flex flex-wrap items-center gap-2"><strong className="text-label">{ie.effect.name}</strong>{tuned && <Chip tone="amber">Tuned</Chip>}{ie.from && ie.from !== ie.effect.name && <span className="text-small text-fg-secondary">from {ie.from}</span>}</span>
                <span className="text-small text-fg-secondary">{sentences(ie.effect) || ie.effect.description || "No rules."}</span>
                {ie.whenUnequipped && <span className="flex flex-wrap items-center gap-2 text-small">When the item is taken off, it
                  <Select aria-label="When the item is taken off" className="w-auto!" value={ie.whenUnequipped} onChange={(e) => put(i, { ...ie, whenUnequipped: e.target.value as ItemEffect["whenUnequipped"] })}>
                    <option value="ends">ends</option><option value="runs">runs out its time</option>
                  </Select>
                </span>}
                {open === i && <Tune copy={ie.effect} onChange={(effect) => put(i, { ...ie, effect })} />}
                <span className="flex flex-wrap gap-2">
                  <Button onClick={() => setOpen(open === i ? null : i)}>{open === i ? "Done tuning" : "Tune"}</Button>
                  {tuned && from && <Button onClick={() => put(i, { ...ie, effect: from })}>Put back</Button>}
                  <Button kind="ghost" onClick={() => put(i, null)}>{`Take off the ${owner}`}</Button>
                </span>
              </li>
            );
          })}
        </ul>
      ) : <span className="text-small text-fg-secondary">None.</span>}
      <div className="w-full md:max-w-xs"><Select aria-label="Add an effect" value="" onChange={(e) => { const f = library.get(e.target.value); if (f) onChange([...list, { from: f.name, effect: f, ...(owner === "item" ? { whenUnequipped: "ends" as const } : {}) }]); }}>
        <option value="">Add an effect…</option>
        {effects.map((e) => <option key={e.id} value={e.fields.name}>{e.fields.name}</option>)}
      </Select></div>
    </Section>
  );
}

export function ItemActions({ form, set, effects, actions, scope, base }: { form: ItemFields; set: Set; effects: Effect[]; actions: Action[]; scope: ScopeRef; base: string }) {
  return <CopiedActions list={form.actions ?? []} onChange={(l) => set("actions", l)} effects={effects} actions={actions} scope={scope} base={base}
    owner="item" reach={form.type === "weapon" ? form.rangeFt ?? 5 : 5} />;
}

/** Actions an item or a creature holds as its own copies (F2c, F2d): from the Actions tab, or written here with the interview. */
export function CopiedActions({ list, onChange, effects, actions, scope, base, owner, reach }: {
  list: ItemAction[]; onChange: (l: ItemAction[]) => void; effects: Effect[]; actions: Action[]; scope: ScopeRef; base: string;
  owner: "item" | "creature" | "rank"; /** An item's reach, offered to its actions ("as far as the item reaches"); a creature's actions have their own. */ reach?: number;
}) {
  const set = (_: "actions", l: ItemAction[]) => onChange(l);
  const library = new Map(effects.map((e) => [e.fields.name, e.fields]));
  const [editing, setEditing] = useState<number | "new" | null>(null);
  /** Copies of the effects an action names: the ones it already carries, else the library's now. */
  const copiesFor = (a: ActionFields, had: ItemAction["effects"] = []) =>
    a.effects.flatMap((n) => { const kept = had.find((c) => c.effect.name === n.name); const f = library.get(n.name); return kept ? [kept] : f ? [{ from: f.name, effect: f }] : []; });
  const done = (fields: ActionFields) => {
    const i = editing;
    const next = { from: i === "new" || i === null ? "" : list[i]!.from, action: fields, effects: copiesFor(fields, i === "new" || i === null ? [] : list[i]!.effects) };
    set("actions", i === "new" || i === null ? [...list, next] : list.map((x, j) => (j === i ? next : x)));
    setEditing(null);
  };
  /** The interview's effects to pick: the action's own copies, then the library's not shadowed by them. */
  const choices = (ia?: ItemAction): Effect[] => {
    const own = (ia?.effects ?? []).map((c, k) => ({ id: `copy-${k}`, fields: c.effect, revision: 0, origin: "world" as const, sentences: [sentences(c.effect)] }));
    return [...own, ...effects.filter((e) => !own.some((o) => o.fields.name === e.fields.name))];
  };
  const card = (ia: ItemAction) => { try { return itemActionCard(ia as never, reach ?? 5); } catch { return "(this action no longer reads)"; } };
  const editingAction = editing === null ? null : editing === "new" ? undefined : list[editing];
  return (
    <Section title="Actions">
      {list.length ? (
        <ul className={COPY_LIST}>
          {list.map((ia, i) => (
            <li key={i} className={COPY}>
              <span className="flex flex-wrap items-center gap-2"><strong className="text-label">{ia.action.name}</strong>{ia.from && ia.from !== ia.action.name && <span className="text-small text-fg-secondary">from {ia.from}</span>}</span>
              <span className="text-small text-fg-secondary">{card(ia)}</span>
              <span className="flex flex-wrap gap-2">
                <Button onClick={() => setEditing(i)}>Edit</Button>
                <Button kind="ghost" onClick={() => set("actions", list.filter((_, j) => j !== i))}>{`Take off the ${owner}`}</Button>
              </span>
            </li>
          ))}
        </ul>
      ) : <span className="text-small text-fg-secondary">None.</span>}
      {editing === null ? (
        <span className="flex flex-wrap items-center gap-2">
          <div className="w-full md:max-w-xs"><Select aria-label="Add from the Actions tab" value="" onChange={(e) => { const a = actions.find((x) => x.id === e.target.value); if (a) set("actions", [...list, { from: a.fields.name, action: a.fields, effects: copiesFor(a.fields) }]); }}>
            <option value="">Add from the Actions tab…</option>
            {actions.map((a) => <option key={a.id} value={a.id}>{a.fields.name}</option>)}
          </Select></div>
          <Button icon="plus" onClick={() => setEditing("new")}>Write a new action</Button>
        </span>
      ) : (
        <div className="flex flex-col gap-3 rounded-[8px] border border-line-subtle p-4">
          <ActionInterview key={String(editing)} scope={scope} base={base} effects={choices(editingAction ?? undefined)} itemRangeFt={owner === "item" ? reach : undefined} onSave={done}
            initial={editingAction ? { id: "00000000-0000-7000-8000-000000000000", fields: editingAction.action, revision: 0, origin: "world", card: "" } : null} />
          <span><Button kind="ghost" onClick={() => setEditing(null)}>Cancel</Button></span>
        </div>
      )}
    </Section>
  );
}
