"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Level, Location, LocationFields, ScopeRef } from "@wanderlust/contracts";
import { addLevel, addLocation, getLocation, removeLocation, revertLocation, saveLocation } from "../app/maps-actions";
import { useConfirm, usePrompt } from "./Confirm";
import { useLive } from "./useLive";

/**
 * A location's name, description and the location it's inside (F4a); saved with the revision it was loaded at. The
 * parent offered never includes the location itself or one inside it (the API refuses those too).
 */

type Key = keyof LocationFields;
const KEYS: Key[] = ["name", "description", "parent"];

export function LocationForm({ scope, base, url, initial, parents, parent }: {
  scope: ScopeRef; base: string; url: string; initial: Location | null;
  /** Where it can go: every other location but those inside it, with their full names ("Altdorf › The Sleeping Dog"). */
  parents: { id: string; name: string }[];
  /** A new location's parent, when it's added from inside another. */
  parent?: string | null;
}) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Location | null>(initial);
  const [form, setForm] = useState<LocationFields>(initial?.fields ?? { name: "", description: "", parent: parent ?? null });
  const [conflict, setConflict] = useState<{ saved: Location; mine: Partial<LocationFields> } | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, startTransition] = useTransition();
  const confirm = useConfirm();
  const saving = useRef(false);
  const start = (work: () => Promise<void>) =>
    startTransition(async () => {
      saving.current = true;
      try { await work(); } finally { saving.current = false; }
    });
  const changes = (): Partial<LocationFields> => Object.fromEntries(KEYS.filter((k) => form[k] !== loaded?.fields[k]).map((k) => [k, form[k]]));
  const dirty = loaded ? Object.keys(changes()).length > 0 : true;

  useLive(url, scope, (c) => {
    if (saving.current || !loaded || c.ref.id !== loaded.id || c.ref.revision <= loaded.revision) return;
    if (c.removed) return setNote({ text: "This location was removed.", error: true });
    if (dirty) return setNote({ text: "Someone saved a newer version. Your changes are kept; saving will ask which to keep." });
    void getLocation(scope, loaded.id).then((r) => {
      if (!r.ok) return;
      setLoaded(r.value);
      setForm(r.value.fields);
      setNote({ text: "Updated just now." });
    });
  });

  const save = (over: Location | null = loaded, mine?: Partial<LocationFields>) =>
    start(async () => {
      setNote(null);
      if (!over) {
        const r = await addLocation(scope, form);
        if (!r.ok) return setNote({ text: r.message, error: true });
        router.replace(`${base}/maps/${r.value.id}`);
        return;
      }
      const wanted = mine ?? changes();
      const r = await saveLocation(scope, over, wanted);
      if (r.ok) {
        setLoaded(r.value);
        setForm(r.value.fields);
        setConflict(null);
        router.refresh();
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
    if (!loaded) return;
    if (!(await confirm({ title: `Remove ${loaded.fields.name}?`, message: "It stays in published versions.", confirm: "Remove", danger: true }))) return;
    start(async () => {
      const r = await removeLocation(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(form.parent ? `${base}/maps/${form.parent}` : `${base}/maps`);
    });
  };
  const revert = () =>
    loaded && start(async () => {
      const r = await revertLocation(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setLoaded(r.value);
      setForm(r.value.fields);
      router.refresh();
      setNote({ text: "Back to the world's." });
    });

  const nameOf = (id: string | null | undefined) => (id ? parents.find((p) => p.id === id)?.name ?? "A location" : "(Top level)");
  return (
    <form className="item-form" onSubmit={(e) => { e.preventDefault(); save(); }} aria-busy={busy}>
      {conflict && (
        <section className="note" role="alert">
          <p><strong>{conflict.saved.fields.name} was changed while you were editing.</strong></p>
          <div className="both">
            <span />
            <span className="head">Yours</span>
            <span className="head">Saved</span>
            {KEYS.filter((k) => k in conflict.mine && conflict.mine[k] !== conflict.saved.fields[k]).map((k) => (
              <div key={k} className="both-row">
                <span className="field">{k === "parent" ? "Inside" : k === "name" ? "Name" : "Description"}</span>
                <span>{k === "parent" ? nameOf(conflict.mine.parent) : conflict.mine[k] || "(none)"}</span>
                <span>{k === "parent" ? nameOf(conflict.saved.fields.parent) : conflict.saved.fields[k] || "(none)"}</span>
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
        <label>Name <input required value={form.name} placeholder="Like The Sleeping Dog" onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>Description <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        <label>Inside
          <select value={form.parent ?? ""} onChange={(e) => setForm({ ...form, parent: e.target.value || null })}>
            <option value="">(Top level)</option>
            {parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        {loaded?.origin === "changed-here" && <p className="mark">Changed in this campaign</p>}
        {scope.campaignId && loaded?.origin === "campaign" && <p className="mark">This campaign&apos;s</p>}
        <p className="actions">
          <button type="submit" disabled={!dirty}>{loaded ? "Save" : "Add location"}</button>
          {loaded?.origin === "changed-here" && <button type="button" className="secondary" onClick={revert}>Revert to the world&apos;s</button>}
          {loaded && <button type="button" className="danger" onClick={remove}>Remove</button>}
        </p>
      </fieldset>
      {note && <p className={note.error ? "error" : "done"} role="status">{note.text}</p>}
    </form>
  );
}

/**
 * A location's levels, top to bottom as a building reads (F4a): each opens its page; a new level goes above or below
 * one, asked for by name in the app's dialog.
 */
export function LevelList({ scope, base, location, levels }: {
  scope: ScopeRef; base: string; location: string;
  /** Bottom to top, as the API answers them. */
  levels: Pick<Level, "id" | "origin" | "mapUrl" | "fields">[];
}) {
  const router = useRouter();
  const prompt = usePrompt();
  const [note, setNote] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  const add = async (place: { next: string; side: "above" | "below" } | null, nextName?: string) => {
    const title = place ? `New level ${place.side} ${nextName}` : "New level";
    const name = await prompt({ title, label: "Name", confirm: "Add level", maxLength: 120 });
    if (!name?.trim()) return;
    startTransition(async () => {
      const r = await addLevel(scope, { name: name.trim(), location }, place);
      if (!r.ok) return setNote(r.message);
      router.push(`${base}/maps/levels/${r.value.id}`);
    });
  };
  const top = [...levels].reverse();
  return (
    <section aria-busy={busy}>
      <h3>Levels</h3>
      {top.length ? (
        <ol className="levels">
          {top.map((l) => (
            <li key={l.id}>
              <a href={`${base}/maps/levels/${l.id}`} className="level-name">{l.fields.name}</a>
              <span className="muted">{l.fields.perspective === "scenic" ? "Scenic" : l.fields.perspective === "portrait" ? "Side-on" : "Overhead"}
                {l.mapUrl ? (l.fields.pixelsPerFoot ? "" : " · scale not set") : " · no map image"}</span>
              {scope.campaignId && l.origin === "changed-here" && <span className="mark">Changed in this campaign</span>}
              {scope.campaignId && l.origin === "campaign" && <span className="mark">This campaign&apos;s</span>}
              <span className="actions end">
                <button type="button" className="secondary small" disabled={busy} onClick={() => add({ next: l.id, side: "above" }, l.fields.name)}>Add above</button>
                <button type="button" className="secondary small" disabled={busy} onClick={() => add({ next: l.id, side: "below" }, l.fields.name)}>Add below</button>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="actions"><span className="muted">No levels yet. A level is one map: a floor, a cellar, a clearing.</span>
          <button type="button" disabled={busy} onClick={() => add(null)}>Add level</button></p>
      )}
      {note && <p className="error" role="status">{note}</p>}
    </section>
  );
}
