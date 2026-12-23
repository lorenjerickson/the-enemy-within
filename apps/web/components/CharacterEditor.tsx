"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Character, Creature, CreatureFields, EquipSlot, Gear, Item, OwnFields, OwnKey, Profession, Rank, ScopeRef } from "@wanderlust/contracts";
import { fromEquipment } from "@wanderlust/engine/gear";
import { isDiceFormula } from "@wanderlust/engine/itemTypes";
import { formatSpeed } from "@wanderlust/engine/speed";
import { addCharacter, getCharacter, giveBackCharacter, removeCharacter, saveCharacter } from "../app/characters-actions";
import { useConfirm } from "./Confirm";
import { CREATURE_TYPES } from "../lib/labels";
import { GearPanel } from "./GearPanel";
import { useLive } from "./useLive";

/**
 * A world's or a campaign's character's page (F3a, D17; C1a): its name, the creature it's over, its rank, and each of the creature's
 * fields either from the creature (and following it) or its own; "Use the creature's" gives a field back. What it can
 * do is the server's reading of the saved character. Equipment, effects, actions and pictures show the creature's
 * here; making those its own comes with the inventory (F3b).
 */

type Form = { name: string; creature: string; rank: string | null; own: OwnFields };
/** The fields a character can make its own on this page, in the creature page's order. */
const OWNABLE = ["type", "height", "health", "description", "attributes", "movement"] as const satisfies readonly OwnKey[];
type Ownable = (typeof OWNABLE)[number];
const LABELS: Record<Ownable, string> = { type: "Type", height: "Height", health: "Health dice", description: "Description", attributes: "Attributes", movement: "Speeds" };
const ATTRS = ["might", "intellect", "wisdom", "charisma", "fortitude", "sanity", "agility"] as const;
const MOVES = ["walking", "running", "swimming", "climbing", "crawling", "jumping", "flying"] as const;
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function shown(k: Ownable, f: Partial<CreatureFields>): string {
  const v = f[k];
  if (v === undefined || v === null || v === "") return "(none)";
  if (k === "type") return CREATURE_TYPES[v as CreatureFields["type"]];
  if (k === "height") return `${v} m`;
  if (k === "attributes") return ATTRS.map((a) => `${cap(a)} ${(v as CreatureFields["attributes"])[a]}`).join(", ");
  if (k === "movement") return MOVES.filter((m) => (v as CreatureFields["movement"])[m].value > 0).map((m) => `${cap(m)} ${formatSpeed((v as CreatureFields["movement"])[m])}`).join(", ") || "Can't move";
  return String(v);
}

export function CharacterEditor({ scope, base, url, initial, creatures, ranks, professions, items }: {
  scope: ScopeRef; base: string; url: string; initial: Character | null;
  /** The campaign's creatures (to build it on), ranks and professions (to place it). */
  creatures: Creature[]; ranks: Rank[]; professions: Profession[];
  /** The campaign's items (F3b: the gear's catalogue). */
  items: Item[];
}) {
  const router = useRouter();
  const fresh: Form = { name: "", creature: creatures[0]?.id ?? "", rank: null, own: {} };
  const [loaded, setLoaded] = useState<Character | null>(initial);
  const [form, setForm] = useState<Form>(initial?.fields ?? fresh);
  const [conflict, setConflict] = useState<{ saved: Character; mine: Form } | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, startTransition] = useTransition();
  const confirm = useConfirm();
  const saving = useRef(false);
  const start = (work: () => Promise<void>) =>
    startTransition(async () => {
      saving.current = true;
      try { await work(); } finally { saving.current = false; }
    });

  const creature = creatures.find((c) => c.id === form.creature);
  const creatureName = creature?.fields.name ?? "the creature";
  const has = (k: Ownable) => form.own[k] !== undefined && form.own[k] !== null;
  const own = <K extends Ownable>(k: K, v: CreatureFields[K] | undefined) =>
    setForm((f) => { const next = { ...f.own } as Record<string, unknown>; if (v === undefined) delete next[k]; else next[k] = v; return { ...f, own: next as OwnFields }; });

  const setGear = (g: Gear | undefined) =>
    setForm((f) => { const next = { ...f.own }; if (g === undefined) delete next.gear; else next.gear = g; return { ...f, own: next }; });

  /** What changed since it was loaded: a field given back to the creature is sent as null. */
  const changes = () => {
    if (!loaded) return {};
    const was = loaded.fields;
    const keys = [...new Set([...Object.keys(was.own), ...Object.keys(form.own)])] as OwnKey[];
    const ownChanges = Object.fromEntries(keys.filter((k) => !same(form.own[k], was.own[k])).map((k) => [k, form.own[k] ?? null]));
    return {
      ...(form.name !== was.name ? { name: form.name } : {}),
      ...(form.creature !== was.creature ? { creature: form.creature } : {}),
      ...(form.rank !== was.rank ? { rank: form.rank } : {}),
      ...(Object.keys(ownChanges).length ? { own: ownChanges } : {}),
    };
  };
  const dirty = loaded ? Object.keys(changes()).length > 0 : true;
  const healthBad = has("health") && !isDiceFormula(String(form.own.health));

  useLive(url, scope, (c) => {
    if (saving.current || !loaded || c.ref.id !== loaded.id || c.ref.revision <= loaded.revision) return;
    if (c.removed) return setNote({ text: "This character was removed.", error: true });
    if (dirty) return setNote({ text: "Someone saved a newer version. Your changes are kept; saving will ask which to keep." });
    void getCharacter(scope, loaded.id).then((r) => {
      if (!r.ok) return;
      setLoaded(r.value);
      setForm(r.value.fields);
      setNote({ text: "Updated just now." });
    });
  });

  const save = (over: Character | null = loaded, mine?: Form) =>
    start(async () => {
      setNote(null);
      if (!over) {
        const r = await addCharacter(scope, form);
        if (!r.ok) return setNote({ text: r.message, error: true });
        router.replace(`${base}/characters/${r.value.id}`);
        return;
      }
      if (mine) setForm(mine);
      const wanted = mine ? { name: mine.name, creature: mine.creature, rank: mine.rank, own: Object.fromEntries([...new Set([...Object.keys(over.fields.own), ...Object.keys(mine.own)])].map((k) => [k, mine.own[k as OwnKey] ?? null])) } : changes();
      const r = await saveCharacter(scope, over, wanted);
      if (r.ok) {
        setLoaded(r.value);
        setForm(r.value.fields);
        setConflict(null);
        return setNote({ text: "Saved." });
      }
      if (r.saved) {
        setLoaded(r.saved);
        return setConflict({ saved: r.saved, mine: mine ?? form });
      }
      setNote({ text: r.message, error: true });
    });

  const remove = async () => {
    if (!loaded || !(await confirm({ title: `Remove ${loaded.fields.name}?`, message: "It stays in published versions.", confirm: "Remove", danger: true }))) return;
    start(async () => {
      const r = await removeCharacter(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(`${base}/characters`);
    });
  };

  /** F3d1: in a run, a campaign character's run changes given back. */
  const giveBack = async () => {
    if (!loaded || !(await confirm({ title: `Use the campaign's ${loaded.fields.name}?`, message: "What this run changed on it goes; it reads as the campaign's again.", confirm: "Use the campaign's" }))) return;
    start(async () => {
      const r = await giveBackCharacter(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setLoaded(r.value);
      setForm(r.value.fields);
      setNote({ text: "It's the campaign's again." });
    });
  };

  const professionName = (id: string) => professions.find((p) => p.id === id)?.fields.name ?? "A profession";
  const editor = (k: Ownable) => {
    const f = form.own;
    if (k === "type") return (
      <select aria-label="Type" value={f.type} onChange={(e) => own("type", e.target.value as CreatureFields["type"])}>
        {Object.entries(CREATURE_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    );
    if (k === "height") return <input aria-label="Height in metres" type="number" min={0.05} max={50} step={0.05} value={f.height} onChange={(e) => own("height", Number(e.target.value || 0))} />;
    if (k === "health") return (
      <>
        <input aria-label="Health dice" className="dice" value={f.health} onChange={(e) => own("health", e.target.value.trim())} aria-invalid={healthBad} />
        {healthBad && <span className="error small">Dice, like 2d8+4</span>}
      </>
    );
    if (k === "description") return <textarea aria-label="Description" rows={3} value={f.description} onChange={(e) => own("description", e.target.value)} maxLength={4000} />;
    if (k === "attributes") return (
      <span className="attributes">
        {ATTRS.map((a) => (
          <label key={a}>{cap(a)} <input type="number" min={1} max={20} value={f.attributes![a]}
            onChange={(e) => own("attributes", { ...f.attributes!, [a]: Math.round(Number(e.target.value || 1)) })} /></label>
        ))}
      </span>
    );
    return (
      <span className="speeds">
        {MOVES.map((m) => {
          const s = f.movement![m];
          return (
            <label key={m}>{cap(m)} <input type="number" min={0} step="any" value={s.value}
              onChange={(e) => own("movement", { ...f.movement!, [m]: { ...s, value: Number(e.target.value || 0) } })} /> {s.dist} per {s.per === "s" ? "second" : s.per === "min" ? "minute" : s.per === "h" ? "hour" : "round"}</label>
          );
        })}
      </span>
    );
  };

  if (!creatures.length) return <p className="muted">{scope.runId
    ? "A character is built on a creature, and the campaign version this run plays has none. Update the run (on the Runs tab) to a version that has them."
    : scope.campaignId ? "A character is built on a creature. Add a creature to this campaign or its world first." : "A character is built on a creature. Add one to the world's Bestiary first."}</p>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!healthBad) save(); }}>
      {conflict && (
        <section className="conflict" role="alert">
          <h3>Someone saved this character while you were changing it</h3>
          <div className="both">
            <div><h4>Theirs</h4><p>{conflict.saved.card}</p></div>
            <div><h4>Yours</h4><p>{form.name}: {Object.keys(form.own).length ? `its own ${Object.keys(form.own).map((k) => LABELS[k as Ownable]?.toLowerCase() ?? k).join(", ")}` : `all from ${creatureName}`}</p></div>
          </div>
          <p className="actions">
            <button type="button" onClick={() => save(conflict.saved, conflict.mine)}>Keep mine</button>
            <button type="button" className="secondary" onClick={() => { setForm(conflict.saved.fields); setConflict(null); }}>Keep theirs</button>
          </p>
        </section>
      )}
      <fieldset disabled={busy}>
        <label>Name <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} autoFocus={!initial} /></label>
        <div className="row">
          <label>{scope.campaignId ? "Creature" : "Built on"}
            <select value={form.creature} onChange={(e) => setForm({ ...form, creature: e.target.value })}>
              {creatures.map((c) => <option key={c.id} value={c.id}>{c.fields.name}</option>)}
            </select>
          </label>
          <label>Rank
            <select value={form.rank ?? ""} onChange={(e) => setForm({ ...form, rank: e.target.value || null })}>
              <option value="">No rank</option>
              {professions.map((p) => (
                <optgroup key={p.id} label={p.fields.name}>
                  {ranks.filter((r) => r.fields.profession === p.id).map((r) => <option key={r.id} value={r.id}>{r.fields.name}</option>)}
                </optgroup>
              ))}
              {ranks.filter((r) => !professions.some((p) => p.id === r.fields.profession)).map((r) => <option key={r.id} value={r.id}>{r.fields.name} ({professionName(r.fields.profession)})</option>)}
            </select>
          </label>
        </div>
        <fieldset className="own">
          <legend>What it takes from {creatureName}, and what&apos;s its own</legend>
          {OWNABLE.map((k) => (
            <div key={k} className="own-field">
              <span className="speed-name">{LABELS[k]}</span>
              {has(k) ? (
                <>
                  {editor(k)}
                  <span className="mark">Its own</span>
                  <button type="button" className="secondary" onClick={() => own(k, undefined)}>Use {creatureName}&apos;s</button>
                </>
              ) : (
                <>
                  <span>{shown(k, creature?.fields ?? {})}</span>
                  <span className="muted">From {creatureName}</span>
                  <button type="button" className="secondary" onClick={() => own(k, structuredClone(creature?.fields[k]) as never)}>Change for this character</button>
                </>
              )}
            </div>
          ))}
          <p className="muted small">Its portrait, tokens, effects and actions are {creatureName}&apos;s.</p>
        </fieldset>
        <GearPanel gear={form.own.gear ?? fromEquipment(creature?.fields.equipment ?? {})} own={!!form.own.gear} creatureName={creatureName}
          slots={Object.keys(creature?.fields.equipment ?? {}) as EquipSlot[]} items={items} onChange={setGear} />
        {loaded && (
          <section className="abilities">
            <h3>What it can do</h3>
            {dirty && <p className="muted small">As last saved. Save to see your changes here.</p>}
            <p>{loaded.card}</p>
            <dl>
              {[...loaded.abilities.attributes, ...loaded.abilities.speeds].map((a) => (
                <div key={a.name}><dt>{a.name}</dt><dd>{a.value}{a.from.length > 0 && <span className="muted"> ({a.from.join("; ")})</span>}</dd></div>
              ))}
            </dl>
            <h4>Actions</h4>
            <ul>{loaded.abilities.actions.map((a, i) => <li key={i}>{a.name} <span className="muted">from {a.from.join(", ")}</span></li>)}</ul>
            {loaded.abilities.effects.length > 0 && (
              <>
                <h4>Effects it always has</h4>
                <ul>{loaded.abilities.effects.map((a, i) => <li key={i}>{a.name} <span className="muted">from {a.from.join(", ")}</span></li>)}</ul>
              </>
            )}
          </section>
        )}
        <p className="actions">
          <button type="submit" disabled={!dirty || healthBad}>Save</button>
          {loaded && !scope.runId && <button type="button" className="danger" onClick={remove}>Remove</button>}
          {loaded && scope.runId && loaded.origin === "changed-here" && <button type="button" className="secondary" onClick={giveBack}>Use the campaign&apos;s</button>}
        </p>
      </fieldset>
      {note && <p className={note.error ? "error" : "done"} role="status">{note.text}</p>}
    </form>
  );
}
