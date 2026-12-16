"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ATTACHABLE, ATTACHABLE_LABELS, type Attachable, type AttachableThing, type AttachedName, type Discovery, type ScopeRef } from "@wanderlust/contracts";
import { addDiscovery, attachableThings, removeDiscovery, saveDiscovery } from "../app/discoveries-actions";
import { useConfirm } from "./Confirm";

/**
 * A discovery (F5a): its name, what players read once they know it, what only the GM reads, and what it's attached
 * to (anything here, DR13). One made in a layer below this one (the world's, in a campaign or a run) is shown, not
 * changed (Q16): the GM adds their own that links to it.
 */

type Form = { name: string; text: string; gmText: string; on: AttachedName[] };
const formOf = (d: Discovery | null, preset: AttachedName | null): Form =>
  d ? { name: d.fields.name, text: d.fields.text, gmText: d.fields.gmText, on: d.on } : { name: "", text: "", gmText: "", on: preset ? [preset] : [] };
const same = (a: Form, b: Form) => a.name === b.name && a.text === b.text && a.gmText === b.gmText && a.on.map((o) => o.id).join() === b.on.map((o) => o.id).join();
const named = (o: { name: string; where: string | null }) => (o.where ? `${o.name} (${o.where})` : o.name);

export function DiscoveryForm({ scope, base, initial, preset, inherited }: {
  scope: ScopeRef; base: string; initial: Discovery | null;
  /** For "New discovery here": the thing it starts attached to. */ preset: AttachedName | null;
  /** Made below this scope: whose it is, so it's read only here. */ inherited: string | null;
}) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Discovery | null>(initial);
  const [form, setForm] = useState<Form>(formOf(initial, preset));
  const [kind, setKind] = useState<Attachable | "">("");
  const [things, setThings] = useState<AttachableThing[]>([]);
  const [thing, setThing] = useState("");
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, start] = useTransition();
  const confirm = useConfirm();
  const dirty = !same(form, formOf(loaded, preset)) || !loaded;

  const pickKind = (k: Attachable | "") => {
    setKind(k);
    setThings([]);
    setThing("");
    if (!k) return;
    start(async () => {
      const r = await attachableThings(scope, k);
      if (!r.ok) return setNote({ text: r.message, error: true });
      const free = r.value.filter((t) => t.id !== loaded?.id && !form.on.some((o) => o.id === t.id));
      setThings(free);
      setThing(free[0]?.id ?? "");
    });
  };
  const attach = () => {
    const t = things.find((x) => x.id === thing);
    if (!t) return;
    setForm({ ...form, on: [...form.on, t] });
    const rest = things.filter((x) => x.id !== t.id);
    setThings(rest);
    setThing(rest[0]?.id ?? "");
  };
  const save = () =>
    start(async () => {
      setNote(null);
      const fields = { name: form.name, text: form.text, gmText: form.gmText, on: form.on.map((o) => ({ kind: o.kind, id: o.id })) };
      const r = loaded ? await saveDiscovery(scope, loaded, fields) : await addDiscovery(scope, fields);
      if (!r.ok) return setNote({ text: r.message, error: true });
      if (!loaded) return router.replace(`${base}/discoveries/${r.value.id}`);
      setLoaded(r.value);
      setForm(formOf(r.value, null));
      router.refresh();
      setNote({ text: "Saved." });
    });
  const remove = () =>
    start(async () => {
      if (!loaded) return;
      const where = loaded.spot ? ` Its spot on ${loaded.spot.levelName} goes too.` : "";
      if (!(await confirm({ title: `Remove ${loaded.fields.name}?`, message: `It comes off everything it's attached to.${where}`, confirm: "Remove", danger: true }))) return;
      const r = await removeDiscovery(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.replace(`${base}/discoveries`);
    });

  if (inherited) {
    return (
      <div className="item-form">
        <p className="mark">{inherited}</p>
        <p><strong>What players read once they know it</strong></p>
        <p className="prose">{form.text || <span className="muted">(Nothing yet)</span>}</p>
        <p><strong>What only you read</strong></p>
        <p className="prose">{form.gmText || <span className="muted">(Nothing yet)</span>}</p>
        <p><strong>Attached to</strong></p>
        {form.on.length ? <ul>{form.on.map((o) => <li key={o.id}>{ATTACHABLE_LABELS[o.kind]}: {named(o)}</li>)}</ul> : <p className="muted">Nothing.</p>}
      </div>
    );
  }
  return (
    <form className="item-form" onSubmit={(e) => { e.preventDefault(); save(); }} aria-busy={busy}>
      <fieldset disabled={busy}>
        <label>Name <input required value={form.name} placeholder="Like A ring on its finger" onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>What players read once they know it <textarea rows={4} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></label>
        <label>What only you read <textarea rows={3} value={form.gmText} placeholder="Like It's cursed, and the duke wants it back." onChange={(e) => setForm({ ...form, gmText: e.target.value })} /></label>
        <div className="field-block">
          <span>Attached to</span>
          {form.on.length ? (
            <ul className="structure-list">
              {form.on.map((o) => (
                <li key={o.id}>
                  <span>{ATTACHABLE_LABELS[o.kind]}: <strong>{named(o)}</strong></span>
                  <button type="button" className="secondary" onClick={() => setForm({ ...form, on: form.on.filter((x) => x.id !== o.id) })}>Take it off</button>
                </li>
              ))}
            </ul>
          ) : <p className="muted">Nothing yet. A discovery can be attached to anything here: an item, a creature, a character, a place, a door, a trigger, another discovery.</p>}
          <p className="actions">
            <label className="inline">Attach to <select value={kind} onChange={(e) => pickKind(e.target.value as Attachable | "")}>
              <option value="">Choose what kind of thing</option>
              {ATTACHABLE.map((k) => <option key={k} value={k}>{ATTACHABLE_LABELS[k]}</option>)}
            </select></label>
            {kind && (
              <>
                <select aria-label="Which one" value={thing} onChange={(e) => setThing(e.target.value)}>
                  {!things.length && <option value="">{busy ? "Looking…" : "(None here)"}</option>}
                  {things.map((t) => <option key={t.id} value={t.id}>{named(t)}</option>)}
                </select>
                <button type="button" className="secondary" disabled={!thing} onClick={attach}>Attach</button>
              </>
            )}
          </p>
        </div>
        {scope.campaignId && !scope.runId && loaded?.origin === "campaign" && <p className="mark">This campaign&apos;s</p>}
        {scope.runId && loaded?.origin === "run" && <p className="mark">This run&apos;s</p>}
        <p className="actions">
          <button type="submit" disabled={!dirty}>{loaded ? "Save discovery" : "Add discovery"}</button>
          {loaded && <button type="button" className="danger" onClick={remove}>Remove</button>}
        </p>
      </fieldset>
      {note && <p className={note.error ? "error" : "done"} role="status">{note.text}</p>}
    </form>
  );
}
