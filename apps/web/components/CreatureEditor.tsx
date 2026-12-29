"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { alphabetical, NEW_CREATURE, type Action, type Character, type Creature, type CreatureFields, type Effect, type EquipSlot, type Item, type MediaAsset, type Gear, type Profession, type Rank, type ScopeRef } from "@wanderlust/contracts";
import { creatureLine } from "@wanderlust/engine/creatureCard";
import { isDiceFormula } from "@wanderlust/engine/itemTypes";
import { formatSpeed } from "@wanderlust/engine/speed";
import { addCreature, getCreature, removeCreature, revertCreature, saveCreature } from "../app/creatures-actions";
import { addCharacter, giveBackCharacter, removeCharacter, saveCharacter } from "../app/characters-actions";
import { uploadFile } from "../lib/upload";
import { useConfirm } from "./Confirm";
import { CopiedActions, CopiedEffects } from "./ItemGear";
import { useLive } from "./useLive";
import { GearPanel } from "./GearPanel";
import { fromEquipment } from "@wanderlust/engine/gear";
import { CREATURE_TYPES } from "../lib/labels";
import { Button, Chip, Field, Input, Section, Select, TabbedEditor, Textarea } from "@wanderlust/ui";

/**
 * A creature's page (F2d): the frozen app's stat block, its portrait and map tokens, the slots it has and the item in
 * each, and its own copies of the effects it always has and its actions. Saved with the revision it was loaded at; a
 * save someone made meanwhile shows both values to choose between, as an item's page does.
 *
 * C1a rework (Loren, 2026-12-23: "WHY DOESN'T THE CHARACTER PAGE LOOK EXACTLY LIKE THE CREATURE PAGE"): with
 * `character`, the same page is a character's, filled in from the creature it starts from; every value is its own.
 */
export type CharacterMode = {
  /** The character, or null for a new one. */
  initial: Character | null;
  /** The creature it starts (or started) from: its name, and for a new one its values. */
  from: { id: string; name: string; fields?: CreatureFields };
  ranks: Rank[]; professions: Profession[];
};
const asCreature = (c: Character): Creature => ({ id: c.id, revision: c.revision, origin: c.origin, card: c.card, fields: { ...c.sheet, name: c.fields.name } });
const ownOf = (f: Partial<CreatureFields>) => { const { name: _n, playable: _p, ...own } = f; return own; };
/** Its gear after its slots changed: a slot keeps what it carries while it holds the same item. */
const regear = (old: Gear, eq: CreatureFields["equipment"]): Gear =>
  Object.fromEntries(Object.entries(eq).map(([slot, id]) => {
    const was = old[slot as EquipSlot];
    return [slot, was && was.item === id ? was : id ? { item: id, count: 1, contents: [] } : null];
  })) as Gear;

type Key = keyof CreatureFields;
const KEYS: Key[] = ["name", "type", "description", "height", "health", "attributes", "movement", "image", "tokenOverhead", "tokenSide", "equipment", "effects", "actions", "playable"];
const LABELS: Record<Key, string> = {
  name: "Name", type: "Type", description: "Description", height: "Height", health: "Health dice", attributes: "Attributes", movement: "Speeds",
  image: "Portrait", tokenOverhead: "Overhead token", tokenSide: "Side-on token", equipment: "Equipment", effects: "Effects it always has", actions: "Actions", playable: "Players can start as this",
};
const ATTRS = ["might", "intellect", "wisdom", "charisma", "fortitude", "sanity", "agility"] as const;
const MOVES = ["walking", "running", "swimming", "climbing", "crawling", "jumping", "flying"] as const;
const SLOTS: EquipSlot[] = ["head", "neck", "shoulders", "back", "chest", "arms", "hands", "off hand", "main hand", "legs", "feet", "waist", "finger", "container"];
const PICTURES = [["image", "Portrait", "portrait"], ["tokenOverhead", "Overhead token", "token"], ["tokenSide", "Side-on token", "token"]] as const;
type Picture = (typeof PICTURES)[number][0];
/** The editor's tabs (U3, Q6; Figma Edit creature) and the fields each holds. */
const TABS: [string, Key[]][] = [
  ["description", ["name", "type", "description", "height", "health", "movement", "playable"]],
  ["attributes", ["attributes", "effects", "actions"]],
  ["equipment", ["equipment"]],
  ["artwork", ["image", "tokenOverhead", "tokenSide"]],
];
/** A profession's ranks in their order: each after the ranks it follows. */
const rankOrder = (ranks: Rank[]): Rank[] => {
  const out: Rank[] = []; const left = [...ranks];
  while (left.length) {
    const i = left.findIndex((r) => r.fields.follows.every((f) => out.some((o) => o.id === f) || !ranks.some((x) => x.id === f)));
    out.push(...left.splice(i < 0 ? 0 : i, 1));
  }
  return out;
};
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function CreatureEditor({ scope, base, url, initial, images: given, items, effects, actions, character: ch }: {
  scope: ScopeRef; base: string; url: string; initial: Creature | null; images: MediaAsset[];
  /** The scope's items (for its slots), effects and actions (to copy onto it). */
  items: Item[]; effects: Effect[]; actions: Action[];
  character?: CharacterMode;
}) {
  const router = useRouter();
  const [images, setImages] = useState(given);
  const picture = (id: string | null | undefined) => images.find((a) => a.id === id);
  const itemName = (id: string | null | undefined) => (id ? items.find((i) => i.id === id)?.fields.name ?? "an item" : "nothing");
  const chooser = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [picking, setPicking] = useState<Picture>("image");
  const [sending, setSending] = useState<{ name: string; p: number } | null>(null);
  const [loaded, setLoaded] = useState<Creature | null>(ch ? (ch.initial ? asCreature(ch.initial) : null) : initial);
  const [form, setForm] = useState<CreatureFields>(ch ? (ch.initial ? asCreature(ch.initial).fields : { ...(ch.from.fields ?? NEW_CREATURE), name: "", playable: undefined }) : initial?.fields ?? NEW_CREATURE);
  const [char, setChar] = useState<Character | null>(ch?.initial ?? null);
  const [rank, setRank] = useState<string | null>(ch?.initial?.fields.rank ?? null);
  const [gear, setGear] = useState<Gear | null>(ch?.initial?.gear ?? null);
  const [profession, setProfession] = useState<string>(ch?.ranks.find((r) => r.id === rank)?.fields.profession ?? "");
  const [conflict, setConflict] = useState<{ saved: Creature; mine: Partial<CreatureFields> } | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, startTransition] = useTransition();
  const confirm = useConfirm();
  const saving = useRef(false);
  const start = (work: () => Promise<void>) =>
    startTransition(async () => {
      saving.current = true;
      try { await work(); } finally { saving.current = false; }
    });

  const changes = (): Partial<CreatureFields> =>
    Object.fromEntries(KEYS.filter((k) => !same(form[k], loaded?.fields[k])).map((k) => [k, form[k]])) as Partial<CreatureFields>;
  const pending = loaded ? changes() : {};
  const rankChanged = !!char && rank !== char.fields.rank;
  const gearChanged = !!char && !!gear && !same(gear, char.gear);
  const dirty = loaded ? Object.keys(pending).length > 0 || rankChanged || gearChanged : true;
  const noun = ch ? "character" : "creature";
  const set = <K extends Key>(k: K, v: CreatureFields[K]) => setForm((f) => ({ ...f, [k]: v }));

  useLive(url, scope, (c) => {
    if (saving.current || !loaded || c.ref.id !== loaded.id || c.ref.revision <= loaded.revision) return;
    if (c.removed) return setNote({ text: `This ${noun} was removed.`, error: true });
    if (ch) return setNote({ text: dirty ? "Someone saved a newer version. Reload to see it; saving now may be refused." : "Someone saved a newer version: reload to see it." });
    if (dirty) return setNote({ text: "Someone saved a newer version. Your changes are kept; saving will ask which to keep." });
    void getCreature(scope, loaded.id).then((r) => {
      if (!r.ok) return;
      setLoaded(r.value);
      setForm(r.value.fields);
      setNote({ text: "Updated just now." });
    });
  });

  const took = (c: Character) => { setChar(c); setLoaded(asCreature(c)); setForm(asCreature(c).fields); setRank(c.fields.rank); setGear(c.gear); };
  const saveCharacterNow = () =>
    start(async () => {
      setNote(null);
      if (!char) {
        const own: Record<string, unknown> = ownOf(form);
        if (scope.runId) { delete own.effects; delete own.actions; } // a run's are the creature's, copied by the server
        if (gear) own.gear = gear;
        const r = await addCharacter(scope, { name: form.name, creature: ch!.from.id, rank, own: own as never });
        if (!r.ok) return setNote({ text: r.message, error: true });
        router.replace(`${base}/characters/${r.value.id}`);
        return;
      }
      const wanted = changes();
      const own: Record<string, unknown> = ownOf(wanted);
      if (gearChanged) own.gear = "equipment" in wanted ? regear(gear!, form.equipment) : gear;
      else if ("equipment" in wanted) own.gear = regear(char.gear, form.equipment);
      const r = await saveCharacter(scope, char, {
        ...("name" in wanted ? { name: form.name } : {}), ...(rank !== char.fields.rank ? { rank } : {}), ...(Object.keys(own).length ? { own } : {}),
      } as never);
      if (r.ok) { took(r.value); return setNote({ text: "Saved." }); }
      // Someone saved meanwhile: keep what's on screen, over their revision, so saving again keeps it.
      if (r.saved) { setChar(r.saved); setLoaded(asCreature(r.saved)); return setNote({ text: `${r.saved.fields.name} was changed while you were editing. Your changes are kept: save again to keep them over theirs, or reload to take theirs.`, error: true }); }
      setNote({ text: r.message, error: true });
    });

  const save = (over: Creature | null = loaded, mine?: Partial<CreatureFields>) =>
    ch ? saveCharacterNow() : start(async () => {
      setNote(null);
      if (!over) {
        const r = await addCreature(scope, form);
        if (!r.ok) return setNote({ text: r.message, error: true });
        router.replace(`${base}/creatures/${r.value.id}`);
        return;
      }
      const wanted = mine ?? changes();
      const r = await saveCreature(scope, over, wanted);
      if (r.ok) {
        setLoaded(r.value);
        setForm(r.value.fields);
        setConflict(null);
        return setNote({ text: "Saved." });
      }
      if (r.saved) {
        setLoaded(r.saved);
        setForm({ ...r.saved.fields, ...wanted });
        return setConflict({ saved: r.saved, mine: wanted });
      }
      setNote({ text: r.message, error: true });
    });

  const remove = async () => {
    if (!loaded || !(await confirm({ title: `Remove ${loaded.fields.name}?`, message: "It stays in published versions.", confirm: "Remove", danger: true }))) return;
    start(async () => {
      const r = char ? await removeCharacter(scope, char) : await removeCreature(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(`${base}/${ch ? "characters" : "creatures"}`);
    });
  };
  const revert = () =>
    loaded && start(async () => {
      if (char) {
        if (!(await confirm({ title: `Revert ${char.fields.name}?`, message: "It goes back to the campaign's, and this run's changes to it are gone.", confirm: "Revert", danger: true }))) return;
        const g = await giveBackCharacter(scope, char);
        if (!g.ok) return setNote({ text: g.message, error: true });
        took(g.value);
        return setNote({ text: scope.runId ? "Back to the campaign's." : "Back to the world's." });
      }
      const r = await revertCreature(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setLoaded(r.value);
      setForm(r.value.fields);
      setNote({ text: "Back to the world's." });
    });

  const shown = (k: Key, v: unknown): string => {
    if (v === undefined || v === null || v === "") return "(none)";
    if (k === "image" || k === "tokenOverhead" || k === "tokenSide") return picture(v as string)?.name ?? "A picture";
    if (k === "type") return CREATURE_TYPES[v as CreatureFields["type"]];
    if (k === "height") return `${v} m`;
    if (k === "attributes") return ATTRS.map((a) => `${cap(a)} ${(v as CreatureFields["attributes"])[a]}`).join(", ");
    if (k === "movement") return MOVES.filter((m) => (v as CreatureFields["movement"])[m].value > 0).map((m) => `${cap(m)} ${formatSpeed((v as CreatureFields["movement"])[m])}`).join(", ") || "Can't move";
    if (k === "equipment") return Object.entries(v as CreatureFields["equipment"]).map(([s, id]) => `${cap(s)}: ${itemName(id)}`).join(", ") || "(no slots)";
    if (k === "effects") return (v as CreatureFields["effects"]).map((e) => e.effect.name).join(", ") || "(none)";
    if (k === "actions") return (v as CreatureFields["actions"]).map((a) => a.action.name).join(", ") || "(none)";
    return String(v);
  };
  const uploadNew = async (f: File) => {
    setNote(null);
    setSending({ name: f.name, p: 0 });
    const use = PICTURES.find(([k]) => k === picking)![2];
    const r = await uploadFile(scope.worldId, f, use, (p) => setSending({ name: f.name, p }));
    setSending(null);
    if (!r.ok) return setNote({ text: r.message, error: true });
    setImages((all) => [r.value, ...all]);
    set(picking, r.value.id);
  };
  const toggleSlot = (slot: EquipSlot, on: boolean) => {
    const { [slot]: _, ...rest } = form.equipment;
    set("equipment", on ? { ...form.equipment, [slot]: null } : rest);
  };
  const healthBad = !!form.health && !isDiceFormula(form.health);
  const differs = conflict ? KEYS.filter((k) => k in conflict.mine && !same(conflict.mine[k], conflict.saved.fields[k])) : [];
  let line = "";
  try { line = creatureLine(form); } catch { line = ""; }

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save(); }} aria-busy={busy}>
      {conflict && (
        <section className="note" role="alert">
          <p><strong>{conflict.saved.fields.name} was changed while you were editing.</strong></p>
          <div className="both">
            <span />
            <span className="head">Yours</span>
            <span className="head">Saved</span>
            {differs.map((k) => (
              <div key={k} className="both-row">
                <span className="field">{LABELS[k]}</span>
                <span>{shown(k, conflict.mine[k])}</span>
                <span>{shown(k, conflict.saved.fields[k])}</span>
              </div>
            ))}
            <span />
            <span><button type="button" onClick={() => save(conflict.saved, conflict.mine)} disabled={busy}>Keep mine</button></span>
            <span><button type="button" className="secondary" disabled={busy}
              onClick={() => { setForm(conflict.saved.fields); setConflict(null); setNote(null); }}>Take theirs</button></span>
          </div>
        </section>
      )}
      <fieldset disabled={busy} className="m-0 min-w-0 border-0 p-0">
        {ch && <p className="m-0 mb-2 text-body text-fg-secondary">Started from {ch.from.name}. Everything below is this character&apos;s own: change anything.</p>}
        <TabbedEditor
          label={ch ? "Character" : "Creature"}
          changed={[...TABS.filter(([, keys]) => keys.some((k) => k in pending)).map(([key]) => key), ...(rankChanged ? ["description"] : []), ...(gearChanged ? ["equipment"] : [])]}
          tabs={[
            {
              key: "description", label: "Description", content: (
                <>
                  {line && <p className="m-0 text-small text-fg-secondary"><span className="text-fg-muted">On its card:</span> {line}</p>}
                  <Section title="Overview">
                    <div className="grid gap-4 md:grid-cols-2">
                      <Field id="creature-name" label="Name" required><Input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={120} autoFocus={!initial} /></Field>
                      <Field id="creature-type" label="Type">
                        <Select value={form.type} onChange={(e) => set("type", e.target.value as CreatureFields["type"])}>
                          {alphabetical(Object.entries(CREATURE_TYPES), ([, l]) => l).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </Select>
                      </Field>
                    </div>
                    {ch && (
                      <div className="grid gap-4 md:grid-cols-2">
                        <Field id="character-profession" label="Profession">
                          <Select value={profession} onChange={(e) => { setProfession(e.target.value); setRank(null); }}>
                            <option value="">No profession</option>
                            {[...ch.professions].sort((a, b) => a.fields.name.localeCompare(b.fields.name)).map((p) => <option key={p.id} value={p.id}>{p.fields.name}</option>)}
                          </Select>
                        </Field>
                        <Field id="character-rank" label="Rank">
                          <Select value={rank ?? ""} disabled={!profession} onChange={(e) => setRank(e.target.value || null)}>
                            <option value="">{profession ? "Choose a rank" : "Choose a profession first"}</option>
                            {rankOrder(ch.ranks.filter((r) => r.fields.profession === profession)).map((r) => <option key={r.id} value={r.id}>{r.fields.name}</option>)}
                          </Select>
                        </Field>
                      </div>
                    )}
                    <Field id="creature-description" label="Description"><Textarea rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={4000} /></Field>
                    {!scope.campaignId && !ch && (
                      <label className="flex items-center gap-2 text-body text-fg"><input type="checkbox" className="accent-amber" checked={!!form.playable} onChange={(e) => set("playable", e.target.checked)} /> Players can start as this</label>
                    )}
                  </Section>
                  <Section title="Health and size">
                    <div className="grid gap-4 md:grid-cols-2">
                      <Field id="creature-health" label="Health dice" error={healthBad ? "Dice, like 2d8+4" : undefined}><Input value={form.health} onChange={(e) => set("health", e.target.value.trim())} placeholder="e.g. 2d8+4" /></Field>
                      <Field id="creature-height" label="Height in meters"><Input type="number" min={0.05} max={50} step={0.05} value={form.height} onChange={(e) => set("height", Number(e.target.value || 0))} /></Field>
                    </div>
                  </Section>
                  <Section title="Movement" description="Distance over time, in any units (0: it can't move that way).">
                    <div className="flex flex-col gap-2">
                      {MOVES.map((m) => {
                        const sp = form.movement[m];
                        const put = (next: Partial<typeof sp>) => set("movement", { ...form.movement, [m]: { ...sp, ...next } });
                        return (
                          <div key={m} className="grid grid-cols-[7rem_6rem_5rem_2rem_8rem] items-center justify-start gap-2">
                            <span className="text-body text-fg">{cap(m)}</span>
                            <Input type="number" min={0} step="any" aria-label={`${cap(m)} speed`} value={sp.value} onChange={(e) => put({ value: Number(e.target.value || 0) })} />
                            <Select aria-label={`${cap(m)} distance unit`} value={sp.dist} onChange={(e) => put({ dist: e.target.value as typeof sp.dist })}>
                              {["ft", "yd", "m", "mi", "km"].map((u) => <option key={u} value={u}>{u}</option>)}
                            </Select>
                            <span className="text-small text-fg-muted">per</span>
                            <Select aria-label={`${cap(m)} time unit`} value={sp.per} onChange={(e) => put({ per: e.target.value as typeof sp.per })}>
                              {[["s", "second"], ["round", "round"], ["min", "minute"], ["h", "hour"]].map(([u, l]) => <option key={u} value={u}>{l}</option>)}
                            </Select>
                          </div>
                        );
                      })}
                    </div>
                  </Section>
                </>
              ),
            },
            {
              key: "artwork", label: "Artwork", content: (
                <Section title="Artwork" description="Its portrait, and its tokens on the map from above and from the side.">
                  <div className="grid gap-4 md:grid-cols-3">
                    {PICTURES.map(([k, label]) => (
                      <div key={k} className="flex flex-col gap-2" role="group" aria-label={label}>
                        <span className="grid aspect-square place-items-center overflow-hidden rounded-[8px] bg-surface-2 text-small text-fg-muted">
                          {picture(form[k]) ? <img src={picture(form[k])!.url} alt="" className="size-full object-contain" /> : label}
                        </span>
                        <span className="text-label text-fg-secondary">{label}{form[k] ? `: ${picture(form[k])?.name ?? "a picture"}` : ""}</span>
                        <span className="flex flex-wrap gap-2">
                          <Button onClick={() => { setPicking(k); chooser.current?.showModal(); }}>Choose</Button>
                          <Button icon="upload" onClick={() => { setPicking(k); file.current?.click(); }}>Upload</Button>
                          {form[k] && <Button kind="ghost" onClick={() => set(k, null)}>None</Button>}
                        </span>
                      </div>
                    ))}
                  </div>
                  <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadNew(f); }} />
                  {sending && <span role="status" className="text-small text-fg-secondary">Uploading {sending.name}: {Math.round(sending.p * 100)}% <progress max={1} value={sending.p} /></span>}
                </Section>
              ),
            },
            {
              key: "attributes", label: "Attributes and skills", content: (
                <>
                  <Section title="Attributes" description="From 1 to 20.">
                    <div className="grid gap-4 md:grid-cols-4">
                      {ATTRS.map((a) => (
                        <Field key={a} id={`creature-${a}`} label={cap(a)}>
                          <Input type="number" min={1} max={20} value={form.attributes[a]} onChange={(e) => set("attributes", { ...form.attributes, [a]: Math.round(Number(e.target.value || 1)) })} />
                        </Field>
                      ))}
                    </div>
                  </Section>
                  {ch && scope.runId && <p className="m-0 text-small text-fg-muted">In a run, a character&apos;s effects and actions are the campaign&apos;s: change them on the campaign&apos;s character.</p>}
                  <CopiedEffects title="Effects it always has" list={form.effects} onChange={(l) => set("effects", l.map(({ from, effect }) => ({ from, effect })))} effects={effects} owner="creature" />
                  <CopiedActions list={form.actions} onChange={(l) => set("actions", l)} effects={effects} actions={actions} scope={scope} base={base} owner="creature" />
                </>
              ),
            },
            {
              key: "equipment", label: "Equipment", content: (
                <>
                <Section title="Equipment" description="The slots it has, and what's in each.">
                  <div className="flex flex-col gap-2">
                    {SLOTS.map((slot) => {
                      const has = slot in form.equipment;
                      const fits = items.filter((i) => (i.fields.slots ?? []).includes(slot));
                      return (
                        <div key={slot} className="grid grid-cols-[9rem_16rem_1fr] items-center justify-start gap-3">
                          <label className="flex items-center gap-2 text-body text-fg"><input type="checkbox" className="accent-amber" checked={has} onChange={(e) => toggleSlot(slot, e.target.checked)} /> {cap(slot)}</label>
                          {has ? (
                            <Select aria-label={`In the ${slot} slot`} value={form.equipment[slot] ?? ""} onChange={(e) => set("equipment", { ...form.equipment, [slot]: e.target.value || null })}>
                              <option value="">Nothing</option>
                              {fits.map((i) => <option key={i.id} value={i.id}>{i.fields.name}</option>)}
                            </Select>
                          ) : <span />}
                          {has && !fits.length && <span className="text-small text-fg-muted">No item here goes in this slot.</span>}
                        </div>
                      );
                    })}
                  </div>
                </Section>
                {ch && (
                  <GearPanel bare gear={gear ?? fromEquipment(form.equipment)} own creatureName={ch.from.name} slots={Object.keys(form.equipment) as EquipSlot[]} items={items}
                    onChange={(g) => setGear(g ?? fromEquipment(form.equipment))} />
                )}
                </>
              ),
            },
          ]}
          footer={
            <>
              {note && <span className={note.error ? "mr-auto text-small text-danger" : "mr-auto text-small text-success"} role="status">{note.text}</span>}
              {loaded?.origin === "changed-here" && <Chip tone="amber" className="mr-auto">Changed in this campaign</Chip>}
              {scope.campaignId && loaded?.origin === "campaign" && <Chip tone="teal" className="mr-auto">This campaign&apos;s</Chip>}
              {loaded && <Button kind="danger" onClick={remove}>Remove</Button>}
              {loaded?.origin === "changed-here" && <Button onClick={revert}>{scope.runId ? "Revert to the campaign's" : "Revert to the world's"}</Button>}
              <Button kind="primary" type="submit" disabled={!dirty}>{loaded ? `Save ${noun}` : `Add ${noun}`}</Button>
            </>
          }
        />
      </fieldset>
      <dialog ref={chooser} className="confirm media-picker" aria-labelledby="picker-title">
        <h2 id="picker-title">Choose from media: {PICTURES.find(([k]) => k === picking)![1].toLowerCase()}</h2>
        {images.length ? (
          <ul className="picker">
            {images.map((a) => (
              <li key={a.id}>
                <button type="button" aria-pressed={form[picking] === a.id} onClick={() => { set(picking, a.id); chooser.current?.close(); }}>
                  <img src={a.url} alt="" className="picture" loading="lazy" />
                  <span className="name">{a.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="muted">No media yet. Upload images, audio or video to use in this world.</p>}
        <p className="actions end"><button type="button" className="secondary" onClick={() => chooser.current?.close()}>Cancel</button></p>
      </dialog>
    </form>
  );
}
