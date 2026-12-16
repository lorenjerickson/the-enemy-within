"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Action, Effect, Item, ItemFields, MediaAsset, ScopeRef } from "@wanderlust/contracts";
import { addItem, getItem, removeItem, revertItem, saveItem } from "../app/drafts-actions";
import { BLANK_ITEM, FIELD_LABELS, QUALITIES, RARITIES, TYPES } from "../lib/labels";
import { useLive } from "./useLive";
import { useConfirm } from "./Confirm";
import { uploadFile } from "../lib/upload";
import { EffectsWhileEquipped, GearFields, ItemActions } from "./ItemGear";

type Key = keyof ItemFields;
const KEYS: Key[] = [
  "name", "type", "description", "image", "weight", "value", "rarity", "quality",
  "durability", "defense", "damage", "attack", "rangeFt", "hands", "slots", "stackable", "maxStack", "capacity", "size", "effects", "actions", "effectsRevealedBy",
];
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const shown = (k: Key, v: unknown) =>
  v === undefined || v === null || v === "" ? "(none)"
  : k === "type" ? TYPES[v as ItemFields["type"]] : k === "rarity" ? RARITIES[v as ItemFields["rarity"]]
  : k === "quality" ? QUALITIES[v as ItemFields["quality"]]
  : k === "effects" ? (v as { effect: { name: string } }[]).map((e) => e.effect.name).join(", ") || "(none)"
  : k === "actions" ? (v as { action: { name: string } }[]).map((a) => a.action.name).join(", ") || "(none)"
  : k === "hands" ? ["No hands", "One hand", "Two hands"][v as number]!
  : typeof v === "boolean" ? (v ? "Yes" : "No")
  : Array.isArray(v) ? v.join(", ") || "(none)" : String(v);

/**
 * An item's page (G3): its fields, saved with the revision it was loaded at. If someone saved meanwhile, the page
 * shows both values of each field that differs and lets the person choose. Live: another tab's save updates the page,
 * or, with unsaved changes here, says so and keeps them.
 */
export function ItemEditor({ scope, base, url, initial, images: given, effects = [], actions = [], discoveries = [] }: {
  scope: ScopeRef; base: string; url: string; initial: Item | null; images: MediaAsset[];
  /** F2c: the scope's library, to copy effects and actions onto the item from. */
  effects?: Effect[]; actions?: Action[];
  /** F5c: the discoveries here, one of which can keep its effects secret until revealed (decision 11). */
  discoveries?: { id: string; name: string }[];
}) {
  const router = useRouter();
  /** The world's images, for the picture and the picker (G6); an upload from here joins them. */
  const [images, setImages] = useState(given);
  const picture = (id: string | null | undefined) => images.find((a) => a.id === id);
  const chooser = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState<{ name: string; p: number } | null>(null);
  const [loaded, setLoaded] = useState<Item | null>(initial);
  const [form, setForm] = useState<ItemFields>(initial?.fields ?? BLANK_ITEM);
  /** What's saved now, and the changes this page made (only those can be "yours"). */
  const [conflict, setConflict] = useState<{ saved: Item; mine: Partial<ItemFields> } | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, startTransition] = useTransition();
  const confirm = useConfirm();
  /** While this page is saving, the socket's echo of its own change is ignored: the answer carries it. */
  const saving = useRef(false);
  const start = (work: () => Promise<void>) =>
    startTransition(async () => {
      saving.current = true;
      try {
        await work();
      } finally {
        saving.current = false;
      }
    });

  const changes = (): Partial<ItemFields> =>
    Object.fromEntries(KEYS.filter((k) => !same(form[k], loaded?.fields[k])).map((k) => [k, form[k]])) as Partial<ItemFields>;
  const dirty = loaded ? Object.keys(changes()).length > 0 : true;
  const set = <K extends Key>(k: K, v: ItemFields[K]) => setForm((f) => ({ ...f, [k]: v }));

  useLive(url, scope, (c) => {
    if (saving.current || !loaded || c.ref.id !== loaded.id || c.ref.revision <= loaded.revision) return;
    if (c.removed) return setNote({ text: "This item was removed.", error: true });
    if (dirty) return setNote({ text: "Someone saved a newer version. Your changes are kept; saving will ask which to keep." });
    void getItem(scope, loaded.id).then((r) => {
      if (!r.ok) return;
      setLoaded(r.value);
      setForm(r.value.fields);
      setNote({ text: "Updated just now." });
    });
  });

  const save = (over: Item | null = loaded, mine?: Partial<ItemFields>) =>
    start(async () => {
      setNote(null);
      if (!over) {
        const r = await addItem(scope, form);
        if (!r.ok) return setNote({ text: r.message, error: true });
        router.replace(`${base}/items/${r.value.id}`);
        return;
      }
      const wanted = mine ?? changes();
      const r = await saveItem(scope, over, wanted);
      if (r.ok) {
        setLoaded(r.value);
        setForm(r.value.fields);
        setConflict(null);
        return setNote({ text: "Saved." });
      }
      if (r.saved) {
        // Fields this page didn't change take the saved values; the ones it did are kept, to choose between.
        setLoaded(r.saved);
        setForm({ ...r.saved.fields, ...wanted });
        return setConflict({ saved: r.saved, mine: wanted });
      }
      setNote({ text: r.message, error: true });
    });

  const remove = async () => {
    if (!loaded || !(await confirm({ title: `Remove ${loaded.fields.name}?`, message: "It stays in published versions.", confirm: "Remove", danger: true }))) return;
    start(async () => {
      const r = await removeItem(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(`${base}/items`);
    });
  };
  const revert = () =>
    loaded && start(async () => {
      const r = await revertItem(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setLoaded(r.value);
      setForm(r.value.fields);
      setNote({ text: "Back to the world's." });
    });

  const show = (k: Key, v: unknown) => (k === "image" ? (v ? picture(v as string)?.name ?? "A picture" : "(none)")
    : k === "effectsRevealedBy" ? (v ? discoveries.find((d) => d.id === v)?.name ?? "A discovery" : "(not secret)") : shown(k, v));
  const uploadNew = async (f: File) => {
    setNote(null);
    setSending({ name: f.name, p: 0 });
    const r = await uploadFile(scope.worldId, f, "other", (p) => setSending({ name: f.name, p }));
    setSending(null);
    if (!r.ok) return setNote({ text: r.message, error: true });
    setImages((all) => [r.value, ...all]);
    set("image", r.value.id);
  };

  const differs = conflict ? KEYS.filter((k) => k in conflict.mine && !same(conflict.mine[k], conflict.saved.fields[k])) : [];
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
                <span className="field">{FIELD_LABELS[k]}</span>
                <span>{show(k, conflict.mine[k])}</span>
                <span>{show(k, conflict.saved.fields[k])}</span>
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
        {picture(form.image) ? <img src={picture(form.image)!.url} alt="" className="picture large" /> : null}
        <label>Name <input value={form.name} onChange={(e) => set("name", e.target.value)} required maxLength={120} autoFocus={!initial} /></label>
        <label>Type
          <select value={form.type} onChange={(e) => set("type", e.target.value as ItemFields["type"])}>
            {Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>Description <textarea rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={4000} /></label>
        <div className="row" role="group" aria-label="Image">
          <span>Image{form.image ? `: ${picture(form.image)?.name ?? "a picture"}` : ""}</span>
          <button type="button" className="secondary small" onClick={() => chooser.current?.showModal()}>Choose from media</button>
          <button type="button" className="secondary small" onClick={() => file.current?.click()}>Upload new</button>
          {form.image && <button type="button" className="secondary small" onClick={() => set("image", null)}>No image</button>}
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadNew(f); }} />
        </div>
        {sending && <p role="status">Uploading {sending.name}: {Math.round(sending.p * 100)}% <progress max={1} value={sending.p} /></p>}
        <div className="row">
          <label>Weight <input type="number" min={0} step="any" value={form.weight ?? ""}
            onChange={(e) => set("weight", e.target.value === "" ? undefined : Number(e.target.value))} /></label>
          <label>Value <input type="number" min={0} step={1} value={form.value} onChange={(e) => set("value", Number(e.target.value || 0))} /></label>
          <label>Rarity
            <select value={form.rarity} onChange={(e) => set("rarity", e.target.value as ItemFields["rarity"])}>
              {Object.entries(RARITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label>Quality
            <select value={form.quality} onChange={(e) => set("quality", e.target.value as ItemFields["quality"])}>
              {Object.entries(QUALITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
        <GearFields form={form} set={set} />
        <EffectsWhileEquipped form={form} set={set} effects={effects} />
        <label>Its effects are secret until <select value={form.effectsRevealedBy ?? ""} onChange={(e) => set("effectsRevealedBy", e.target.value || null)}>
          <option value="">(Not secret: players see them)</option>
          {discoveries.map((d) => <option key={d.id} value={d.id}>{d.name} is revealed</option>)}
        </select></label>
        <ItemActions form={form} set={set} effects={effects} actions={actions} scope={scope} base={base} />
        {loaded?.origin === "changed-here" && <p className="mark">Changed in this campaign</p>}
        {scope.campaignId && loaded?.origin === "campaign" && <p className="mark">This campaign&apos;s</p>}
        <p className="actions">
          <button type="submit" disabled={!dirty}>Save</button>
          {loaded?.origin === "changed-here" && <button type="button" className="secondary" onClick={revert}>Revert to the world's</button>}
          {loaded && <button type="button" className="danger" onClick={remove}>Remove</button>}
        </p>
      </fieldset>
      {note && <p className={note.error ? "error" : "done"} role="status">{note.text}</p>}
      <dialog ref={chooser} className="confirm media-picker" aria-labelledby="picker-title">
        <h2 id="picker-title">Choose from media</h2>
        {images.length ? (
          <ul className="picker">
            {images.map((a) => (
              <li key={a.id}>
                <button type="button" aria-pressed={form.image === a.id} onClick={() => { set("image", a.id); chooser.current?.close(); }}>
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
