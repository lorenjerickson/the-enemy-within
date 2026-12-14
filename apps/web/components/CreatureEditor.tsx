"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { NEW_CREATURE, type Action, type Creature, type CreatureFields, type Effect, type EquipSlot, type Item, type MediaAsset, type ScopeRef } from "@wanderlust/contracts";
import { creatureLine } from "@wanderlust/engine/creatureCard";
import { isDiceFormula } from "@wanderlust/engine/itemTypes";
import { formatSpeed } from "@wanderlust/engine/speed";
import { addCreature, getCreature, removeCreature, revertCreature, saveCreature } from "../app/creatures-actions";
import { uploadFile } from "../lib/upload";
import { useConfirm } from "./Confirm";
import { CopiedActions, CopiedEffects } from "./ItemGear";
import { useLive } from "./useLive";

/**
 * A creature's page (F2d): the frozen app's stat block, its portrait and map tokens, the slots it has and the item in
 * each, and its own copies of the effects it always has and its actions. Saved with the revision it was loaded at; a
 * save someone made meanwhile shows both values to choose between, as an item's page does.
 */

type Key = keyof CreatureFields;
const KEYS: Key[] = ["name", "type", "description", "height", "health", "attributes", "movement", "image", "tokenOverhead", "tokenSide", "equipment", "effects", "actions", "playable"];
export const CREATURE_TYPES: Record<CreatureFields["type"], string> = { humanoid: "Humanoid", beast: "Beast", aquatic: "Aquatic", elemental: "Elemental" };
const LABELS: Record<Key, string> = {
  name: "Name", type: "Type", description: "Description", height: "Height", health: "Health dice", attributes: "Attributes", movement: "Speeds",
  image: "Portrait", tokenOverhead: "Overhead token", tokenSide: "Side-on token", equipment: "Equipment", effects: "Effects it always has", actions: "Actions", playable: "Players can start as this",
};
const ATTRS = ["might", "intellect", "wisdom", "charisma", "fortitude", "sanity", "agility"] as const;
const MOVES = ["walking", "running", "swimming", "climbing", "crawling", "jumping", "flying"] as const;
const SLOTS: EquipSlot[] = ["head", "neck", "shoulders", "back", "chest", "arms", "hands", "off hand", "main hand", "legs", "feet", "waist", "finger", "container"];
const PICTURES = [["image", "Portrait", "portrait"], ["tokenOverhead", "Overhead token", "token"], ["tokenSide", "Side-on token", "token"]] as const;
type Picture = (typeof PICTURES)[number][0];
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function CreatureEditor({ scope, base, url, initial, images: given, items, effects, actions }: {
  scope: ScopeRef; base: string; url: string; initial: Creature | null; images: MediaAsset[];
  /** The scope's items (for its slots), effects and actions (to copy onto it). */
  items: Item[]; effects: Effect[]; actions: Action[];
}) {
  const router = useRouter();
  const [images, setImages] = useState(given);
  const picture = (id: string | null | undefined) => images.find((a) => a.id === id);
  const itemName = (id: string | null | undefined) => (id ? items.find((i) => i.id === id)?.fields.name ?? "an item" : "nothing");
  const chooser = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [picking, setPicking] = useState<Picture>("image");
  const [sending, setSending] = useState<{ name: string; p: number } | null>(null);
  const [loaded, setLoaded] = useState<Creature | null>(initial);
  const [form, setForm] = useState<CreatureFields>(initial?.fields ?? NEW_CREATURE);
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
  const dirty = loaded ? Object.keys(changes()).length > 0 : true;
  const set = <K extends Key>(k: K, v: CreatureFields[K]) => setForm((f) => ({ ...f, [k]: v }));

  useLive(url, scope, (c) => {
    if (saving.current || !loaded || c.ref.id !== loaded.id || c.ref.revision <= loaded.revision) return;
    if (c.removed) return setNote({ text: "This creature was removed.", error: true });
    if (dirty) return setNote({ text: "Someone saved a newer version. Your changes are kept; saving will ask which to keep." });
    void getCreature(scope, loaded.id).then((r) => {
      if (!r.ok) return;
      setLoaded(r.value);
      setForm(r.value.fields);
      setNote({ text: "Updated just now." });
    });
  });

  const save = (over: Creature | null = loaded, mine?: Partial<CreatureFields>) =>
    start(async () => {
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
      const r = await removeCreature(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(`${base}/creatures`);
    });
  };
  const revert = () =>
    loaded && start(async () => {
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
    <form className="item-form" onSubmit={(e) => { e.preventDefault(); save(); }} aria-busy={busy}>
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
      <fieldset disabled={busy}>
        {line && <p className="card-reads"><span className="muted small">On its card:</span> {line}</p>}
        <div className="pictures">
          {PICTURES.map(([k, label]) => (
            <div key={k} className="picture-pick" role="group" aria-label={label}>
              {picture(form[k]) ? <img src={picture(form[k])!.url} alt="" className="picture" /> : <span className="picture placeholder">{label}</span>}
              <span className="small">{label}{form[k] ? `: ${picture(form[k])?.name ?? "a picture"}` : ""}</span>
              <span className="actions">
                <button type="button" className="secondary small" onClick={() => { setPicking(k); chooser.current?.showModal(); }}>Choose from media</button>
                <button type="button" className="secondary small" onClick={() => { setPicking(k); file.current?.click(); }}>Upload new</button>
                {form[k] && <button type="button" className="secondary small" onClick={() => set(k, null)}>None</button>}
              </span>
            </div>
          ))}
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadNew(f); }} />
        </div>
        {sending && <p role="status">Uploading {sending.name}: {Math.round(sending.p * 100)}% <progress max={1} value={sending.p} /></p>}
        <label>Name <input value={form.name} onChange={(e) => set("name", e.target.value)} required maxLength={120} autoFocus={!initial} /></label>
        <div className="row">
          <label>Type
            <select value={form.type} onChange={(e) => set("type", e.target.value as CreatureFields["type"])}>
              {Object.entries(CREATURE_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label>Height in metres <input type="number" min={0.05} max={50} step={0.05} value={form.height} onChange={(e) => set("height", Number(e.target.value || 0))} /></label>
          <label>Health dice <input className="dice" value={form.health} onChange={(e) => set("health", e.target.value.trim())} placeholder="e.g. 2d8+4" aria-invalid={healthBad} />
            {healthBad && <span className="error small">Dice, like 2d8+4</span>}
          </label>
        </div>
        {!scope.campaignId && (
          <label className="inline"><input type="checkbox" className="tick" checked={!!form.playable} onChange={(e) => set("playable", e.target.checked)} /> Players can start as this</label>
        )}
        <label>Description <textarea rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={4000} /></label>
        <fieldset className="attributes">
          <legend>Attributes (1–20)</legend>
          {ATTRS.map((a) => (
            <label key={a}>{cap(a)} <input type="number" min={1} max={20} value={form.attributes[a]}
              onChange={(e) => set("attributes", { ...form.attributes, [a]: Math.round(Number(e.target.value || 1)) })} /></label>
          ))}
        </fieldset>
        <fieldset className="speeds">
          <legend>Speed: distance over time, in any units (0 = can&apos;t move that way)</legend>
          {MOVES.map((m) => {
            const s = form.movement[m];
            const put = (next: Partial<typeof s>) => set("movement", { ...form.movement, [m]: { ...s, ...next } });
            return (
              <p key={m} className="inline">
                <span className="speed-name">{cap(m)}</span>
                <input type="number" min={0} step="any" aria-label={`${cap(m)} speed`} value={s.value} onChange={(e) => put({ value: Number(e.target.value || 0) })} />
                <select aria-label={`${cap(m)} distance unit`} value={s.dist} onChange={(e) => put({ dist: e.target.value as typeof s.dist })}>
                  {["ft", "yd", "m", "mi", "km"].map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
                <span>per</span>
                <select aria-label={`${cap(m)} time unit`} value={s.per} onChange={(e) => put({ per: e.target.value as typeof s.per })}>
                  {[["s", "second"], ["round", "round"], ["min", "minute"], ["h", "hour"]].map(([u, l]) => <option key={u} value={u}>{l}</option>)}
                </select>
              </p>
            );
          })}
        </fieldset>
        <fieldset className="slots equipment">
          <legend>Equipment: the slots it has, and what&apos;s in each</legend>
          {SLOTS.map((slot) => {
            const has = slot in form.equipment;
            const fits = items.filter((i) => (i.fields.slots ?? []).includes(slot));
            return (
              <p key={slot} className="inline">
                <label className="inline"><input type="checkbox" className="tick" checked={has} onChange={(e) => toggleSlot(slot, e.target.checked)} /> {cap(slot)}</label>
                {has && (
                  <select aria-label={`In the ${slot} slot`} value={form.equipment[slot] ?? ""} onChange={(e) => set("equipment", { ...form.equipment, [slot]: e.target.value || null })}>
                    <option value="">Nothing</option>
                    {fits.map((i) => <option key={i.id} value={i.id}>{i.fields.name}</option>)}
                  </select>
                )}
                {has && !fits.length && <span className="muted small">No item here goes in this slot.</span>}
              </p>
            );
          })}
        </fieldset>
        <CopiedEffects title="Effects it always has" list={form.effects} onChange={(l) => set("effects", l.map(({ from, effect }) => ({ from, effect })))} effects={effects} owner="creature" />
        <CopiedActions list={form.actions} onChange={(l) => set("actions", l)} effects={effects} actions={actions} scope={scope} base={base} owner="creature" />
        {loaded?.origin === "changed-here" && <p className="mark">Changed in this campaign</p>}
        {scope.campaignId && loaded?.origin === "campaign" && <p className="mark">This campaign&apos;s</p>}
        <p className="actions">
          <button type="submit" disabled={!dirty}>Save</button>
          {loaded?.origin === "changed-here" && <button type="button" className="secondary" onClick={revert}>Revert to the world&apos;s</button>}
          {loaded && <button type="button" className="danger" onClick={remove}>Remove</button>}
        </p>
      </fieldset>
      {note && <p className={note.error ? "error" : "done"} role="status">{note.text}</p>}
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
