"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ATTACHABLE, ATTACHABLE_LABELS, DEADLINE_UNITS, DEFAULT_RECIPIENT, GRANT_LABELS, PATH_KINDS, PATH_LABELS, type Path, type PathKind, RECIPIENTS, RECIPIENT_LABELS, VERACITIES,
  type Attachable, type AttachableThing, type AttachedName, type Discovery, type DeadlineUnit, type Grant, type GrantKind, type ScopeRef, type Veracity,
} from "@wanderlust/contracts";
import { REVEAL_HOWS, REVEAL_HOW_LABELS, type Reveal, type RevealHow, type RunCheck } from "@wanderlust/contracts";
import { MODIFIER_TARGET_GROUPS, isModifierTarget, targetLabel } from "@wanderlust/engine/modifiers";
import { addDiscovery, attachableThings, removeDiscovery, saveDiscovery, revealDiscovery, retractReveal, rollCheck } from "../app/discoveries-actions";
import { useConfirm } from "./Confirm";

/**
 * A discovery (F5a): its name, what players read once they know it, what only the GM reads, and what it's attached
 * to (anything here, DR13). One made in a layer below this one (the world's, in a campaign or a run) is shown, not
 * changed (Q16): the GM adds their own that links to it.
 */

type Form = { name: string; text: string; gmText: string; on: AttachedName[]; grants: Grant[]; paths: Path[] };
const formOf = (d: Discovery | null, preset: AttachedName | null): Form =>
  d ? { name: d.fields.name, text: d.fields.text, gmText: d.fields.gmText, on: d.on, grants: d.fields.grants, paths: d.fields.paths } : { name: "", text: "", gmText: "", on: preset ? [preset] : [], grants: [], paths: [] };
const same = (a: Form, b: Form) => a.name === b.name && a.text === b.text && a.gmText === b.gmText && a.on.map((o) => o.id).join() === b.on.map((o) => o.id).join()
  && JSON.stringify(a.grants) === JSON.stringify(b.grants) && JSON.stringify(a.paths) === JSON.stringify(b.paths);

/** F5c: what the GM can point a grant at here. */
export type GrantChoices = { items: { id: string; name: string }[]; places: { kind: "location" | "level"; id: string; name: string }[]; objectives: { id: string; name: string }[] };
const VERACITY_LABELS: Record<Veracity, string> = { truth: "The truth", belief: "A belief (sincerely held)", rumor: "A rumour", falsehood: "A falsehood (a lie)" };
const lasting = (g: { lasts: { amount: number; unit: DeadlineUnit } | null }) => (g.lasts ? `for ${g.lasts.amount} ${g.lasts.unit}` : "for good");
/** One grant in a line, as the GM reads it. */
export function grantLine(g: Grant, names: Record<string, string>): string {
  const n = (id: string) => names[id] ?? "Gone";
  const to = RECIPIENT_LABELS[g.to].toLowerCase();
  switch (g.kind) {
    case "item": return `${g.quantity > 1 ? `${g.quantity} × ` : ""}${n(g.item)}, to ${to}`;
    case "modifier": return `${isModifierTarget(g.target) ? targetLabel(g.target) : g.target} ${g.value} ${lasting(g)}, to ${to}`;
    case "knowledge": return `Knowing ${n(g.place.id)}${g.area ? ` (part of it, ${g.area.a.x},${g.area.a.y} to ${g.area.b.x},${g.area.b.y} ft)` : ""}, to ${to}`;
    case "assertion": return `"${g.statement}"${g.holder ? `, from ${g.holder}` : ""}${g.subject ? `, about ${n(g.subject.id)}` : ""} (${VERACITY_LABELS[g.veracity].toLowerCase()}), to ${to}`;
    case "objective": return `The objective ${n(g.objective)}, to ${to}`;
  }
}
const named = (o: { name: string; where: string | null }) => (o.where ? `${o.name} (${o.where})` : o.name);

export function DiscoveryForm({ scope, base, initial, preset, inherited, choices }: {
  scope: ScopeRef; base: string; initial: Discovery | null;
  /** For "New discovery here": the thing it starts attached to. */ preset: AttachedName | null;
  /** Made below this scope: whose it is, so it's read only here. */ inherited: string | null;
  choices: GrantChoices;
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
      if (unfinished(form.paths)) return setNote({ text: "Choose who or what each way it's revealed is about.", error: true });
      const fields = { name: form.name, text: form.text, gmText: form.gmText, on: form.on.map((o) => ({ kind: o.kind, id: o.id })), grants: form.grants, paths: form.paths };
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
        <p><strong>How it&apos;s revealed</strong></p>
        <ul>{form.paths.map((x, i) => <li key={i}>{pathLine(x, loaded?.names ?? {})}</li>)}<Triggers loaded={loaded} base={base} /><li>By you, at the table</li></ul>
        <p><strong>What it gives</strong></p>
        {form.grants.length ? <ul>{form.grants.map((g, i) => <li key={i}>{grantLine(g, loaded?.names ?? {})}</li>)}</ul> : <p className="muted">Nothing.</p>}
        <Completes loaded={loaded} base={base} />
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
        <PathsEditor scope={scope} paths={form.paths} names={loaded?.names ?? {}} choices={choices} triggers={<Triggers loaded={loaded} base={base} />} onChange={(paths) => setForm({ ...form, paths })} />
        <GrantsEditor scope={scope} grants={form.grants} names={loaded?.names ?? {}} choices={choices} onChange={(grants) => setForm({ ...form, grants })} />
        <Completes loaded={loaded} base={base} />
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

/** The objectives this discovery completes when revealed: set on each objective (F5b), shown here (F5c decision 3). */
function Completes({ loaded, base }: { loaded: Discovery | null; base: string }) {
  if (!loaded?.completes.length) return null;
  return (
    <div className="field-block">
      <span>Completes</span>
      <p>{loaded.completes.map((o, i) => <span key={o.id}>{i ? ", " : ""}<a href={`${base}/objectives/${o.id}`}>{o.name}</a></span>)}</p>
      <p className="muted">Set on each objective, under &quot;Completed by revealing&quot;.</p>
    </div>
  );
}

const blankGrant = (kind: GrantKind, c: GrantChoices): Grant | null => {
  const to = DEFAULT_RECIPIENT[kind];
  switch (kind) {
    case "item": return c.items[0] ? { kind, item: c.items[0].id, quantity: 1, to } : null;
    case "modifier": return { kind, target: "attribute:might", value: "+1", lasts: null, to };
    case "knowledge": return c.places[0] ? { kind, place: { kind: c.places[0].kind, id: c.places[0].id }, area: null, to } : null;
    case "assertion": return { kind, subject: null, statement: "", holder: "", veracity: "truth", to };
    case "objective": return c.objectives[0] ? { kind, objective: c.objectives[0].id, to } : null;
  }
};

/** F5c: "What it gives": each grant's own fields and who receives it; added by kind, moved up or down, removed. */
function GrantsEditor({ scope, grants, names, choices, onChange }: {
  scope: ScopeRef; grants: Grant[]; names: Record<string, string>; choices: GrantChoices; onChange: (g: Grant[]) => void;
}) {
  const [adding, setAdding] = useState<GrantKind | "">("");
  const put = (i: number, g: Grant) => onChange(grants.map((x, j) => (j === i ? g : x)));
  const move = (i: number, by: number) => { const next = [...grants]; const [g] = next.splice(i, 1); next.splice(i + by, 0, g!); onChange(next); };
  const missing: Partial<Record<GrantKind, string>> = { item: "No items here yet.", knowledge: "No locations here yet.", objective: "No objectives here yet." };
  return (
    <div className="field-block">
      <span>What it gives when revealed</span>
      {grants.length === 0 && <p className="muted">Nothing yet. A discovery can give items, a modifier, knowledge of a place, an assertion or an objective.</p>}
      <ol className="structure-list grants">
        {grants.map((g, i) => (
          <li key={i}>
            <div className="grant">
              <strong>{GRANT_LABELS[g.kind]}</strong>
              <GrantFields scope={scope} g={g} names={names} choices={choices} onChange={(x) => put(i, x)} />
              <p className="actions">
                <label className="inline">Who receives it <select value={g.to} onChange={(e) => put(i, { ...g, to: e.target.value as Grant["to"] })}>
                  {RECIPIENTS.map((r) => <option key={r} value={r}>{RECIPIENT_LABELS[r]}</option>)}
                </select></label>
                <button type="button" className="secondary small" disabled={i === 0} onClick={() => move(i, -1)}>Up</button>
                <button type="button" className="secondary small" disabled={i === grants.length - 1} onClick={() => move(i, 1)}>Down</button>
                <button type="button" className="secondary small" onClick={() => onChange(grants.filter((_, j) => j !== i))}>Take it off</button>
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className="actions">
        <select aria-label="Kind of grant" value={adding} onChange={(e) => setAdding(e.target.value as GrantKind | "")}>
          <option value="">Choose what it gives</option>
          {(Object.keys(GRANT_LABELS) as GrantKind[]).map((k) => <option key={k} value={k}>{GRANT_LABELS[k]}</option>)}
        </select>
        <button type="button" className="secondary" disabled={!adding || !blankGrant(adding, choices)} onClick={() => { const g = adding && blankGrant(adding, choices); if (g) onChange([...grants, g]); setAdding(""); }}>Add</button>
        {adding && !blankGrant(adding, choices) && <span className="muted">{missing[adding]}</span>}
      </p>
    </div>
  );
}

function GrantFields({ scope, g, names, choices, onChange }: { scope: ScopeRef; g: Grant; names: Record<string, string>; choices: GrantChoices; onChange: (g: Grant) => void }) {
  const num = (v: string, min = 0) => Math.max(min, Math.round(Number(v) || 0));
  switch (g.kind) {
    case "item":
      return (
        <p className="actions">
          <label className="inline">Item <select value={g.item} onChange={(e) => onChange({ ...g, item: e.target.value })}>
            {choices.items.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select></label>
          <label className="inline">How many <input type="number" className="short" min={1} value={g.quantity} onChange={(e) => onChange({ ...g, quantity: num(e.target.value, 1) })} /></label>
        </p>
      );
    case "modifier":
      return (
        <p className="actions">
          <select aria-label="What it changes" value={g.target} onChange={(e) => onChange({ ...g, target: e.target.value })}>
            {MODIFIER_TARGET_GROUPS.map(([group, opts]) => <optgroup key={group} label={group}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</optgroup>)}
          </select>
          <input aria-label="By how much" className="short" value={g.value} placeholder="+1" onChange={(e) => onChange({ ...g, value: e.target.value })} />
          <label className="inline"><input type="checkbox" checked={!g.lasts} onChange={(e) => onChange({ ...g, lasts: e.target.checked ? null : { amount: 1, unit: "days" } })} /> For good</label>
          {g.lasts && (
            <>
              <input type="number" aria-label="For how long" className="short" min={1} value={g.lasts.amount} onChange={(e) => onChange({ ...g, lasts: { ...g.lasts!, amount: num(e.target.value, 1) } })} />
              <select aria-label="Unit" value={g.lasts.unit} onChange={(e) => onChange({ ...g, lasts: { ...g.lasts!, unit: e.target.value as DeadlineUnit } })}>
                {DEADLINE_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
              <span className="muted">of game time</span>
            </>
          )}
        </p>
      );
    case "knowledge": {
      const key = `${g.place.kind}:${g.place.id}`;
      return (
        <>
          <p className="actions">
            <label className="inline">Place <select value={key} onChange={(e) => { const [kind, id] = e.target.value.split(":"); onChange({ ...g, place: { kind: kind as "location" | "level", id: id! }, area: kind === "level" ? g.area : null }); }}>
              {choices.places.map((x) => <option key={x.id} value={`${x.kind}:${x.id}`}>{x.name}</option>)}
            </select></label>
            {g.place.kind === "level" && (
              <label className="inline"><input type="checkbox" checked={!!g.area} onChange={(e) => onChange({ ...g, area: e.target.checked ? { a: { x: 0, y: 0 }, b: { x: 10, y: 10 } } : null })} /> Only part of it</label>
            )}
          </p>
          {g.area && (
            <p className="actions">
              <span className="muted">From</span>
              {(["a", "b"] as const).map((end) => (
                <span key={end} className="inline">
                  {end === "b" && <span className="muted">to </span>}
                  <input type="number" aria-label={`${end === "a" ? "From" : "To"} x in feet`} className="short" value={g.area![end].x} onChange={(e) => onChange({ ...g, area: { ...g.area!, [end]: { ...g.area![end], x: num(e.target.value) } } })} />
                  <input type="number" aria-label={`${end === "a" ? "From" : "To"} y in feet`} className="short" value={g.area![end].y} onChange={(e) => onChange({ ...g, area: { ...g.area!, [end]: { ...g.area![end], y: num(e.target.value) } } })} />
                </span>
              ))}
              <span className="muted">feet, across and down</span>
            </p>
          )}
        </>
      );
    }
    case "assertion":
      return (
        <>
          <label>What it says <textarea rows={2} value={g.statement} placeholder="Like The [[Skeleton]] was the duke's guard." onChange={(e) => onChange({ ...g, statement: e.target.value })} /></label>
          <p className="muted">Put a name in double square brackets, like [[Golden ring]], to link to that thing here.</p>
          <p className="actions">
            <label className="inline">Told by (players see this) <input value={g.holder} placeholder="Like The innkeeper" onChange={(e) => onChange({ ...g, holder: e.target.value })} /></label>
            <label className="inline">It&apos;s (only you see this) <select value={g.veracity} onChange={(e) => onChange({ ...g, veracity: e.target.value as Veracity })}>
              {VERACITIES.map((v) => <option key={v} value={v}>{VERACITY_LABELS[v]}</option>)}
            </select></label>
          </p>
          <SubjectPicker scope={scope} subject={g.subject} names={names} onChange={(subject) => onChange({ ...g, subject })} />
        </>
      );
    case "objective":
      return (
        <p className="actions">
          <label className="inline">Assigns <select value={g.objective} onChange={(e) => onChange({ ...g, objective: e.target.value })}>
            {choices.objectives.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select></label>
        </p>
      );
  }
}

/** What an assertion is about: the world at large, or one thing here, picked by kind and name. */
function SubjectPicker({ scope, subject, names, onChange, label = "About", kinds = ATTACHABLE, none = "The world at large" }: {
  scope: ScopeRef; subject: { kind: string; id: string } | null; names: Record<string, string>; onChange: (s: { kind: string; id: string } | null) => void;
  label?: string; kinds?: readonly Attachable[]; /** No choice of nothing: one must be chosen. */ none?: string | null;
}) {
  const [kind, setKind] = useState<Attachable | "">((subject?.kind as Attachable) ?? "");
  const [things, setThings] = useState<AttachableThing[] | null>(null);
  const [, start] = useTransition();
  const load = (k: Attachable | "") => {
    setKind(k);
    setThings(null);
    if (!k) return onChange(null);
    start(async () => {
      const r = await attachableThings(scope, k);
      if (r.ok) setThings(r.value);
    });
  };
  return (
    <p className="actions">
      <label className="inline">{label} <select value={kind} onChange={(e) => load(e.target.value as Attachable | "")}>
        <option value="">{none ?? "Choose what kind"}</option>
        {kinds.map((k) => <option key={k} value={k}>{ATTACHABLE_LABELS[k]}</option>)}
      </select></label>
      {kind && (things ? (
        <select aria-label="Which one" value={subject?.kind === kind ? subject.id : ""} onChange={(e) => onChange(e.target.value ? { kind, id: e.target.value } : null)}>
          <option value="">{things.length ? "Choose one" : "(None here)"}</option>
          {things.map((t) => <option key={t.id} value={t.id}>{named(t)}</option>)}
        </select>
      ) : subject?.kind === kind ? <span>{names[subject.id] ?? "…"} <button type="button" className="secondary small" onClick={() => load(kind)}>Change</button></span> : <span className="muted">Looking…</span>)}
    </p>
  );
}

/** F5d: one way it's revealed, in a line, as the GM reads it. */
function pathLine(x: Path, names: Record<string, string>): string {
  const n = (id: string) => names[id] ?? "Gone";
  const how = x.kind === "npc" ? `Talking to ${n(x.character)}` : x.kind === "objective" ? `When ${n(x.objective)} is ${x.when}`
    : x.kind === "proximity" ? `Coming within ${x.feet} ft` : x.kind === "encounter" ? `Meeting ${n(x.who.id)}` : x.kind === "interact" ? `Interacting with ${n(x.thing.id)}`
    : x.kind === "possession" ? `Getting hold of ${n(x.item)}` : `Equipping ${n(x.item)}`;
  if (!x.check) return `${how}, automatically`;
  const roll = isModifierTarget(x.check.roll) ? targetLabel(x.check.roll) : x.check.roll;
  return `${how}, on a ${roll} total of ${x.check.to === null ? `${x.check.from} or more` : `${x.check.from} to ${x.check.to}`}`;
}

/** The map triggers that reveal it, set on each trigger. */
function Triggers({ loaded, base }: { loaded: Discovery | null; base: string }) {
  if (!loaded?.triggers.length) return null;
  return <>{loaded.triggers.map((t) => <li key={t.id}>The map trigger <a href={`${base}/maps/levels/${t.level}`}>{t.name}</a> (set on the trigger)</li>)}</>;
}

const ROLLABLE = MODIFIER_TARGET_GROUPS.filter(([group]) => group === "Attributes" || group === "Skills");
const NONE = "00000000-0000-0000-0000-000000000000";
const blankPath = (kind: PathKind, c: GrantChoices): Path => {
  const check = null;
  switch (kind) {
    case "npc": return { kind, character: "", check };
    case "objective": return { kind, objective: c.objectives[0]?.id ?? "", when: "completed", check };
    case "proximity": return { kind, feet: 10, check };
    case "encounter": return { kind, who: { kind: "creature", id: "" }, check };
    case "interact": return { kind, thing: { kind: "", id: "" }, check };
    case "possession": case "equipping": return { kind, item: c.items[0]?.id ?? "", check };
  }
};
/** A path still missing who or what it's about. */
export const unfinished = (paths: Path[]) => paths.some((x) =>
  (x.kind === "npc" && !x.character) || (x.kind === "objective" && !x.objective) || (x.kind === "encounter" && !x.who.id) || (x.kind === "interact" && !x.thing.id)
  || ((x.kind === "possession" || x.kind === "equipping") && !x.item));
void NONE;

/** F5d: "How it's revealed": each way, automatic or behind a check; the GM can always reveal it by hand. */
function PathsEditor({ scope, paths, names, choices, triggers, onChange }: {
  scope: ScopeRef; paths: Path[]; names: Record<string, string>; choices: GrantChoices; triggers: React.ReactNode; onChange: (p: Path[]) => void;
}) {
  const [adding, setAdding] = useState<PathKind | "">("");
  const put = (i: number, x: Path) => onChange(paths.map((y, j) => (j === i ? x : y)));
  const num = (v: string) => Math.round(Number(v) || 0);
  return (
    <div className="field-block">
      <span>How it&apos;s revealed</span>
      <p className="muted">You can always reveal it by hand at the table. Add the ways play reveals it, automatically or on a check.</p>
      <ul>{triggers}</ul>
      <ol className="structure-list grants">
        {paths.map((x, i) => (
          <li key={i}>
            <div className="grant">
              <strong>{PATH_LABELS[x.kind]}</strong>
              {x.kind === "npc" && <SubjectPicker scope={scope} label="Whom" kinds={["character"]} none={null} names={names} subject={x.character ? { kind: "character", id: x.character } : null} onChange={(t) => put(i, { ...x, character: t?.id ?? "" })} />}
              {x.kind === "encounter" && <SubjectPicker scope={scope} label="Whom" kinds={["creature", "character"]} none={null} names={names} subject={x.who.id ? x.who : null} onChange={(t) => put(i, { ...x, who: t ? { kind: t.kind as "creature" | "character", id: t.id } : { kind: "creature", id: "" } })} />}
              {x.kind === "interact" && <SubjectPicker scope={scope} label="With" none={null} names={names} subject={x.thing.id ? x.thing : null} onChange={(t) => put(i, { ...x, thing: t ?? { kind: "", id: "" } })} />}
              {x.kind === "proximity" && <p className="actions"><label className="inline">Within <input type="number" className="short" min={0} value={x.feet} onChange={(e) => put(i, { ...x, feet: Math.max(0, num(e.target.value)) })} /> feet of where it is</label></p>}
              {x.kind === "objective" && (
                <p className="actions">
                  <label className="inline">When <select value={x.objective} onChange={(e) => put(i, { ...x, objective: e.target.value })}>{choices.objectives.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
                  <label className="inline">is <select value={x.when} onChange={(e) => put(i, { ...x, when: e.target.value as "assigned" | "completed" })}><option value="assigned">assigned</option><option value="completed">completed</option></select></label>
                </p>
              )}
              {(x.kind === "possession" || x.kind === "equipping") && (
                <p className="actions"><label className="inline">Item <select value={x.item} onChange={(e) => put(i, { ...x, item: e.target.value })}>{choices.items.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label></p>
              )}
              <p className="actions">
                <label className="inline"><input type="checkbox" checked={!!x.check} onChange={(e) => put(i, { ...x, check: e.target.checked ? { roll: "skill:perception", from: 12, to: null } : null })} /> Needs a check</label>
                {x.check && (
                  <>
                    <select aria-label="What's rolled" value={x.check.roll} onChange={(e) => put(i, { ...x, check: { ...x.check!, roll: e.target.value } })}>
                      {ROLLABLE.map(([group, opts]) => <optgroup key={group} label={group}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</optgroup>)}
                    </select>
                    <label className="inline">total from <input type="number" className="short" value={x.check.from} onChange={(e) => put(i, { ...x, check: { ...x.check!, from: num(e.target.value) } })} /></label>
                    <label className="inline">to <input type="number" className="short" placeholder="and up" value={x.check.to ?? ""} onChange={(e) => put(i, { ...x, check: { ...x.check!, to: e.target.value === "" ? null : num(e.target.value) } })} /></label>
                    <span className="muted">(leave the end empty for &quot;and up&quot;)</span>
                  </>
                )}
                {!x.check && <span className="muted">Revealed automatically</span>}
                <button type="button" className="secondary small" onClick={() => onChange(paths.filter((_, j) => j !== i))}>Take it off</button>
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className="actions">
        <select aria-label="Way it's revealed" value={adding} onChange={(e) => setAdding(e.target.value as PathKind | "")}>
          <option value="">Choose a way it&apos;s revealed</option>
          {PATH_KINDS.map((k) => <option key={k} value={k} disabled={(k === "objective" && !choices.objectives.length) || ((k === "possession" || k === "equipping") && !choices.items.length)}>{PATH_LABELS[k]}</option>)}
        </select>
        <button type="button" className="secondary" disabled={!adding} onClick={() => { if (adding) onChange([...paths, blankPath(adding, choices)]); setAdding(""); }}>Add</button>
      </p>
    </div>
  );
}

/** F5e1: revealing it in the run by hand (to which characters, who revealed it, how), and its reveals, each with Retract. */
export function RevealPanel({ scope, discoveryId, cast, reveals }: { scope: ScopeRef; discoveryId: string; cast: { id: string; name: string }[]; reveals: Reveal[] }) {
  const router = useRouter();
  const [to, setTo] = useState<string[]>([]);
  const [revealer, setRevealer] = useState("");
  const [how, setHow] = useState<RevealHow>("table");
  const [note, setNote] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const act = (f: () => Promise<{ ok: true } | { ok: false; message: string }>, done: string) => start(async () => {
    const r = await f();
    setNote(r.ok ? done : r.message);
    if (r.ok) { setTo([]); setRevealer(""); router.refresh(); }
  });
  return (
    <section className="field-block" aria-label="Reveal in this run">
      <h3>Reveal in this run</h3>
      {cast.length === 0 ? <p className="muted">This run has no characters yet.</p> : (
        <>
          <p className="actions">{cast.map((c) => (
            <label key={c.id} className="inline"><input type="checkbox" checked={to.includes(c.id)} onChange={(e) => { setTo(e.target.checked ? [...to, c.id] : to.filter((x) => x !== c.id)); if (!e.target.checked && revealer === c.id) setRevealer(""); }} /> {c.name}</label>
          ))}</p>
          <p className="actions">
            <label className="inline">Revealed by <select value={revealer} onChange={(e) => setRevealer(e.target.value)}>
              <option value="">No one in particular</option>
              {cast.filter((c) => to.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
            <label className="inline">How <select value={how} onChange={(e) => setHow(e.target.value as RevealHow)}>
              {REVEAL_HOWS.map((h) => <option key={h} value={h}>{REVEAL_HOW_LABELS[h]}</option>)}
            </select></label>
            <button type="button" disabled={busy || !to.length} onClick={() => act(() => revealDiscovery(scope, discoveryId, { to, revealer: revealer || null, how }), "Revealed.")}>Reveal</button>
          </p>
        </>
      )}
      {note && <p role="status">{note}</p>}
      {reveals.length > 0 && <h4>Revealed</h4>}
      <ul className="plain reveals">
        {reveals.map((r) => (
          <li key={r.id}>
            <p>To {r.to.map((c, i) => <span key={c.id}>{i ? ", " : ""}{c.retracted ? <s>{c.name}</s> : c.name}</span>)}{r.revealer ? `, revealed by ${r.revealer.name}` : ""} ({REVEAL_HOW_LABELS[r.how].toLowerCase()})</p>
            {r.given.length > 0 && <ul>{r.given.map((g, i) => <li key={i}>{grantLine(g.grant, r.names)}: {g.to.length ? g.to.map((c) => c.name).join(", ") : "no one now"}</li>)}</ul>}
            <p className="actions">{r.to.filter((c) => !c.retracted).map((c) => (
              <button key={c.id} type="button" className="secondary small" disabled={busy} onClick={() => act(() => retractReveal(scope, r.id, [c.id]), `Taken back from ${c.name}.`)}>Take back from {c.name}</button>
            ))}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** F5e2: the checks its paths make in the run: each character's roll (the GM's: all the run's characters are, until F7), the band revealed or nothing. */
export function RunChecks({ scope, checks, cast }: { scope: ScopeRef; checks: RunCheck[]; cast: { id: string; name: string }[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [note, setNote] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (!checks.length) return null;
  const label = (roll: string) => (isModifierTarget(roll) ? targetLabel(roll) : roll);
  const ask = async (c: RunCheck, who: { id: string; name: string }) => {
    if (!(await confirm({ title: `Ask ${who.name} for a ${label(c.roll)} check (${c.at.name})?`, message: "You roll for your characters. Each character rolls a check once.", confirm: "Allow", cancel: "Cancel" }))) return;
    start(async () => {
      const r = await rollCheck(scope, { at: c.at.id, roll: c.roll, character: who.id });
      setNote(r.ok ? `${r.value.name} rolled ${r.value.total} (${r.value.d20} on the die, ${r.value.modifier >= 0 ? "+" : ""}${r.value.modifier}): ${r.value.revealed ? `revealed ${r.value.revealed.name}` : "revealed nothing"}.` : r.message);
      if (r.ok) router.refresh();
    });
  };
  return (
    <section className="field-block" aria-label="Checks in this run">
      <h3>Checks in this run</h3>
      {checks.map((c) => (
        <div key={`${c.at.id}:${c.roll}`} className="check-bands">
          <h4>{label(c.roll)} check at {c.at.name}</h4>
          <ul className="plain">
            {cast.map((who) => {
              const done = c.rolled.find((r) => r.character === who.id);
              return (
                <li key={who.id}>
                  {done ? <span>{who.name} rolled {done.total}: {done.revealed ? done.revealed.name : "nothing"}</span>
                    : <button type="button" className="secondary small" disabled={busy} onClick={() => void ask(c, who)}>Ask {who.name} to roll</button>}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {note && <p role="status">{note}</p>}
    </section>
  );
}
