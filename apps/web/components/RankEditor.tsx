"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Action, Effect, Item, Profession, Rank, RankFields, ScopeRef } from "@wanderlust/contracts";
import { isModifierFormula } from "@wanderlust/engine/itemTypes";
import { MODIFIER_TARGET_GROUPS } from "@wanderlust/engine/modifiers";
import { afterRemoving, modifierLabel, rankLine, wouldLoop } from "@wanderlust/engine/rankCard";
import { addRank, getRank, removeRank, revertRank, saveRank } from "../app/professions-actions";
import { useConfirm } from "./Confirm";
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
        <p className="card-reads"><span className="muted small">On its card:</span> {line}</p>
        <label>Name <input required value={form.name} placeholder="Like Detective" onChange={(e) => set("name", e.target.value)} /></label>
        <label>Description <textarea value={form.description} onChange={(e) => set("description", e.target.value)} /></label>
        <fieldset className="chain">
          <legend>Where it sits</legend>
          <label>Profession
            <select value={form.profession} onChange={(e) => setForm((f) => ({ ...f, profession: e.target.value, follows: [] }))}>
              {professions.map((p) => <option key={p.id} value={p.id}>{p.fields.name}</option>)}
            </select>
          </label>
          <label>Comes after
            <select value={first ?? ""} onChange={(e) => set("follows", e.target.value ? [e.target.value, ...also.filter((a) => a !== e.target.value)] : [])}>
              <option value="">Nothing: it starts the profession</option>
              {before.map((r) => <option key={r.id} value={r.id}>{r.fields.name}</option>)}
            </select>
          </label>
          {first && (
            <>
              <p className="muted small">Also reached from:</p>
              {also.length ? (
                <ul className="plain">
                  {also.map((a) => (
                    <li key={a}>{rankName(a)} <button type="button" className="secondary small" onClick={() => set("follows", form.follows.filter((f) => f !== a))}>Unlink</button></li>
                  ))}
                </ul>
              ) : <p className="muted small">No other rank.</p>}
              <select aria-label="Also reached from another rank" value="" onChange={(e) => e.target.value && set("follows", [...form.follows, e.target.value])}>
                <option value="">Also after another rank…</option>
                {before.filter((r) => !form.follows.includes(r.id)).map((r) => <option key={r.id} value={r.id}>{r.fields.name}</option>)}
              </select>
            </>
          )}
        </fieldset>
        <fieldset className="modifiers">
          <legend>Modifiers: what holding it adds</legend>
          {form.modifiers.map((m, i) => (
            <p key={i} className="inline">
              <select aria-label="What it changes" value={m.target} onChange={(e) => set("modifiers", form.modifiers.map((x, j) => (j === i ? { ...x, target: e.target.value } : x)))}>
                {MODIFIER_TARGET_GROUPS.map(([group, opts]) => (
                  <optgroup key={group} label={group}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</optgroup>
                ))}
              </select>
              <input aria-label="By how much" className="dice" value={m.value} placeholder="+1 or 1d4" aria-invalid={!isModifierFormula(m.value)}
                onChange={(e) => set("modifiers", form.modifiers.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
              <button type="button" className="secondary small" onClick={() => set("modifiers", form.modifiers.filter((_, j) => j !== i))}>Remove</button>
            </p>
          ))}
          {form.modifiers.some((m) => !isModifierFormula(m.value)) && <p className="error small">A number or dice, like +1 or 1d4.</p>}
          <p><button type="button" className="secondary small" onClick={() => set("modifiers", [...form.modifiers, { target: "attribute:might", value: "+1" }])}>Add modifier</button></p>
        </fieldset>
        <fieldset className="starts-with">
          <legend>Items it starts with</legend>
          {form.startsWith.length ? (
            <ul className="plain">
              {form.startsWith.map((id) => (
                <li key={id}>{itemName(id)} <button type="button" className="secondary small" onClick={() => set("startsWith", form.startsWith.filter((x) => x !== id))}>Remove</button></li>
              ))}
            </ul>
          ) : <p className="muted small">None yet.</p>}
          <select aria-label="Add an item it starts with" value="" onChange={(e) => e.target.value && set("startsWith", [...form.startsWith, e.target.value])}>
            <option value="">Add an item…</option>
            {items.filter((i) => !form.startsWith.includes(i.id)).map((i) => <option key={i.id} value={i.id}>{i.fields.name}</option>)}
          </select>
        </fieldset>
        <CopiedActions list={form.actions} onChange={(l) => set("actions", l)} effects={effects} actions={actions} scope={scope} base={base} owner="rank" />
        {loaded?.origin === "changed-here" && <p className="mark">Changed in this campaign</p>}
        {scope.campaignId && loaded?.origin === "campaign" && <p className="mark">This campaign&apos;s</p>}
        <p className="actions">
          <button type="submit" disabled={!dirty}>Save</button>
          {loaded?.origin === "changed-here" && <button type="button" className="secondary" onClick={revert}>Revert to the world&apos;s</button>}
          {loaded && <button type="button" className="danger" onClick={remove}>Remove rank</button>}
        </p>
      </fieldset>
      {note && <p className={note.error ? "error" : "done"} role="status">{note.text}</p>}
    </form>
  );
}
