"use client";
import { alphabetical } from "@wanderlust/contracts";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Action, Effect, Item, ItemFields, MediaAsset, ScopeRef } from "@wanderlust/contracts";
import { addItem, getItem, removeItem, revertItem, saveItem } from "../app/drafts-actions";
import { BLANK_ITEM, FIELD_LABELS, QUALITIES, RARITIES, TYPES } from "../lib/labels";
import { useLive } from "./useLive";
import { useConfirm } from "./Confirm";
import { uploadFile } from "../lib/upload";
import { EffectsWhileEquipped, GearFields, ItemActions } from "./ItemGear";
import { Button, Chip, Field, Input, Section, Select, TabbedEditor, Textarea } from "@wanderlust/ui";

type Key = keyof ItemFields;
const KEYS: Key[] = [
  "name", "type", "description", "image", "weight", "value", "rarity", "quality",
  "durability", "defense", "damage", "attack", "rangeFt", "hands", "slots", "stackable", "maxStack", "capacity", "size", "effects", "actions", "effectsRevealedBy",
];
/** The editor's tabs (U3, Q6; Figma Edit item: Overview, Modifiers, Artwork) and the fields each holds. */
const TABS: [string, Key[]][] = [
  ["overview", ["name", "type", "description", "weight", "value", "rarity", "quality"]],
  ["modifiers", ["durability", "defense", "damage", "attack", "rangeFt", "hands", "slots", "stackable", "maxStack", "capacity", "size", "effects", "actions", "effectsRevealedBy"]],
  ["artwork", ["image"]],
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
  const pending = loaded ? changes() : {};
  const dirty = loaded ? Object.keys(pending).length > 0 : true;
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
      <fieldset disabled={busy} className="m-0 min-w-0 border-0 p-0">
        <TabbedEditor
          label="Item"
          changed={TABS.filter(([, keys]) => keys.some((k) => k in pending)).map(([key]) => key)}
          tabs={[
            {
              key: "overview", label: "Overview", content: (
                <>
                  <Section title="Details">
                    <div className="grid gap-4 md:grid-cols-2">
                      <Field id="item-name" label="Name" required><Input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={120} autoFocus={!initial} /></Field>
                      <Field id="item-type" label="Type">
                        <Select value={form.type} onChange={(e) => set("type", e.target.value as ItemFields["type"])}>
                          {alphabetical(Object.entries(TYPES), ([, l]) => l).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </Select>
                      </Field>
                    </div>
                    <Field id="item-description" label="Description"><Textarea rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={4000} /></Field>
                  </Section>
                  <Section title="Worth and make">
                    <div className="grid gap-4 md:grid-cols-4">
                      <Field id="item-weight" label="Weight"><Input type="number" min={0} step="any" value={form.weight ?? ""} onChange={(e) => set("weight", e.target.value === "" ? undefined : Number(e.target.value))} /></Field>
                      <Field id="item-value" label="Value"><Input type="number" min={0} step={1} value={form.value} onChange={(e) => set("value", Number(e.target.value || 0))} /></Field>
                      <Field id="item-rarity" label="Rarity">
                        <Select value={form.rarity} onChange={(e) => set("rarity", e.target.value as ItemFields["rarity"])}>
                          {Object.entries(RARITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </Select>
                      </Field>
                      <Field id="item-quality" label="Quality">
                        <Select value={form.quality} onChange={(e) => set("quality", e.target.value as ItemFields["quality"])}>
                          {Object.entries(QUALITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </Select>
                      </Field>
                    </div>
                  </Section>
                  {loaded?.origin === "changed-here" && <Chip tone="amber">Changed in this campaign</Chip>}
                  {scope.campaignId && loaded?.origin === "campaign" && <Chip tone="teal">This campaign&apos;s</Chip>}
                </>
              ),
            },
            {
              key: "modifiers", label: "Modifiers", content: (
                <>
                  <Section title="Gear" description="How it's carried, worn and used."><GearFields form={form} set={set} /></Section>
                  <EffectsWhileEquipped form={form} set={set} effects={effects} />
                  <Section title="Secret effects">
                    <Field id="item-secret" label="Its effects are secret until" hint="Players see an item's effects unless a discovery keeps them secret.">
                      <Select value={form.effectsRevealedBy ?? ""} onChange={(e) => set("effectsRevealedBy", e.target.value || null)}>
                        <option value="">(Not secret: players see them)</option>
                        {discoveries.map((d) => <option key={d.id} value={d.id}>{d.name} is revealed</option>)}
                      </Select>
                    </Field>
                  </Section>
                  <ItemActions form={form} set={set} effects={effects} actions={actions} scope={scope} base={base} />
                </>
              ),
            },
            {
              key: "artwork", label: "Artwork", content: (
                <Section title="Artwork" description="The picture on the item's card and wherever it's shown.">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start">
                    <span className="grid aspect-square w-full max-w-[280px] place-items-center overflow-hidden rounded-[8px] bg-surface-2 text-small text-fg-muted">
                      {picture(form.image) ? <img src={picture(form.image)!.url} alt="" className="size-full object-cover" /> : "No image"}
                    </span>
                    <span className="flex flex-col gap-2" role="group" aria-label="Image">
                      <span className="text-body text-fg-secondary">{form.image ? picture(form.image)?.name ?? "A picture" : "No image chosen."}</span>
                      <span className="flex flex-wrap gap-2">
                        <Button onClick={() => chooser.current?.showModal()}>Choose from media</Button>
                        <Button icon="upload" onClick={() => file.current?.click()}>Upload new</Button>
                        {form.image && <Button kind="ghost" onClick={() => set("image", null)}>No image</Button>}
                      </span>
                      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadNew(f); }} />
                      {sending && <span role="status" className="text-small text-fg-secondary">Uploading {sending.name}: {Math.round(sending.p * 100)}% <progress max={1} value={sending.p} /></span>}
                    </span>
                  </div>
                </Section>
              ),
            },
          ]}
          footer={
            <>
              {note && <span className={note.error ? "mr-auto text-small text-danger" : "mr-auto text-small text-success"} role="status">{note.text}</span>}
              {loaded && <Button kind="danger" onClick={remove}>Remove</Button>}
              {loaded?.origin === "changed-here" && <Button onClick={revert}>Revert to the world&apos;s</Button>}
              <Button kind="primary" type="submit" disabled={!dirty}>{loaded ? "Save item" : "Add item"}</Button>
            </>
          }
        />
      </fieldset>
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
