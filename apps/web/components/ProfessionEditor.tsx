"use client";
import { useRef, useState, useTransition } from "react";
import { Button, Chip, Field, Input, Section, TabbedEditor, Textarea } from "@wanderlust/ui";
import { useRouter } from "next/navigation";
import type { Profession, ProfessionFields, ScopeRef } from "@wanderlust/contracts";
import { addProfession, getProfession, removeProfession, revertProfession, saveProfession } from "../app/professions-actions";
import { useConfirm } from "./Confirm";
import { useLive } from "./useLive";

/**
 * A profession's name and description (F2e); a new one also asks for its starting rank, as the frozen app does. Saved
 * with the revision it was loaded at; a save someone made meanwhile shows both values to choose between.
 */

type Key = keyof ProfessionFields;
const KEYS: Key[] = ["name", "description"];
const LABELS: Record<Key, string> = { name: "Name", description: "Description" };
const EMPTY: ProfessionFields = { name: "", description: "" };

export function ProfessionEditor({ scope, base, url, initial, ranks }: {
  scope: ScopeRef; base: string; url: string; initial: Profession | null;
  /** Its ranks' names in chain order, for the removal's refusal to name. */ ranks: string[];
}) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Profession | null>(initial);
  const [form, setForm] = useState<ProfessionFields>(initial?.fields ?? EMPTY);
  const [firstRank, setFirstRank] = useState("");
  const [conflict, setConflict] = useState<{ saved: Profession; mine: Partial<ProfessionFields> } | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, startTransition] = useTransition();
  const confirm = useConfirm();
  const saving = useRef(false);
  const start = (work: () => Promise<void>) =>
    startTransition(async () => {
      saving.current = true;
      try { await work(); } finally { saving.current = false; }
    });
  const changes = (): Partial<ProfessionFields> => Object.fromEntries(KEYS.filter((k) => form[k] !== loaded?.fields[k]).map((k) => [k, form[k]]));
  const dirty = loaded ? Object.keys(changes()).length > 0 : true;

  useLive(url, scope, (c) => {
    if (saving.current || !loaded || c.ref.id !== loaded.id || c.ref.revision <= loaded.revision) return;
    if (c.removed) return setNote({ text: "This profession was removed.", error: true });
    if (dirty) return setNote({ text: "Someone saved a newer version. Your changes are kept; saving will ask which to keep." });
    void getProfession(scope, loaded.id).then((r) => {
      if (!r.ok) return;
      setLoaded(r.value);
      setForm(r.value.fields);
      setNote({ text: "Updated just now." });
    });
  });

  const save = (over: Profession | null = loaded, mine?: Partial<ProfessionFields>) =>
    start(async () => {
      setNote(null);
      if (!over) {
        const r = await addProfession(scope, form, firstRank);
        if (!r.ok) return setNote({ text: r.message, error: true });
        router.replace(`${base}/professions/${r.value.id}`);
        return;
      }
      const wanted = mine ?? changes();
      const r = await saveProfession(scope, over, wanted);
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
    if (ranks.length) return setNote({ text: `${loaded.fields.name} still has ranks (${ranks.join(", ")}): move or remove them first.`, error: true });
    if (!(await confirm({ title: `Remove ${loaded.fields.name}?`, message: "It stays in published versions.", confirm: "Remove", danger: true }))) return;
    start(async () => {
      const r = await removeProfession(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(`${base}/professions`);
    });
  };
  const revert = () =>
    loaded && start(async () => {
      const r = await revertProfession(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setLoaded(r.value);
      setForm(r.value.fields);
      router.refresh();
      setNote({ text: "Back to the world's." });
    });

  const differs = conflict ? KEYS.filter((k) => k in conflict.mine && conflict.mine[k] !== conflict.saved.fields[k]) : [];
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
                <span>{conflict.mine[k] || "(none)"}</span>
                <span>{conflict.saved.fields[k] || "(none)"}</span>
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
          label="Profession"
          changed={dirty && loaded ? ["profession"] : []}
          tabs={[{
            key: "profession",
            label: "Profession",
            content: (
              <Section title="Overview">
                <Field id="profession-name" label="Name"><Input id="profession-name" required value={form.name} placeholder="Like Law Enforcement" onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
                <Field id="profession-description" label="Description"><Textarea id="profession-description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
                {!loaded && <Field id="profession-first" label="Starting rank"><Input id="profession-first" required value={firstRank} placeholder="Like Beat Cop" onChange={(e) => setFirstRank(e.target.value)} /></Field>}
                {loaded?.origin === "changed-here" && <span><Chip tone="amber">Changed in this campaign</Chip></span>}
                {scope.campaignId && loaded?.origin === "campaign" && <span><Chip tone="teal">This campaign&apos;s</Chip></span>}
              </Section>
            ),
          }]}
          actions={
            <>
              {note && <span className={note.error ? "text-small text-danger" : "text-small text-success"} role="status">{note.text}</span>}
              {loaded && <Button kind="danger" onClick={remove}>Remove</Button>}
              {loaded?.origin === "changed-here" && <Button onClick={revert}>Revert to the world&apos;s</Button>}
              <Button kind="primary" type="submit" disabled={!dirty}>{loaded ? "Save profession" : "Add profession"}</Button>
            </>
          }
        />
      </fieldset>
    </form>
  );
}
