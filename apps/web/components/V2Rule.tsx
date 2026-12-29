"use client";
import { alphabetical, byName } from "@wanderlust/contracts";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Example, Happened, RuleStart, RuleView, Sentence } from "@wanderlust/contracts";
import { Button, Input, buttonClasses, cx } from "@wanderlust/ui";
import { eventScope, makeItHappen, saveRuleExample, saveSystemRule } from "../app/actions";

const words = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase();
const nice = (s: string) => { const w = words(s); return w.charAt(0).toUpperCase() + w.slice(1); };
type Scope = RuleStart["scope"];
/** A data type in a designer's words ("damageType?" is "damage type, optional"). */
const typeWords = (t: string): string => (t.endsWith("?") ? `${typeWords(t.slice(0, -1))}, optional` : /^list</.test(t) ? `a list of ${words(t.slice(5, -1))}` : t === "int" ? "a number" : words(t));
/** A number typed into a field: kept as typed until it's a number (an emptied field isn't 0 yet). */
function NumberInput({ value, onChange, ...rest }: { value: number; onChange: (n: number) => void } & Omit<React.ComponentProps<typeof Input>, "value" | "onChange">) {
  const [text, setText] = useState(String(value));
  useEffect(() => { if (Number(text) !== value) setText(String(value)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Input type="number" {...rest} value={text} onChange={(e) => { setText(e.target.value); if (e.target.value.trim() !== "" && !Number.isNaN(Number(e.target.value))) onChange(Number(e.target.value)); }} onBlur={() => { if (text.trim() === "") setText(String(value)); }} />;
}
type Operand = Sentence["change"]["amount"];
const COMPARE: [NonNullable<Sentence["if"]>["is"], string][] = [["more", "is more than"], ["atLeast", "is at least"], ["equal", "equals"], ["atMost", "is at most"], ["less", "is less than"]];
const WAYS: [Sentence["change"]["way"], string][] = [["lose", "lose"], ["gain", "gain"], ["becomes", "have it become"]];
const select = "h-9 rounded-[6px] border border-line bg-surface-2 px-2 text-body text-fg";
const card = "flex flex-col gap-3 rounded-[8px] border border-line bg-surface-1 px-4 py-3";

/**
 * One value in the sentence (V3, V2's leftover): typed in place: a number, or one of the values in scope, offered as
 * the field is typed ("the damage", "their Nerve"). Until it reads as one, the field says so and the value stays.
 */
function OperandPick({ label, value, onChange, scope }: { label: string; value: Operand; onChange: (o: Operand) => void; scope: Scope }) {
  const named: [string, Operand][] = [
    ...scope.fields.filter((f) => f.number).map((f): [string, Operand] => [/^(how|what|which)\b/.test(words(f.name)) ? words(f.name) : `the ${words(f.name)}`, { event: f.name }]),
    ...scope.holds.map((h): [string, Operand] => [`their ${nice(h)}`, { character: h }]),
    ...scope.others.flatMap((t) => t.numbers.map((n): [string, Operand] => [`the ${words(t.role)}'s ${nice(n)}`, { thing: t.role, value: n }])),
  ];
  const shown = "number" in value ? String(value.number) : named.find(([, o]) => JSON.stringify(o) === JSON.stringify(value))?.[0] ?? "";
  const [text, setText] = useState(shown);
  useEffect(() => setText(shown), [shown]);
  const list = `ops-${label.replace(/\W+/g, "-")}`;
  const read = (t: string): Operand | null => {
    const x = t.trim();
    if (x !== "" && !Number.isNaN(Number(x))) return { number: Number(x) };
    return named.find(([w]) => w.toLowerCase() === x.toLowerCase())?.[1] ?? null;
  };
  const unread = text.trim() !== "" && !read(text);
  return (
    <span className="inline-flex flex-col">
      <Input aria-label={label} list={list} className="w-52" value={text} aria-invalid={unread || undefined} placeholder="a number, or a value"
        onChange={(e) => { setText(e.target.value); const o = read(e.target.value); if (o) onChange(o); }}
        onBlur={() => { if (!read(text)) setText(shown); }} />
      <datalist id={list}>{named.map(([w]) => <option key={w} value={w} />)}</datalist>
      {unread && <span className="text-small text-danger">Type a number, or choose a value.</span>}
    </span>
  );
}

/**
 * V2 (frame 4): a rule, built as a sentence from choices: when (the event it reacts to), if (optional), then one
 * value changes, and the words players see. Save checks it against the whole system; a refusal says what's wrong.
 */
export function RuleEditor({ systemId, start, view, justSaved, preset }: { systemId: string; start: RuleStart; view?: RuleView; justSaved?: boolean; preset?: Sentence["if"] }) {
  const router = useRouter();
  const creatures = start.scope.roles.filter((r) => r.kind === "creature" || r.kind === "character");
  const [s, setS] = useState<Sentence>(view?.sentence ?? {
    name: "", when: start.when, who: start.who, ...(preset ? { if: preset } : {}),
    change: { value: start.scope.holds[0] ?? "", way: "lose", amount: { number: 1 } },
  });
  const [problems, setProblems] = useState<string[]>([]);
  const [saved, setSaved] = useState(!!justSaved);
  const [script, setScript] = useState(false);
  const [pending, run] = useTransition();
  const set = (p: Partial<Sentence>) => { setS({ ...s, ...p }); setSaved(false); };
  const save = () => run(async () => {
    const r = await saveSystemRule(systemId, view?.id ?? null, s, view?.system.revision ?? start.system.revision);
    if (r.problems) { setProblems(r.problems); return; }
    setProblems([]); setSaved(true);
    router.replace(`/systems/${systemId}/rules/${encodeURIComponent(r.view!.id)}?saved=1`); router.refresh();
  });
  const passing = view?.examples.filter((e) => e.result.passes).length ?? 0, total = view?.examples.length ?? 0;
  const firstNumber = start.scope.fields.find((f) => f.number);
  // V3b: what the event carries from one of the system's lists (its damage type), compared with "is" or "is not".
  const listFields = start.scope.fields.filter((f) => f.list && f.choices?.length);
  const onList = s.if && "event" in s.if.left ? listFields.find((f) => "event" in s.if!.left && f.name === s.if!.left.event) : undefined;
  const listIf = (f: (typeof listFields)[number]): NonNullable<Sentence["if"]> => ({ left: { event: f.name }, is: "is", right: { choice: f.choices![0]! } });
  const dirty = !!view && JSON.stringify(s) !== JSON.stringify(view.sentence);
  const proven = total > 0 && passing === total;
  return (
    <div className="flex max-w-[1100px] flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="m-0 text-display text-fg">{view ? view.sentence.name : "New rule"}</h1>
        <label className="flex flex-col gap-1">
          <span className="text-small text-fg-secondary">Rule name</span>
          <Input aria-label="Rule name" value={s.name} onChange={(e) => set({ name: e.target.value })} placeholder="Omen weighs on Resolve" className="max-w-[420px]" />
        </label>
        <p className="m-0 flex flex-wrap items-center gap-2 text-small text-fg-secondary">
          Reacts to: {start.phrase}
          <span className={cx("rounded-[4px] px-1.5 py-0.5", total && passing === total ? "bg-teal-tint text-teal" : "bg-surface-3 text-fg-muted")}>
            {total === 0 ? "No examples yet" : `${passing} of ${total} examples pass`}
          </span>
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-[1fr_320px]">
        <section aria-labelledby="sentence-h" className={card}>
          <h2 id="sentence-h" className="m-0 text-body-strong text-fg">The rule in plain words</h2>
          <p className="m-0 flex flex-wrap items-center gap-1.5 text-body text-fg">
            When {start.phrase}
            {creatures.length > 1 && (<>, about
              <select aria-label="Which character it's about" className={select} value={s.who} onChange={(e) => set({ who: e.target.value })}>
                {byName(creatures).map((r) => <option key={r.name} value={r.name}>the {words(r.name)}</option>)}
              </select></>
            )},
          </p>
          <div className="flex flex-wrap items-center gap-1.5 text-body text-fg">
            {s.if && onList ? (
              <>
                if the
                <select aria-label="If: what it carries" className={select} value={onList.name} onChange={(e) => set({ if: listIf(listFields.find((f) => f.name === e.target.value)!) })}>
                  {byName(listFields).map((f) => <option key={f.name} value={f.name}>{words(f.name)}</option>)}
                </select>
                <select aria-label="If: is or is not" className={select} value={s.if.is} onChange={(e) => set({ if: { ...s.if!, is: e.target.value as never } })}>
                  <option value="is">is</option><option value="isNot">is not</option>
                </select>
                <select aria-label={`If: which ${words(onList.name)}`} className={select} value={"choice" in s.if.right ? s.if.right.choice : ""} onChange={(e) => set({ if: { ...s.if!, right: { choice: e.target.value } } })}>
                  {onList.choices!.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>,
                <Button kind="ghost" onClick={() => set({ if: undefined })}>Remove the condition</Button>
              </>
            ) : s.if ? (
              <>
                if
                <OperandPick label="If: the first value" value={s.if.left} scope={start.scope} onChange={(left) => set({ if: { ...s.if!, left } })} />
                <select aria-label="If: how they compare" className={select} value={s.if.is} onChange={(e) => set({ if: { ...s.if!, is: e.target.value as never } })}>
                  {COMPARE.map(([k, w]) => <option key={k} value={k}>{w}</option>)}
                </select>
                <OperandPick label="If: the second value" value={s.if.right} scope={start.scope} onChange={(right) => set({ if: { ...s.if!, right } })} />,
                <Button kind="ghost" onClick={() => set({ if: undefined })}>Remove the condition</Button>
              </>
            ) : (
              <>
                <Button kind="secondary" icon="plus" onClick={() => set({ if: { left: firstNumber ? { event: firstNumber.name } : { number: 1 }, is: "more", right: start.scope.holds[0] ? { character: start.scope.holds[0] } : { number: 1 } } })}>{listFields.length ? "Add a condition on a number" : "Add a condition (if…)"}</Button>
                {listFields.map((f) => <Button key={f.name} kind="secondary" icon="plus" onClick={() => set({ if: listIf(f) })}>Add a condition on the {words(f.name)}</Button>)}
              </>
            )}
          </div>
          <p className="m-0 flex flex-wrap items-center gap-1.5 text-body text-fg">
            they
            <select aria-label="Then: what happens to the value" className={select} value={s.change.way} onChange={(e) => set({ change: { ...s.change, way: e.target.value as never } })}>
              {WAYS.map(([k, w]) => <option key={k} value={k}>{w}</option>)}
            </select>
            <OperandPick label="Then: by how much" value={s.change.amount} scope={start.scope} onChange={(amount) => set({ change: { ...s.change, amount } })} />
            <select aria-label="Then: which value" className={select} value={s.change.value} onChange={(e) => set({ change: { ...s.change, value: e.target.value } })}>
              {alphabetical(start.scope.holds, nice).map((h) => <option key={h} value={h}>{nice(h)}</option>)}
            </select>
          </p>
          <label className="flex flex-col gap-1">
            <span className="text-body text-fg">and are told:</span>
            <Input aria-label="What players are told" value={s.told ?? ""} onChange={(e) => set({ told: e.target.value || undefined })} placeholder="You lose 1 Resolve: the harm was more than your Nerve." />
          </label>
          {problems.length > 0 && (
            <div role="alert" className="rounded-[6px] border border-danger bg-danger-tint px-3 py-2 text-small text-fg">
              <p className="m-0 text-body-strong">This rule doesn't fit the system yet:</p>
              <ul className="m-0 pl-4">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button kind="primary" onClick={save} disabled={pending || !s.name.trim()} aria-describedby={s.name.trim() ? undefined : "rule-needs-name"}>Save</Button>
            {!s.name.trim() && <span id="rule-needs-name" className="text-small text-fg-muted">Give the rule a name to save it.</span>}
            {view && (dirty ? <Button kind="secondary" disabled aria-describedby="rule-unsaved">Prove it</Button>
              : <Link href={`/systems/${systemId}/rules/${encodeURIComponent(view.id)}/examples`} className={buttonClasses("secondary")}>Prove it</Link>)}
            {view && proven && !dirty && <Link href={`/systems/${systemId}/sandbox?when=${encodeURIComponent(view.sentence.when)}${tryOn(view.sentence)}`} className={buttonClasses("secondary")}>Try it</Link>}
            {view && <Button kind="ghost" onClick={() => setScript(!script)} aria-expanded={script}>{script ? "Hide the script" : "Script view"}</Button>}
            <span role="status" className="text-small text-fg-secondary">
              {pending ? "Checking against the whole system…" : dirty ? <span id="rule-unsaved">Unsaved changes: save to run the examples on them.</span> : saved ? (proven ? `Saved. Its ${total} examples pass.` : "Saved. Prove it does what you mean with an example.") : ""}
            </span>
          </div>
          {script && view && <pre aria-label="The rule as the system holds it" className="m-0 max-h-[320px] overflow-auto rounded-[6px] bg-surface-2 p-3 text-small text-fg-secondary">{view.script}</pre>}
        </section>
        <aside className="flex flex-col gap-4">
          <section aria-labelledby="scope-h" className={card}>
            <h2 id="scope-h" className="m-0 text-body-strong text-fg">Values in scope</h2>
            <ul className="m-0 flex list-none flex-col gap-1 p-0 text-small">
              {start.scope.roles.map((r) => <li key={r.name} className="flex justify-between gap-2"><span className="text-fg">{words(r.name)}</span><span className="text-fg-muted">{r.name === s.who ? "the character" : `${/^[aeiou]/.test(words(r.kind)) ? "an" : "a"} ${words(r.kind === "creature" ? "character" : r.kind)}`}{r.optional ? ", optional" : ""}</span></li>)}
              {start.scope.fields.map((f) => <li key={f.name} className="flex justify-between gap-2"><span className="text-fg">{words(f.name)}</span><span className="text-fg-muted">{f.list ? `one of the system's ${words(f.type.replace("?", ""))}s${f.type.endsWith("?") ? ", optional" : ""}` : typeWords(f.type)}</span></li>)}
            </ul>
            <p className="m-0 text-small text-fg-muted">The character holds: {start.scope.holds.map(nice).join(", ")}.</p>
            {start.scope.others.filter((t) => t.numbers.length).map((t) => <p key={t.role} className="m-0 text-small text-fg-muted">The {words(t.role)} holds: {t.numbers.map(nice).join(", ")}.</p>)}
          </section>
          <section aria-labelledby="see-h" className={card}>
            <h2 id="see-h" className="m-0 text-body-strong text-fg">What players see</h2>
            <p className="m-0 text-small text-fg">{s.told?.trim() ? `"${s.told.trim()}"` : "Nothing: they only see the value change."}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}

/** V3b: Try it opens with the rule's list value chosen (brine), so the rule fires on the first try. */
const tryOn = (s: Sentence) => (s.if?.is === "is" && "event" in s.if.left && "choice" in s.if.right ? `&on=${encodeURIComponent(s.if.left.event)}&is=${encodeURIComponent(s.if.right.choice)}` : "");

/** The values an example sets and checks: the numbers the rule's sentence names. */
const named = (s: Sentence) => {
  const ops = [s.if?.left, s.if?.right, s.change.amount].filter(Boolean) as Operand[];
  const lists: Record<string, string> = s.if && "event" in s.if.left && "choice" in s.if.right ? { [s.if.left.event]: s.if.right.choice } : {};
  return {
    holds: [...new Set([s.change.value, ...ops.flatMap((o) => ("character" in o ? [o.character] : []))])],
    fields: [...new Set(ops.flatMap((o) => ("event" in o ? [o.event] : [])))].filter((f) => !lists[f]),
    /** V3b: what the event carries from a list, with the value the rule names: { damageType: "brine" }. */
    lists,
    /** V3: the other things' numbers it names: { omen: ["strength"] }. */
    things: ops.reduce<Record<string, string[]>>((m, o) => ("thing" in o ? { ...m, [o.thing]: [...new Set([...(m[o.thing] ?? []), o.value])] } : m), {}),
  };
};

/**
 * V2 (frame 5): a rule's examples: given values, when the event happens, then what should follow. They run on every
 * save; failing ones come first, saying what was expected and what came out. Try it waits until every one passes.
 */
export function RuleExamples({ systemId, view }: { systemId: string; view: RuleView }) {
  const router = useRouter();
  const { holds, fields, things, lists } = named(view.sentence);
  // V3: each other kind taking part (an omen) gets a sample of its own, so the event has all it needs.
  const others = view.scope.roles.filter((r) => r.kind !== "creature" && r.kind !== "character" && !r.optional).map((r) => ({ role: r.name, kind: r.kind, name: `${nice(r.kind)} 1` }));
  const blank = (): Example => ({
    name: "", given: [{ character: "Ada", values: Object.fromEntries(holds.map((h) => [h, 2])) }, ...others.map((o) => ({ character: o.name, kind: o.kind, values: Object.fromEntries((things[o.role] ?? []).map((v) => [v, 2])) }))],
    when: { event: view.sentence.when, with: { [view.sentence.who]: "Ada", ...Object.fromEntries(others.map((o) => [o.role, o.name])), ...Object.fromEntries(fields.map((f) => [f, 3])), ...lists } },
    then: [{ value: view.sentence.change.value, of: "Ada", is: 1 }, ...(view.sentence.told ? [{ told: "Ada" }] : [])],
  });
  const [draft, setDraft] = useState<Example | null>(null);
  const [n, setN] = useState<number | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [pending, run] = useTransition();
  const back = useRef(false);
  useEffect(() => { if (draft) document.getElementById("example-name")?.focus(); else if (back.current) { document.getElementById("add-example")?.focus(); back.current = false; } }, [draft === null]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { back.current = true; setDraft(null); setN(null); };
  const order = view.examples.map((e, i) => ({ ...e, i })).sort((a, b) => Number(a.result.passes) - Number(b.result.passes));
  const passing = view.examples.filter((e) => e.result.passes).length, total = view.examples.length;
  const all = total > 0 && passing === total;
  const given = draft?.given[0]?.values ?? {};
  const expected = draft?.then.find((t) => "of" in t) as { value: string; of: string; is: number } | undefined;
  const told = !!draft?.then.some((t) => "told" in t);
  const save = () => run(async () => {
    const r = await saveRuleExample(systemId, view.id, n, draft!, view.system.revision);
    if (r.problems) { setProblems(r.problems); return; }
    setProblems([]); close(); router.refresh();
  });
  return (
    <div className="flex max-w-[1100px] flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="m-0 text-display text-fg">{view.sentence.name} · examples</h1>
        <p role="status" className="m-0 text-small text-fg-secondary">{total === 0 ? "No examples yet. Add one: given values, when it happens, and what should follow." : `${passing} of ${total} pass.${all ? "" : " Fix the rule or the example: they run again on every save."}`}</p>
      </header>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {order.map(({ example: e, result: r, i }) => (
          <li key={i} className={cx(card, !r.passes && "border-danger")}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-body-strong text-fg"><span aria-hidden>{r.passes ? "✓ " : "✗ "}</span><span className="sr-only">{r.passes ? "Passes: " : "Fails: "}</span>{e.name}</span>
              <Button kind="ghost" aria-label={`Change "${e.name}"`} onClick={() => { setDraft(e); setN(i); setProblems([]); }}>Change</Button>
            </div>
            <p className="m-0 text-small text-fg-secondary">
              Given {e.given.filter((g) => Object.keys(g.values ?? {}).length).map((g) => `${g.character}: ${Object.entries(g.values ?? {}).map(([k, v]) => `${nice(k)} ${v}`).join(", ")}`).join("; ")} · when {view.phrase}{Object.entries(e.when.with).filter(([k, v]) => typeof v === "number" || view.scope.fields.some((f) => f.name === k && f.list)).map(([k, v]) => `, ${words(k)} ${v}`).join("")}
            </p>
            {r.passes ? <p className="m-0 text-small text-teal">{r.expected.join(" · ")}</p> : (
              <p className="m-0 text-small text-fg"><span className="text-fg-secondary">Expected:</span> {r.expected.join(" · ")} <span className="text-fg-secondary">· Got:</span> {r.ran ? r.got.join(" · ") : `it couldn't run (${r.why})`}{r.reads ? <span className="text-fg-secondary"> ({r.reads})</span> : null}</p>
            )}
          </li>
        ))}
      </ol>
      {draft ? (
        <section aria-labelledby="ex-h" className={card}>
          <h2 id="ex-h" className="m-0 text-body-strong text-fg">{n === null ? "Add an example" : "Change this example"}</h2>
          <label className="flex flex-col gap-1"><span className="text-small text-fg-secondary">What it shows</span>
            <Input id="example-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Harm 3 is past Nerve 2" /></label>
          <fieldset className="m-0 flex flex-wrap items-end gap-3 border-0 p-0">
            <legend className="mb-1 text-small text-fg-secondary">Given Ada, a sample character</legend>
            {holds.map((h) => (
              <label key={h} className="flex flex-col gap-1 text-small text-fg">{nice(h)}
                <NumberInput className="w-24" value={given[h] ?? 0} onChange={(v) => setDraft({ ...draft, given: [{ ...draft.given[0]!, values: { ...given, [h]: v } }, ...draft.given.slice(1)] })} /></label>
            ))}
          </fieldset>
          {others.filter((o) => things[o.role]?.length).map((o) => {
            // The sample this example gives for that role (one is added if the example has none yet).
            const name = String(draft.when.with[o.role] ?? o.name), g = draft.given.find((x) => x.character === name);
            const setV = (k: string, n: number) => setDraft({ ...draft, when: { ...draft.when, with: { ...draft.when.with, [o.role]: name } },
              given: g ? draft.given.map((x) => (x === g ? { ...x, values: { ...x.values, [k]: n } } : x)) : [...draft.given, { character: name, kind: o.kind, values: { [k]: n } }] });
            return (
              <fieldset key={o.role} className="m-0 flex flex-wrap items-end gap-3 border-0 p-0">
                <legend className="mb-1 text-small text-fg-secondary">Given {name}, a sample {words(o.kind)}</legend>
                {things[o.role]!.map((k) => (
                  <label key={k} className="flex flex-col gap-1 text-small text-fg">{nice(k)}
                    <NumberInput className="w-24" value={g?.values?.[k] ?? 0} onChange={(n) => setV(k, n)} /></label>
                ))}
              </fieldset>
            );
          })}
          <fieldset className="m-0 flex flex-wrap items-end gap-3 border-0 p-0">
            <legend className="mb-1 text-small text-fg-secondary">When {view.phrase} (Ada is the {words(view.sentence.who)})</legend>
            {fields.map((f) => (
              <label key={f} className="flex flex-col gap-1 text-small text-fg">{nice(f)}
                <NumberInput className="w-24" value={Number(draft.when.with[f] ?? 0)} onChange={(v) => setDraft({ ...draft, when: { ...draft.when, with: { ...draft.when.with, [f]: v } } })} /></label>
            ))}
            {Object.keys(lists).map((f) => (
              <label key={f} className="flex flex-col gap-1 text-small text-fg">{nice(f)}
                <select className={select} value={String(draft.when.with[f] ?? "")} onChange={(e) => setDraft({ ...draft, when: { ...draft.when, with: { ...draft.when.with, [f]: e.target.value } } })}>
                  {(view.scope.fields.find((x) => x.name === f)?.choices ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
                </select></label>
            ))}
            {fields.length === 0 && Object.keys(lists).length === 0 && <span className="text-small text-fg-muted">Nothing to set.</span>}
          </fieldset>
          <fieldset className="m-0 flex flex-wrap items-end gap-3 border-0 p-0">
            <legend className="mb-1 text-small text-fg-secondary">Then</legend>
            <label className="flex flex-col gap-1 text-small text-fg">{nice(view.sentence.change.value)} becomes
              <NumberInput className="w-24" value={expected?.is ?? 0} onChange={(v) => setDraft({ ...draft, then: draft.then.map((t) => ("of" in t ? { ...t, is: v } : t)) })} /></label>
            {view.sentence.told && (
              <label className="flex items-center gap-2 text-small text-fg">
                <input type="checkbox" checked={told} onChange={(e) => setDraft({ ...draft, then: e.target.checked ? [...draft.then, { told: "Ada" }] : draft.then.filter((t) => !("told" in t)) })} /> and Ada is told why
              </label>
            )}
          </fieldset>
          {problems.length > 0 && <div role="alert" className="rounded-[6px] border border-danger bg-danger-tint px-3 py-2 text-small text-fg">{problems.join(" ")}</div>}
          <div className="flex gap-2">
            <Button kind="primary" onClick={save} disabled={pending || !draft.name.trim()} aria-describedby={draft.name.trim() ? undefined : "ex-needs-name"}>{pending ? "Running…" : "Save and run"}</Button>
            <Button kind="ghost" onClick={close}>Cancel</Button>
            {!draft.name.trim() && <span id="ex-needs-name" className="self-center text-small text-fg-muted">Say what the example shows to save it.</span>}
          </div>
        </section>
      ) : (
        <div><Button id="add-example" kind="secondary" icon="plus" onClick={() => { setDraft(blank()); setN(null); setProblems([]); }}>Add an example</Button></div>
      )}
      <div className="flex flex-wrap items-center gap-2 border-t border-line-subtle pt-3">
        <Link href={`/systems/${systemId}/rules/${encodeURIComponent(view.id)}`} className={buttonClasses("ghost")}>Back to the rule</Link>
        {all ? <Link href={`/systems/${systemId}/sandbox?when=${encodeURIComponent(view.sentence.when)}${tryOn(view.sentence)}`} className={buttonClasses("primary")}>Try it</Link>
          : <><Button kind="primary" disabled aria-describedby="try-waits">Try it</Button><span id="try-waits" className="text-small text-fg-muted">Try it opens the system's sandbox once every example passes.</span></>}
      </div>
    </div>
  );
}

type Sample = { character: string; values: Record<string, number>; health: number };
/** V3: a sample of a kind of my own (an omen): its numbers, and no health. */
type Other = { character: string; kind: string; values: Record<string, number> };
export type SandboxKind = { id: string; name: string; numbers: string[] };

/**
 * V2 (J4, SD6): the system's sandbox: two sample characters built from the system, something made to happen, and a
 * log in the system's own words. It runs on the system's interpreter; nothing is kept and no one plays.
 */
export function Sandbox({ systemId, start: first, events, defaults, kinds, preset }: { systemId: string; start: RuleStart; events: { name: string; phrase: string }[]; defaults: Record<string, number>; kinds: SandboxKind[]; preset?: Record<string, string> }) {
  const [start, setStart] = useState(first);
  const [was, setWas] = useState<Record<string, Record<string, number>>>({});
  const [samples, setSamples] = useState<Sample[]>(["Ada", "Wren"].map((c) => ({ character: c, values: { ...defaults }, health: 20 })));
  const creatures = start.scope.roles.filter((r) => r.kind === "creature" || r.kind === "character");
  const isChar = (k: string) => k === "creature" || k === "character";
  const othersFor = (st: RuleStart, had: Other[] = []): Other[] => [...new Set(st.scope.roles.filter((r) => !isChar(r.kind)).map((r) => r.kind))].map((k) => {
    const kind = kinds.find((x) => x.id === k);
    return had.find((o) => o.kind === k) ?? { character: `${kind?.name ?? nice(k)} 1`, kind: k, values: Object.fromEntries((kind?.numbers ?? []).map((n) => [n, 1])) };
  });
  const [others, setOthers] = useState<Other[]>(othersFor(first));
  const rolesFor = (st: RuleStart, os: Other[]) => Object.fromEntries(st.scope.roles.map((r) => [r.name, isChar(r.kind) ? (r.name === "source" || r.name === "attacker" ? "Wren" : "Ada") : os.find((o) => o.kind === r.kind)?.character ?? ""]));
  const numsFor = (st: RuleStart) => Object.fromEntries(st.scope.fields.filter((f) => f.number).map((f) => [f.name, 3]));
  const [roles, setRoles] = useState<Record<string, string>>(rolesFor(first, othersFor(first)));
  const [nums, setNums] = useState<Record<string, number>>(numsFor(first));
  // V3b: what the event carries from one of the system's lists, chosen from it (none, where it's optional).
  const picksFor = (st: RuleStart) => Object.fromEntries(st.scope.fields.filter((f) => f.list).map((f) => [f.name, f.type.endsWith("?") ? "" : f.choices?.[0] ?? ""]));
  const [picks, setPicks] = useState<Record<string, string>>({ ...picksFor(first), ...Object.fromEntries(Object.entries(preset ?? {}).filter(([k, v]) => first.scope.fields.some((f) => f.name === k && f.choices?.includes(v)))) });
  const choose = (when: string) => run(async () => {
    const st = await eventScope(systemId, when);
    if (!st) { setProblem("That can't happen in this system."); return; }
    const os = othersFor(st, others); setStart(st); setOthers(os); setRoles(rolesFor(st, os)); setNums(numsFor(st)); setPicks(picksFor(st)); setProblem("");
  });
  const [log, setLog] = useState<{ at: number; lines: Happened["log"]; refused: string | null }[]>([]);
  const [problem, setProblem] = useState("");
  const [pending, run] = useTransition();
  const holds = Object.keys(defaults);
  const happen = () => run(async () => {
    const r = await makeItHappen(systemId, { given: [...samples, ...others], event: start.when, with: { ...Object.fromEntries(Object.entries(roles).filter(([, v]) => v)), ...nums, ...Object.fromEntries(Object.entries(picks).filter(([, v]) => v)) } });
    if (!r.happened) { setProblem(r.problem ?? "That couldn't happen."); return; }
    setProblem("");
    setWas(Object.fromEntries(samples.map((s) => { const t = r.happened!.things.find((x) => x.name === s.character); return [s.character, Object.fromEntries([...Object.entries(s.values).filter(([k, v]) => t && t.values[k] !== undefined && t.values[k] !== v), ...(t && t.health !== s.health ? [["health", s.health] as [string, number]] : [])])]; })));
    setSamples(samples.map((s) => { const t = r.happened!.things.find((x) => x.name === s.character); return t ? { ...s, values: { ...s.values, ...t.values }, health: t.health } : s; }));
    setLog([{ at: log.length + 1, lines: r.happened.log, refused: r.happened.refused }, ...log]);
  });
  return (
    <div className="flex max-w-[1100px] flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="m-0 text-display text-fg">Try it</h1>
        <p className="m-0 text-small text-fg-secondary">The sandbox for {start.system.name}: sample characters, and a sample of each kind of your own that takes part, built from your system. Make something happen and read what follows, in your system's words. Nothing here is saved.</p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        {samples.map((s, i) => (
          <section key={s.character} aria-labelledby={`sample-${i}`} className={card}>
            <h2 id={`sample-${i}`} className="m-0 text-body-strong text-fg">{s.character} <span className="text-small font-normal text-fg-muted">sample character</span></h2>
            <div className="flex flex-wrap gap-3">
              <label className="flex flex-col gap-1 text-small text-fg"><span>Health{was[s.character]?.health !== undefined && <span className="text-teal"> (was {was[s.character]!.health})</span>}</span>
                <NumberInput className="w-20" value={s.health} onChange={(v) => setSamples(samples.map((x, j) => (j === i ? { ...x, health: v } : x)))} /></label>
              {holds.map((h) => (
                <label key={h} className="flex flex-col gap-1 text-small text-fg"><span>{nice(h)}{was[s.character]?.[h] !== undefined && <span className="text-teal"> (was {was[s.character]![h]})</span>}</span>
                  <NumberInput className="w-20" value={s.values[h] ?? 0} onChange={(v) => setSamples(samples.map((x, j) => (j === i ? { ...x, values: { ...x.values, [h]: v } } : x)))} /></label>
              ))}
            </div>
          </section>
        ))}
      </div>
      {others.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {others.map((o, i) => (
            <section key={o.character} aria-labelledby={`other-${i}`} className={card}>
              <h2 id={`other-${i}`} className="m-0 text-body-strong text-fg">{o.character} <span className="text-small font-normal text-fg-muted">sample {words(kinds.find((k) => k.id === o.kind)?.name ?? o.kind)}</span></h2>
              <div className="flex flex-wrap gap-3">
                {Object.keys(o.values).length === 0 ? <p className="m-0 text-small text-fg-muted">It holds no numbers.</p> : Object.keys(o.values).map((h) => (
                  <label key={h} className="flex flex-col gap-1 text-small text-fg">{nice(h)}
                    <NumberInput className="w-20" value={o.values[h] ?? 0} onChange={(v) => setOthers(others.map((x, j) => (j === i ? { ...x, values: { ...x.values, [h]: v } } : x)))} /></label>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      <section aria-labelledby="happen-h" className={card}>
        <h2 id="happen-h" className="m-0 text-body-strong text-fg">Make something happen</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-small text-fg">What happens
            <select className={select} value={start.when} onChange={(e) => choose(e.target.value)}>
              {alphabetical(events, (e) => e.phrase).map((e) => <option key={e.name} value={e.name}>{e.phrase}</option>)}
            </select></label>
          {creatures.map((r) => (
            <label key={r.name} className="flex flex-col gap-1 text-small text-fg">{nice(r.name)}
              <select className={select} value={roles[r.name] ?? ""} onChange={(e) => setRoles({ ...roles, [r.name]: e.target.value })}>
                {r.optional && <option value="">no one</option>}
                {samples.map((s) => <option key={s.character} value={s.character}>{s.character}</option>)}
              </select></label>
          ))}
          {start.scope.roles.filter((r) => !isChar(r.kind)).map((r) => <span key={r.name} className="flex flex-col gap-1 text-small text-fg">{nice(r.name)}<span className="flex h-9 items-center text-body text-fg-secondary">{roles[r.name]}</span></span>)}
          {Object.keys(nums).map((f) => (
            <label key={f} className="flex flex-col gap-1 text-small text-fg">{nice(f)}
              <NumberInput className="w-20" value={nums[f] ?? 0} onChange={(v) => setNums({ ...nums, [f]: v })} /></label>
          ))}
          {start.scope.fields.filter((f) => f.list).map((f) => (
            <label key={f.name} className="flex flex-col gap-1 text-small text-fg">{nice(f.name)}
              <select className={select} value={picks[f.name] ?? ""} onChange={(e) => setPicks({ ...picks, [f.name]: e.target.value })}>
                {f.type.endsWith("?") && <option value="">none</option>}
                {(f.choices ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
              </select></label>
          ))}
          <Button kind="primary" icon="play" onClick={happen} disabled={pending}>{pending ? "Happening…" : "Make it happen"}</Button>
        </div>
        {problem && <p role="alert" className="m-0 text-small text-danger">{problem}</p>}
      </section>
      <section aria-labelledby="log-h" className={card}>
        <h2 id="log-h" className="m-0 text-body-strong text-fg">What happened</h2>
        <div role="log" aria-live="polite" className="flex flex-col gap-3">
          {log.length === 0 ? <p className="m-0 text-small text-fg-muted">Nothing yet.</p> : log.map((entry) => (
            <ol key={entry.at} className="m-0 flex list-none flex-col gap-1 border-b border-line-subtle p-0 pb-2 last:border-0">
              {entry.lines.map((l, i) => (
                <li key={i} className="flex flex-col text-small">
                  <span className="text-fg">{l.ruleName ? <>{l.words.replace(/\.$/, "")} <span className="text-fg-muted">({l.ruleName})</span>.</> : l.words}</span>
                  {l.told && <span className="pl-3 text-teal">{l.told.who} is told: "{l.told.words}"</span>}
                </li>
              ))}
              {entry.refused && <li className="text-small text-danger">Refused: {entry.refused}</li>}
            </ol>
          ))}
        </div>
      </section>
    </div>
  );
}
