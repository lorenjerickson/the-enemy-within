"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Script, ScriptFields, ScopeRef } from "@wanderlust/contracts";
import { addScript, getScript, removeScript, revertScript, saveScript } from "../app/scripts-actions";
import { useConfirm } from "./Confirm";
import { ScriptEditor, type LibraryScript } from "./ScriptEditor";
import { useLive } from "./useLive";

/**
 * A library script (F2f): its name, what it does, and the script in the script editor, as the frozen app's form.
 * Saved with the revision it was loaded at; a save someone made meanwhile shows both versions to choose between.
 */

type Key = keyof ScriptFields;
const KEYS: Key[] = ["name", "description", "source"];
const LABELS: Record<Key, string> = { name: "Name", description: "What it does", source: "Script" };
const EMPTY: ScriptFields = { name: "", description: "", source: "" };

export function ScriptForm({ scope, base, url, initial, library, runBy }: {
  scope: ScopeRef; base: string; url: string; initial: Script | null;
  /** The other scripts here, for suggestions. */ library: LibraryScript[];
  /** The scripts that run this one, for the removal's warning. */ runBy: string[];
}) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Script | null>(initial);
  const [form, setForm] = useState<ScriptFields>(initial?.fields ?? EMPTY);
  const [editorKey, setEditorKey] = useState(0);
  const [conflict, setConflict] = useState<{ saved: Script; mine: Partial<ScriptFields> } | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, startTransition] = useTransition();
  const confirm = useConfirm();
  const saving = useRef(false);
  const start = (work: () => Promise<void>) =>
    startTransition(async () => {
      saving.current = true;
      try { await work(); } finally { saving.current = false; }
    });
  const changes = (): Partial<ScriptFields> => Object.fromEntries(KEYS.filter((k) => form[k] !== loaded?.fields[k]).map((k) => [k, form[k]]));
  const dirty = loaded ? Object.keys(changes()).length > 0 : true;
  /** Sets the whole form, the editor's text included (it reads its text once, so it starts again). */
  const show = (f: ScriptFields) => { setForm(f); setEditorKey((k) => k + 1); };

  useLive(url, scope, (c) => {
    if (saving.current || !loaded || c.ref.id !== loaded.id || c.ref.revision <= loaded.revision) return;
    if (c.removed) return setNote({ text: "This script was removed.", error: true });
    if (dirty) return setNote({ text: "Someone saved a newer version. Your changes are kept; saving will ask which to keep." });
    void getScript(scope, loaded.id).then((r) => {
      if (!r.ok) return;
      setLoaded(r.value);
      show(r.value.fields);
      setNote({ text: "Updated just now." });
    });
  });

  const save = (over: Script | null = loaded, mine?: Partial<ScriptFields>) =>
    start(async () => {
      setNote(null);
      if (!over) {
        const r = await addScript(scope, form);
        if (!r.ok) return setNote({ text: r.message, error: true });
        router.replace(`${base}/scripts/${r.value.id}`);
        return;
      }
      const wanted = mine ?? changes();
      const r = await saveScript(scope, over, wanted);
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
    const warning = runBy.length
      ? `${runBy.join(", ")} ${runBy.length === 1 ? "runs" : "run"} it, and won't find it once it's gone. It stays in published versions.`
      : "It stays in published versions.";
    if (!(await confirm({ title: `Remove ${loaded.fields.name}?`, message: warning, confirm: "Remove", danger: true }))) return;
    start(async () => {
      const r = await removeScript(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(`${base}/scripts`);
    });
  };
  const revert = () =>
    loaded && start(async () => {
      const r = await revertScript(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setLoaded(r.value);
      show(r.value.fields);
      router.refresh();
      setNote({ text: "Back to the world's." });
    });

  const differs = conflict ? KEYS.filter((k) => k in conflict.mine && conflict.mine[k] !== conflict.saved.fields[k]) : [];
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
                <span className={k === "source" ? "code" : undefined}>{conflict.mine[k] || "(none)"}</span>
                <span className={k === "source" ? "code" : undefined}>{conflict.saved.fields[k] || "(none)"}</span>
              </div>
            ))}
            <span />
            <span><button type="button" onClick={() => save(conflict.saved, conflict.mine)} disabled={busy}>Keep mine</button></span>
            <span><button type="button" className="secondary" disabled={busy}
              onClick={() => { show(conflict.saved.fields); setConflict(null); setNote(null); }}>Take theirs</button></span>
          </div>
        </section>
      )}
      <fieldset disabled={busy}>
        <label>Name <input required value={form.name} placeholder="Like Open the vault" onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>What it does (shown when picking it) <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        <div className="field-block">
          <span>Script</span>
          <ScriptEditor key={editorKey} value={form.source} onChange={(source) => setForm((f) => ({ ...f, source }))}
            library={library} disabled={busy} />
        </div>
        {loaded?.origin === "changed-here" && <p className="mark">Changed in this campaign</p>}
        {scope.campaignId && loaded?.origin === "campaign" && <p className="mark">This campaign&apos;s</p>}
        <p className="actions">
          <button type="submit" disabled={!dirty}>Save script</button>
          {loaded?.origin === "changed-here" && <button type="button" className="secondary" onClick={revert}>Revert to the world&apos;s</button>}
          {loaded && <button type="button" className="danger" onClick={remove}>Remove</button>}
        </p>
      </fieldset>
      {note && <p className={note.error ? "error" : "done"} role="status">{note.text}</p>}
    </form>
  );
}
