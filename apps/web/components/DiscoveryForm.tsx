"use client";
import { createContext, useContext, useState, useTransition } from "react";
import { Button, Chip, Field, Input, Section, Select, TabbedEditor, Textarea } from "@wanderlust/ui";
import { useRouter } from "next/navigation";
import {
  alphabetical, byName, ATTACHABLE, ATTACHABLE_LABELS, DEADLINE_UNITS, DEFAULT_RECIPIENT, GRANT_LABELS, PATH_KINDS, PATH_LABELS, type Path, type PathKind, RECIPIENTS, RECIPIENT_LABELS, VERACITIES,
  type Attachable, type AttachableThing, type AttachedName, type Discovery, type DeadlineUnit, type Grant, type GrantKind, type ScopeRef, type Veracity,
} from "@wanderlust/contracts";
import { REVEAL_HOWS, REVEAL_HOW_LABELS, type Reveal, type RevealHow, type RunCheck } from "@wanderlust/contracts";
import { isModifierTarget, targetLabel } from "@wanderlust/engine/modifiers";
import { useSystemLists } from "./SystemLists";
import { addDiscovery, attachableThings, removeDiscovery, saveDiscovery, revealDiscovery, retractReveal, rollCheck } from "../app/discoveries-actions";
import { useConfirm } from "./Confirm";
import { VERACITY_LABELS, grantLine } from "../lib/grantWords";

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
const ROW = "m-0 flex flex-wrap items-center gap-x-3 gap-y-2";
const TICK = "flex flex-wrap items-center gap-2 text-body";
const MUTED = "text-small text-fg-secondary";
const LIST = "m-0 flex list-none flex-col gap-2 p-0";
const CARD = "flex flex-col items-start gap-2 rounded-[8px] border border-line-subtle bg-surface-1 p-3";
const ROW_ITEM = "flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-line-subtle bg-surface-1 px-3 py-2";

const named = (o: { name: string; where: string | null }) => (o.where ? `${o.name} (${o.where})` : o.name);

/** What there is here for a discovery to be about: Turn of the Century's own kinds aren't in a world on a system of the designer's own, and only that has things in World's lists. */
const CENTURY: Attachable[] = ["item", "creature", "character"];
const kindsHere = (ownSystem: boolean) => alphabetical(ATTACHABLE.filter((k) => (ownSystem ? !CENTURY.includes(k) : k !== "thing")), (k) => ATTACHABLE_LABELS[k]);
const Kinds = createContext<readonly Attachable[]>(ATTACHABLE);

export function DiscoveryForm({ ownSystem = false, ...props }: Parameters<typeof Discovering>[0] & { ownSystem?: boolean }) {
  return <Kinds.Provider value={kindsHere(ownSystem)}><Discovering {...props} /></Kinds.Provider>;
}
function Discovering({ scope, base, initial, preset, inherited, choices }: {
  scope: ScopeRef; base: string; initial: Discovery | null;
  /** For "New discovery here": the thing it starts attached to. */ preset: AttachedName | null;
  /** Made below this scope: whose it is, so it's read only here. */ inherited: string | null;
  choices: GrantChoices;
}) {
  const router = useRouter(), here = useContext(Kinds);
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
      <div className="flex flex-col gap-3">
        <p className="self-start">{inherited}</p>
        <p><strong>What players read once they know it</strong></p>
        <p className="m-0 whitespace-pre-wrap text-body">{form.text || <span className={MUTED}>(Nothing yet)</span>}</p>
        <p><strong>What only you read</strong></p>
        <p className="m-0 whitespace-pre-wrap text-body">{form.gmText || <span className={MUTED}>(Nothing yet)</span>}</p>
        <p><strong>Attached to</strong></p>
        {form.on.length ? <ul>{form.on.map((o) => <li key={o.id}>{ATTACHABLE_LABELS[o.kind]}: {named(o)}</li>)}</ul> : <p className={MUTED}>Nothing.</p>}
        <p><strong>How it&apos;s revealed</strong></p>
        <ul>{form.paths.map((x, i) => <li key={i}>{pathLine(x, loaded?.names ?? {})}</li>)}<Triggers loaded={loaded} base={base} /><li>By you, at the table</li></ul>
        <p><strong>What it gives</strong></p>
        {form.grants.length ? <ul>{form.grants.map((g, i) => <li key={i}>{grantLine(g, loaded?.names ?? {})}</li>)}</ul> : <p className={MUTED}>Nothing.</p>}
        <Completes loaded={loaded} base={base} />
      </div>
    );
  }
  const TAB_KEYS: [string, (keyof typeof form)[]][] = [["overview", ["name", "text", "gmText", "on"]], ["paths", ["paths"]], ["grants", ["grants"]]];
  const was = formOf(loaded, preset);
  const changed = loaded ? TAB_KEYS.filter(([, ks]) => ks.some((k) => JSON.stringify(form[k]) !== JSON.stringify(was[k]))).map(([t]) => t) : [];
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save(); }} aria-busy={busy}>
      <fieldset disabled={busy} className="m-0 min-w-0 border-0 p-0">
        <TabbedEditor
          label="Discovery"
          changed={changed}
          tabs={[
            {
              key: "overview",
              label: "Overview",
              content: (
                <>
                  <Section title="Overview">
                    <Field id="discovery-name" label="Name"><Input id="discovery-name" required value={form.name} placeholder="Like A ring on its finger" onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
                    <Field id="discovery-text" label="Players' text" hint="What players read once they know it."><Textarea id="discovery-text" rows={4} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></Field>
                    <Field id="discovery-gm" label="GM text" hint="Only you read this."><Textarea id="discovery-gm" rows={3} value={form.gmText} placeholder="Like It's cursed, and the duke wants it back." onChange={(e) => setForm({ ...form, gmText: e.target.value })} /></Field>
                    {scope.campaignId && !scope.runId && loaded?.origin === "campaign" && <span><Chip tone="teal">This campaign&apos;s</Chip></span>}
                    {scope.runId && loaded?.origin === "run" && <span><Chip tone="teal">This run&apos;s</Chip></span>}
                  </Section>
                  <Section title="Belongs to">
                    {form.on.length ? (
                      <ul className={LIST}>
                        {form.on.map((o) => (
                          <li key={o.id} className={ROW_ITEM}>
                            <span>{ATTACHABLE_LABELS[o.kind]}: <strong className="text-label">{named(o)}</strong></span>
                            <Button kind="ghost" onClick={() => setForm({ ...form, on: form.on.filter((x) => x.id !== o.id) })}>Take it off</Button>
                          </li>
                        ))}
                      </ul>
                    ) : <span className={MUTED}>Nothing yet. A discovery can be attached to anything here: {here.includes("thing") ? "something in World’s lists" : "an item, a creature, a character"}, a place, a door, a trigger, another discovery.</span>}
                    <p className={ROW}>
                      <Select aria-label="Attach to" className="w-auto!" value={kind} onChange={(e) => pickKind(e.target.value as Attachable | "")}>
                        <option value="">Attach to…</option>
                        {here.map((k) => <option key={k} value={k}>{ATTACHABLE_LABELS[k]}</option>)}
                      </Select>
                      {kind && (
                        <>
                          <Select aria-label="Which one" className="w-auto!" value={thing} onChange={(e) => setThing(e.target.value)}>
                            {!things.length && <option value="">{busy ? "Looking…" : "(None here)"}</option>}
                            {things.map((t) => <option key={t.id} value={t.id}>{named(t)}</option>)}
                          </Select>
                          <Button disabled={!thing} onClick={attach}>Attach</Button>
                        </>
                      )}
                    </p>
                  </Section>
                </>
              ),
            },
            { key: "paths", label: "How it's revealed", content: <PathsEditor scope={scope} paths={form.paths} names={loaded?.names ?? {}} choices={choices} triggers={<Triggers loaded={loaded} base={base} />} onChange={(paths) => setForm({ ...form, paths })} /> },
            {
              key: "grants",
              label: "What it gives",
              content: (
                <>
                  <GrantsEditor scope={scope} grants={form.grants} names={loaded?.names ?? {}} choices={choices} onChange={(grants) => setForm({ ...form, grants })} />
                  <Completes loaded={loaded} base={base} />
                </>
              ),
            },
          ]}
          actions={
            <>
              {note && <span className={note.error ? "text-small text-danger" : "text-small text-success"} role="status">{note.text}</span>}
              {loaded && <Button kind="danger" onClick={remove}>Remove</Button>}
              <Button kind="primary" type="submit" disabled={!dirty}>{loaded ? "Save discovery" : "Add discovery"}</Button>
            </>
          }
        />
      </fieldset>
    </form>
  );
}

/** The objectives this discovery completes when revealed: set on each objective (F5b), shown here (F5c decision 3). */
function Completes({ loaded, base }: { loaded: Discovery | null; base: string }) {
  if (!loaded?.completes.length) return null;
  return (
    <Section title="Completes">
      <p>{loaded.completes.map((o, i) => <span key={o.id}>{i ? ", " : ""}<a href={`${base}/objectives/${o.id}`}>{o.name}</a></span>)}</p>
      <p className={MUTED}>Set on each objective, under &quot;Completed by revealing&quot;.</p>
    </Section>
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
    <Section title="What it gives when revealed">
      {grants.length === 0 && <p className={MUTED}>Nothing yet. A discovery can give items, a modifier, knowledge of a place, an assertion or an objective.</p>}
      <ol className={LIST}>
        {grants.map((g, i) => (
          <li key={i}>
            <div className={CARD}>
              <strong className="text-label">{GRANT_LABELS[g.kind]}</strong>
              <GrantFields scope={scope} g={g} names={names} choices={choices} onChange={(x) => put(i, x)} />
              <p className={ROW}>
                <label className={TICK}>Who receives it <Select className="w-auto!" value={g.to} onChange={(e) => put(i, { ...g, to: e.target.value as Grant["to"] })}>
                  {RECIPIENTS.map((r) => <option key={r} value={r}>{RECIPIENT_LABELS[r]}</option>)}
                </Select></label>
                <Button kind="ghost" disabled={i === 0} onClick={() => move(i, -1)}>Up</Button>
                <Button kind="ghost" disabled={i === grants.length - 1} onClick={() => move(i, 1)}>Down</Button>
                <Button kind="ghost" onClick={() => onChange(grants.filter((_, j) => j !== i))}>Take it off</Button>
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className={ROW}>
        <Select className="w-auto!" aria-label="Kind of grant" value={adding} onChange={(e) => setAdding(e.target.value as GrantKind | "")}>
          <option value="">Choose what it gives</option>
          {alphabetical(Object.keys(GRANT_LABELS) as GrantKind[], (k) => GRANT_LABELS[k]).map((k) => <option key={k} value={k}>{GRANT_LABELS[k]}</option>)}
        </Select>
        <Button disabled={!adding || !blankGrant(adding, choices)} onClick={() => { const g = adding && blankGrant(adding, choices); if (g) onChange([...grants, g]); setAdding(""); }}>Add</Button>
        {adding && !blankGrant(adding, choices) && <span className={MUTED}>{missing[adding]}</span>}
      </p>
    </Section>
  );
}

function GrantFields({ scope, g, names, choices, onChange }: { scope: ScopeRef; g: Grant; names: Record<string, string>; choices: GrantChoices; onChange: (g: Grant) => void }) {
  const lists = useSystemLists(); // V3b: from the world's system
  const num = (v: string, min = 0) => Math.max(min, Math.round(Number(v) || 0));
  switch (g.kind) {
    case "item":
      return (
        <p className={ROW}>
          <label className={TICK}>Item <Select className="w-auto!" value={g.item} onChange={(e) => onChange({ ...g, item: e.target.value })}>
            {choices.items.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </Select></label>
          <label className={TICK}>How many <Input type="number" className="w-20!" min={1} value={g.quantity} onChange={(e) => onChange({ ...g, quantity: num(e.target.value, 1) })} /></label>
        </p>
      );
    case "modifier":
      return (
        <p className={ROW}>
          <Select className="w-auto!" aria-label="What it changes" value={g.target} onChange={(e) => onChange({ ...g, target: e.target.value })}>
            {lists.modifierTargets.map(([group, opts]) => <optgroup key={group} label={group}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</optgroup>)}
          </Select>
          <Input aria-label="By how much" className="w-20!" value={g.value} placeholder="+1" onChange={(e) => onChange({ ...g, value: e.target.value })} />
          <label className={TICK}><input type="checkbox" checked={!g.lasts} onChange={(e) => onChange({ ...g, lasts: e.target.checked ? null : { amount: 1, unit: "days" } })} /> For good</label>
          {g.lasts && (
            <>
              <Input type="number" aria-label="For how long" className="w-20!" min={1} value={g.lasts.amount} onChange={(e) => onChange({ ...g, lasts: { ...g.lasts!, amount: num(e.target.value, 1) } })} />
              <Select className="w-auto!" aria-label="Unit" value={g.lasts.unit} onChange={(e) => onChange({ ...g, lasts: { ...g.lasts!, unit: e.target.value as DeadlineUnit } })}>
                {DEADLINE_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </Select>
              <span className={MUTED}>of game time</span>
            </>
          )}
        </p>
      );
    case "knowledge": {
      const key = `${g.place.kind}:${g.place.id}`;
      return (
        <>
          <p className={ROW}>
            <label className={TICK}>Place <Select className="w-auto!" value={key} onChange={(e) => { const [kind, id] = e.target.value.split(":"); onChange({ ...g, place: { kind: kind as "location" | "level", id: id! }, area: kind === "level" ? g.area : null }); }}>
              {byName(choices.places).map((x) => <option key={x.id} value={`${x.kind}:${x.id}`}>{x.name}</option>)}
            </Select></label>
            {g.place.kind === "level" && (
              <label className={TICK}><input type="checkbox" checked={!!g.area} onChange={(e) => onChange({ ...g, area: e.target.checked ? { a: { x: 0, y: 0 }, b: { x: 10, y: 10 } } : null })} /> Only part of it</label>
            )}
          </p>
          {g.area && (
            <p className={ROW}>
              <span className={MUTED}>From</span>
              {(["a", "b"] as const).map((end) => (
                <span key={end} className={TICK}>
                  {end === "b" && <span className={MUTED}>to </span>}
                  <Input type="number" aria-label={`${end === "a" ? "From" : "To"} x in feet`} className="w-20!" value={g.area![end].x} onChange={(e) => onChange({ ...g, area: { ...g.area!, [end]: { ...g.area![end], x: num(e.target.value) } } })} />
                  <Input type="number" aria-label={`${end === "a" ? "From" : "To"} y in feet`} className="w-20!" value={g.area![end].y} onChange={(e) => onChange({ ...g, area: { ...g.area!, [end]: { ...g.area![end], y: num(e.target.value) } } })} />
                </span>
              ))}
              <span className={MUTED}>feet, across and down</span>
            </p>
          )}
        </>
      );
    }
    case "assertion":
      return (
        <>
          <label>What it says <textarea rows={2} value={g.statement} placeholder="Like The [[Skeleton]] was the duke's guard." onChange={(e) => onChange({ ...g, statement: e.target.value })} /></label>
          <p className={MUTED}>Put a name in double square brackets, like [[Golden ring]], to link to that thing here.</p>
          <p className={ROW}>
            <label className={TICK}>Told by (players see this) <Input value={g.holder} placeholder="Like The innkeeper" onChange={(e) => onChange({ ...g, holder: e.target.value })} /></label>
            <label className={TICK}>It&apos;s (only you see this) <Select className="w-auto!" value={g.veracity} onChange={(e) => onChange({ ...g, veracity: e.target.value as Veracity })}>
              {VERACITIES.map((v) => <option key={v} value={v}>{VERACITY_LABELS[v]}</option>)}
            </Select></label>
          </p>
          <SubjectPicker scope={scope} subject={g.subject} names={names} onChange={(subject) => onChange({ ...g, subject })} />
        </>
      );
    case "objective":
      return (
        <p className={ROW}>
          <label className={TICK}>Assigns <Select className="w-auto!" value={g.objective} onChange={(e) => onChange({ ...g, objective: e.target.value })}>
            {choices.objectives.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </Select></label>
        </p>
      );
  }
}

/** What an assertion is about: the world at large, or one thing here, picked by kind and name. */
function SubjectPicker({ scope, subject, names, onChange, label = "About", kinds: only, none = "The world at large" }: {
  scope: ScopeRef; subject: { kind: string; id: string } | null; names: Record<string, string>; onChange: (s: { kind: string; id: string } | null) => void;
  label?: string; kinds?: readonly Attachable[]; /** No choice of nothing: one must be chosen. */ none?: string | null;
}) {
  const here = useContext(Kinds), kinds = only ?? here;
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
    <p className={ROW}>
      <label className={TICK}>{label} <Select className="w-auto!" value={kind} onChange={(e) => load(e.target.value as Attachable | "")}>
        <option value="">{none ?? "Choose what kind"}</option>
        {kinds.map((k) => <option key={k} value={k}>{ATTACHABLE_LABELS[k]}</option>)}
      </Select></label>
      {kind && (things ? (
        <Select className="w-auto!" aria-label="Which one" value={subject?.kind === kind ? subject.id : ""} onChange={(e) => onChange(e.target.value ? { kind, id: e.target.value } : null)}>
          <option value="">{things.length ? "Choose one" : "(None here)"}</option>
          {things.map((t) => <option key={t.id} value={t.id}>{named(t)}</option>)}
        </Select>
      ) : subject?.kind === kind ? <span>{names[subject.id] ?? "…"} <Button kind="ghost" onClick={() => load(kind)}>Change</Button></span> : <span className={MUTED}>Looking…</span>)}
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
  return `${how}, on a ${roll} total of ${x.check.to === null ? `${x.check.from} or more` : `${x.check.from} to ${x.check.to}`}${x.check.blind ? " (blind)" : ""}`;
}

/** The map triggers that reveal it, set on each trigger. */
function Triggers({ loaded, base }: { loaded: Discovery | null; base: string }) {
  if (!loaded?.triggers.length) return null;
  return <>{loaded.triggers.map((t) => <li key={t.id}>The map trigger <a href={`${base}/maps/levels/${t.level}`}>{t.name}</a> (set on the trigger)</li>)}</>;
}

const rollable = (groups: [string, [string, string][]][]) => groups.filter(([group]) => group === "Attributes" || group === "Skills");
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
  const lists = useSystemLists(); // V3b: from the world's system
  const [adding, setAdding] = useState<PathKind | "">("");
  const put = (i: number, x: Path) => onChange(paths.map((y, j) => (j === i ? x : y)));
  const num = (v: string) => Math.round(Number(v) || 0);
  return (
    <Section title="How it&apos;s revealed">
      <p className={MUTED}>You can always reveal it by hand at the table. Add the ways play reveals it, automatically or on a check.</p>
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-small text-fg-secondary">{triggers}</ul>
      <ol className={LIST}>
        {paths.map((x, i) => (
          <li key={i}>
            <div className={CARD}>
              <strong className="text-label">{PATH_LABELS[x.kind]}</strong>
              {x.kind === "npc" && <SubjectPicker scope={scope} label="Whom" kinds={["character"]} none={null} names={names} subject={x.character ? { kind: "character", id: x.character } : null} onChange={(t) => put(i, { ...x, character: t?.id ?? "" })} />}
              {x.kind === "encounter" && <SubjectPicker scope={scope} label="Whom" kinds={["creature", "character"]} none={null} names={names} subject={x.who.id ? x.who : null} onChange={(t) => put(i, { ...x, who: t ? { kind: t.kind as "creature" | "character", id: t.id } : { kind: "creature", id: "" } })} />}
              {x.kind === "interact" && <SubjectPicker scope={scope} label="With" none={null} names={names} subject={x.thing.id ? x.thing : null} onChange={(t) => put(i, { ...x, thing: t ?? { kind: "", id: "" } })} />}
              {x.kind === "proximity" && <p className={ROW}><label className={TICK}>Within <Input type="number" className="w-20!" min={0} value={x.feet} onChange={(e) => put(i, { ...x, feet: Math.max(0, num(e.target.value)) })} /> feet of where it is</label></p>}
              {x.kind === "objective" && (
                <p className={ROW}>
                  <label className={TICK}>When <Select className="w-auto!" value={x.objective} onChange={(e) => put(i, { ...x, objective: e.target.value })}>{choices.objectives.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></label>
                  <label className={TICK}>is <Select className="w-auto!" value={x.when} onChange={(e) => put(i, { ...x, when: e.target.value as "assigned" | "completed" })}><option value="assigned">assigned</option><option value="completed">completed</option></Select></label>
                </p>
              )}
              {(x.kind === "possession" || x.kind === "equipping") && (
                <p className={ROW}><label className={TICK}>Item <Select className="w-auto!" value={x.item} onChange={(e) => put(i, { ...x, item: e.target.value })}>{choices.items.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></label></p>
              )}
              <p className={ROW}>
                <label className={TICK}><input type="checkbox" checked={!!x.check} onChange={(e) => put(i, { ...x, check: e.target.checked ? { roll: "skill:perception", from: 12, to: null, blind: false } : null })} /> Needs a check</label>
                {x.check && (
                  <>
                    <Select className="w-auto!" aria-label="What's rolled" value={x.check.roll} onChange={(e) => put(i, { ...x, check: { ...x.check!, roll: e.target.value } })}>
                      {rollable(lists.modifierTargets).map(([group, opts]) => <optgroup key={group} label={group}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</optgroup>)}
                    </Select>
                    <label className={TICK}>total from <Input type="number" className="w-20!" value={x.check.from} onChange={(e) => put(i, { ...x, check: { ...x.check!, from: num(e.target.value) } })} /></label>
                    <label className={TICK}>to <Input type="number" className="w-20!" placeholder="and up" value={x.check.to ?? ""} onChange={(e) => put(i, { ...x, check: { ...x.check!, to: e.target.value === "" ? null : num(e.target.value) } })} /></label>
                    <span className={MUTED}>(leave the end empty for &quot;and up&quot;)</span>
                    <label className={TICK}><input type="checkbox" checked={!!x.check.blind} onChange={(e) => put(i, { ...x, check: { ...x.check!, blind: e.target.checked } })} /> Blind (only you see the result)</label>
                  </>
                )}
                {!x.check && <span className={MUTED}>Revealed automatically</span>}
                <Button kind="ghost" onClick={() => onChange(paths.filter((_, j) => j !== i))}>Take it off</Button>
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className={ROW}>
        <Select className="w-auto!" aria-label="Way it's revealed" value={adding} onChange={(e) => setAdding(e.target.value as PathKind | "")}>
          <option value="">Choose a way it&apos;s revealed</option>
          {alphabetical(PATH_KINDS, (k) => PATH_LABELS[k]).map((k) => <option key={k} value={k} disabled={(k === "objective" && !choices.objectives.length) || ((k === "possession" || k === "equipping") && !choices.items.length)}>{PATH_LABELS[k]}</option>)}
        </Select>
        <Button disabled={!adding} onClick={() => { if (adding) onChange([...paths, blankPath(adding, choices)]); setAdding(""); }}>Add</Button>
      </p>
    </Section>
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
    <section aria-label="Reveal in this run" className="flex flex-col gap-3">
      <h3>Reveal in this run</h3>
      {cast.length === 0 ? <p className={MUTED}>This run has no characters yet.</p> : (
        <>
          <p className={ROW}>{cast.map((c) => (
            <label key={c.id} className={TICK}><input type="checkbox" checked={to.includes(c.id)} onChange={(e) => { setTo(e.target.checked ? [...to, c.id] : to.filter((x) => x !== c.id)); if (!e.target.checked && revealer === c.id) setRevealer(""); }} /> {c.name}</label>
          ))}</p>
          <p className={ROW}>
            <label className={TICK}>Revealed by <Select className="w-auto!" value={revealer} onChange={(e) => setRevealer(e.target.value)}>
              <option value="">No one in particular</option>
              {cast.filter((c) => to.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select></label>
            <label className={TICK}>How <Select className="w-auto!" value={how} onChange={(e) => setHow(e.target.value as RevealHow)}>
              {REVEAL_HOWS.map((h) => <option key={h} value={h}>{REVEAL_HOW_LABELS[h]}</option>)}
            </Select></label>
            <button type="button" disabled={busy || !to.length} onClick={() => act(() => revealDiscovery(scope, discoveryId, { to, revealer: revealer || null, how }), "Revealed.")}>Reveal</button>
          </p>
        </>
      )}
      {note && <p role="status">{note}</p>}
      {reveals.length > 0 && <h4>Revealed</h4>}
      <ul className={LIST}>
        {reveals.map((r) => (
          <li key={r.id}>
            <p>To {r.to.map((c, i) => <span key={c.id}>{i ? ", " : ""}{c.retracted ? <s>{c.name}</s> : c.name}</span>)}{r.revealer ? `, revealed by ${r.revealer.name}` : ""} ({REVEAL_HOW_LABELS[r.how].toLowerCase()})</p>
            {r.given.length > 0 && <ul>{r.given.map((g, i) => <li key={i}>{grantLine(g.grant, r.names)}: {g.to.length ? g.to.map((c) => c.name).join(", ") : "no one now"}</li>)}</ul>}
            <p className={ROW}>{r.to.filter((c) => !c.retracted).map((c) => (
              <Button key={c.id} kind="ghost" disabled={busy} onClick={() => act(() => retractReveal(scope, r.id, [c.id]), `Taken back from ${c.name}.`)}>Take back from {c.name}</Button>
            ))}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** F5e2: the checks its paths make in the run: each character's roll (the GM's: all the run's characters are, until F7), the band revealed or nothing. */
export function RunChecks({ scope, checks, cast, party = [] }: { scope: ScopeRef; checks: RunCheck[]; cast: { id: string; name: string }[]; party?: string[] }) {
  const players = new Set(party);
  const router = useRouter();
  const confirm = useConfirm();
  const [note, setNote] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (!checks.length) return null;
  const label = (roll: string) => (isModifierTarget(roll) ? targetLabel(roll) : roll);
  const ask = async (c: RunCheck, who: { id: string; name: string }) => {
    const player = players.has(who.id);
    if (!(await confirm({ title: `Ask ${who.name} for a ${label(c.roll)} check (${c.at.name})?`, message: player ? `Their player rolls it${c.blind ? "; it's blind, so only you see the result" : ""}. Each character rolls a check once.` : "You roll for your characters. Each character rolls a check once.", confirm: "Allow", cancel: "Cancel" }))) return;
    start(async () => {
      const r = await rollCheck(scope, { at: c.at.id, roll: c.roll, character: who.id });
      // F6c1: a player's character's check waits for its player's Roll.
      setNote(!r.ok ? r.message : "waiting" in r.value ? `Asked ${r.value.name}'s player to roll.` : `${r.value.name} rolled ${r.value.total} (${r.value.d20} on the die, ${r.value.modifier >= 0 ? "+" : ""}${r.value.modifier}): ${r.value.revealed ? `revealed ${r.value.revealed.name}` : "revealed nothing"}.`);
      if (r.ok) router.refresh();
    });
  };
  return (
    <section aria-label="Checks in this run" className="flex flex-col gap-3">
      <h3>Checks in this run</h3>
      {checks.map((c) => (
        <div key={`${c.at.id}:${c.roll}`} className="check-bands">
          <h4>{label(c.roll)} check at {c.at.name}</h4>
          <ul className={LIST}>
            {cast.map((who) => {
              const done = c.rolled.find((r) => r.character === who.id);
              const waiting = c.waiting.some((r) => r.character === who.id);
              return (
                <li key={who.id}>
                  {done ? <span>{who.name} rolled {done.total}: {done.revealed ? done.revealed.name : "nothing"}</span>
                    : waiting ? <span className={MUTED}>Waiting for {who.name}&apos;s roll</span>
                    : <Button kind="ghost" disabled={busy} onClick={() => void ask(c, who)}>Ask {who.name} to roll</Button>}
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
