"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Action, Effect, Item, Profession, Rank, RankFields, ScopeRef } from "@wanderlust/contracts";
import { isModifierFormula } from "@wanderlust/engine/itemTypes";
import { useSystemLists } from "./SystemLists";
import { afterRemoving, modifierLabel, rankLine, wouldLoop } from "@wanderlust/engine/rankCard";
import { addRank, getRank, removeRank, revertRank, saveRank } from "../app/professions-actions";
import { useConfirm } from "./Confirm";
import { Button, Chip, Field, Input, Section, Select, TabbedEditor, Textarea } from "@wanderlust/ui";
import { CopiedActions } from "./ItemGear";
import { useLive } from "./useLive";

/**
 * A rank's page (F2e): what it gives (modifiers, the items it starts with, its own copies of actions) and where it sits
 * in its profession's chain: the rank it comes after (none: it starts the profession), and other ranks it's also
 * reached from. Saved with the revision it was loaded at; a save someone made meanwhile shows both values.
 */

type Key = keyof RankFields;
const KEYS: Key[] = ["name", "description", "profession", "follows", "modifiers", "startsWith", "actions"];
const LABELS: Record<Key, string> = {
  name: "Name", description: "Description", profession: "Profession", follows: "Comes after", modifiers: "Modifiers", startsWith: "Items it starts with", actions: "Actions",
};
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function RankEditor({ scope, base, url, initial, start: preset, professions, ranks, items, effects, actions }: {
  scope: ScopeRef; base: string; url: string; initial: Rank | null;
  /** A new rank's profession and the rank it comes after. */ start: { profession: string; follows: string[] };
  /** The scope's professions, ranks, items, effects and actions. */
  professions: Profession[]; ranks: Rank[]; items: Item[]; effects: Effect[]; actions: Action[];
}) {
  const lists = useSystemLists(); // V3b: what a rank's modifiers change, from the world's system
  const router = useRouter();
  const blank: RankFields = { name: "", description: "", profession: preset.profession, follows: preset.follows, modifiers: [], startsWith: [], actions: [] };
  const [loaded, setLoaded] = useState<Rank | null>(initial);
  const [form, setForm] = useState<RankFields>(initial?.fields ?? blank);
  const [conflict, setConflict] = useState<{ saved: Rank; mine: Partial<RankFields> } | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, startTransition] = useTransition();
  const confirm = useConfirm();
  const saving = useRef(false);
  const start = (work: () => Promise<void>) =>
    startTransition(async () => {
      saving.current = true;
      try { await work(); } finally { saving.current = false; }
    });
  const set = <K extends Key>(k: K, v: RankFields[K]) => setForm((f) => ({ ...f, [k]: v }));
  const changes = (): Partial<RankFields> => Object.fromEntries(KEYS.filter((k) => !same(form[k], loaded?.fields[k])).map((k) => [k, form[k]])) as Partial<RankFields>;
  const dirty = loaded ? Object.keys(changes()).length > 0 : true;

  const rankName = (id: string) => ranks.find((r) => r.id === id)?.fields.name ?? "a rank";
  const itemName = (id: string) => items.find((i) => i.id === id)?.fields.name ?? "an item";
  const professionName = (id: string) => professions.find((p) => p.id === id)?.fields.name ?? "a profession";
  const chain = ranks.map((r) => ({ id: r.id, follows: r.id === loaded?.id ? form.follows : r.fields.follows }));
  /** Ranks of its profession it could come after: not itself, nor one that comes after it. */
  const before = ranks.filter((r) => r.fields.profession === form.profession && r.id !== loaded?.id && !(loaded && wouldLoop(loaded.id, [r.id], chain)));

  useLive(url, scope, (c) => {
    if (saving.current || !loaded || c.ref.id !== loaded.id || c.ref.revision <= loaded.revision) return;
    if (c.removed) return setNote({ text: "This rank was removed.", error: true });
    if (dirty) return setNote({ text: "Someone saved a newer version. Your changes are kept; saving will ask which to keep." });
    void getRank(scope, loaded.id).then((r) => {
      if (!r.ok) return;
      setLoaded(r.value);
      setForm(r.value.fields);
      setNote({ text: "Updated just now." });
    });
  });

  const save = (over: Rank | null = loaded, mine?: Partial<RankFields>) =>
    start(async () => {
      setNote(null);
      if (!over) {
        const r = await addRank(scope, form);
        if (!r.ok) return setNote({ text: r.message, error: true });
        router.replace(`${base}/professions/ranks/${r.value.id}`);
        return;
      }
      const wanted = mine ?? changes();
      const r = await saveRank(scope, over, wanted);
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
    const next = afterRemoving(loaded.id, ranks.map((r) => ({ id: r.id, follows: r.fields.follows })));
    const after = loaded.fields.follows.map(rankName).join(" and ");
    const message = [
      next.length ? `Its next rank${next.length === 1 ? "" : "s"} (${next.map((n) => rankName(n.id)).join(", ")}) will ${after ? `come after ${after}` : `start ${professionName(loaded.fields.profession)}`}.` : "",
      "Its modifiers, starting items and actions go too. It stays in published versions.",
    ].filter(Boolean).join(" ");
    if (!(await confirm({ title: `Remove ${loaded.fields.name}?`, message, confirm: "Remove rank", danger: true }))) return;
    start(async () => {
      const r = await removeRank(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(`${base}/professions/${loaded.fields.profession}`);
    });
  };
  const revert = () =>
    loaded && start(async () => {
      const r = await revertRank(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setLoaded(r.value);
      setForm(r.value.fields);
      router.refresh();
      setNote({ text: "Back to the world's." });
    });

  const shown = (k: Key, v: unknown): string => {
    if (k === "profession") return professionName(v as string);
    if (k === "follows") return (v as string[]).map(rankName).join(", ") || "Nothing: it starts the profession";
    if (k === "modifiers") return (v as RankFields["modifiers"]).map(modifierLabel).join(", ") || "(none)";
    if (k === "startsWith") return (v as string[]).map(itemName).join(", ") || "(none)";
    if (k === "actions") return (v as RankFields["actions"]).map((a) => a.action.name).join(", ") || "(none)";
    return String(v || "(none)");
  };
  const differs = conflict ? KEYS.filter((k) => k in conflict.mine && !same(conflict.mine[k], conflict.saved.fields[k])) : [];
  const line = rankLine({ modifiers: form.modifiers.filter((m) => isModifierFormula(m.value)), items: form.startsWith.map(itemName), actions: form.actions });
  const [first, ...also] = form.follows;
  /** Tabs with unsaved changes (the Unsaved dot), against what was loaded. */
  const TAB_KEYS: [string, Key[]][] = [["overview", ["name", "description", "profession", "follows"]], ["modifiers", ["modifiers"]], ["gear", ["startsWith", "actions"]]];
  const changed = loaded ? TAB_KEYS.filter(([, ks]) => ks.some((k) => !same(form[k], loaded.fields[k]))).map(([t]) => t) : [];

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
        <TabbedEditor
          label="Rank"
          changed={changed}
          tabs={[
            {
              key: "overview",
              label: "Overview",
              content: (
                <>
                  <p className="m-0 text-small text-fg-secondary">On its card: <span className="text-fg">{line}</span></p>
                  <Section title="Overview">
                    <Field id="rank-name" label="Name"><Input id="rank-name" required value={form.name} placeholder="Like Detective" onChange={(e) => set("name", e.target.value)} /></Field>
                    <Field id="rank-description" label="Description"><Textarea id="rank-description" rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} /></Field>
                    {loaded?.origin === "changed-here" && <span><Chip tone="amber">Changed in this campaign</Chip></span>}
                    {scope.campaignId && loaded?.origin === "campaign" && <span><Chip tone="teal">This campaign&apos;s</Chip></span>}
                  </Section>
                  <Section title="Where it sits">
                    <div className="grid gap-4 md:grid-cols-2">
                      <Field id="rank-profession" label="Profession">
                        <Select id="rank-profession" value={form.profession} onChange={(e) => setForm((f) => ({ ...f, profession: e.target.value, follows: [] }))}>
                          {professions.map((p) => <option key={p.id} value={p.id}>{p.fields.name}</option>)}
                        </Select>
                      </Field>
                      <Field id="rank-after" label="Comes after">
                        <Select id="rank-after" value={first ?? ""} onChange={(e) => set("follows", e.target.value ? [e.target.value, ...also.filter((a) => a !== e.target.value)] : [])}>
                          <option value="">Nothing: it starts the profession</option>
                          {before.map((r) => <option key={r.id} value={r.id}>{r.fields.name}</option>)}
                        </Select>
                      </Field>
                    </div>
                    {first && (
                      <div className="flex flex-col gap-2">
                        <span className="text-label text-fg-secondary">Also reached from</span>
                        {also.length ? (
                          <ul className="m-0 flex list-none flex-col gap-1 p-0">
                            {also.map((a) => <li key={a} className="flex items-center gap-2">{rankName(a)} <Button kind="ghost" onClick={() => set("follows", form.follows.filter((f) => f !== a))}>Unlink</Button></li>)}
                          </ul>
                        ) : <span className="text-small text-fg-secondary">No other rank.</span>}
                        <div className="w-full md:max-w-xs"><Select aria-label="Also reached from another rank" value="" onChange={(e) => e.target.value && set("follows", [...form.follows, e.target.value])}>
                          <option value="">Also after another rank…</option>
                          {before.filter((r) => !form.follows.includes(r.id)).map((r) => <option key={r.id} value={r.id}>{r.fields.name}</option>)}
                        </Select></div>
                      </div>
                    )}
                  </Section>
                </>
              ),
            },
            {
              key: "modifiers",
              label: "Modifiers",
              content: (
                <Section title="Modifiers" description="What holding this rank adds.">
                  {form.modifiers.map((m, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <div className="w-full md:max-w-xs"><Select aria-label="What it changes" value={m.target} onChange={(e) => set("modifiers", form.modifiers.map((x, j) => (j === i ? { ...x, target: e.target.value } : x)))}>
                        {lists.modifierTargets.map(([group, opts]) => (
                          <optgroup key={group} label={group}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</optgroup>
                        ))}
                      </Select></div>
                      <Input aria-label="By how much" className="w-28!" value={m.value} placeholder="+1 or 1d4" aria-invalid={!isModifierFormula(m.value)}
                        onChange={(e) => set("modifiers", form.modifiers.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
                      <Button kind="ghost" onClick={() => set("modifiers", form.modifiers.filter((_, j) => j !== i))}>Remove</Button>
                    </div>
                  ))}
                  {form.modifiers.some((m) => !isModifierFormula(m.value)) && <span className="text-small text-danger">A number or dice, like +1 or 1d4.</span>}
                  <span><Button icon="plus" onClick={() => set("modifiers", [...form.modifiers, { target: "attribute:might", value: "+1" }])}>Add modifier</Button></span>
                </Section>
              ),
            },
            {
              key: "gear",
              label: "Starting gear and actions",
              content: (
                <>
                  <Section title="Items it starts with">
                    {form.startsWith.length ? (
                      <ul className="m-0 flex list-none flex-col gap-1 p-0">
                        {form.startsWith.map((id) => <li key={id} className="flex items-center gap-2">{itemName(id)} <Button kind="ghost" onClick={() => set("startsWith", form.startsWith.filter((x) => x !== id))}>Remove</Button></li>)}
                      </ul>
                    ) : <span className="text-small text-fg-secondary">None yet.</span>}
                    <div className="w-full md:max-w-xs"><Select aria-label="Add an item it starts with" value="" onChange={(e) => e.target.value && set("startsWith", [...form.startsWith, e.target.value])}>
                      <option value="">Add an item…</option>
                      {items.filter((i) => !form.startsWith.includes(i.id)).map((i) => <option key={i.id} value={i.id}>{i.fields.name}</option>)}
                    </Select></div>
                  </Section>
                  <CopiedActions list={form.actions} onChange={(l) => set("actions", l)} effects={effects} actions={actions} scope={scope} base={base} owner="rank" />
                </>
              ),
            },
          ]}
          actions={
            <>
              {note && <span className={note.error ? "text-small text-danger" : "text-small text-success"} role="status">{note.text}</span>}
              {loaded && <Button kind="danger" onClick={remove}>Remove rank</Button>}
              {loaded?.origin === "changed-here" && <Button onClick={revert}>Revert to the world&apos;s</Button>}
              <Button kind="primary" type="submit" disabled={!dirty}>{loaded ? "Save rank" : "Add rank"}</Button>
            </>
          }
        />
      </fieldset>
    </form>
  );
}
