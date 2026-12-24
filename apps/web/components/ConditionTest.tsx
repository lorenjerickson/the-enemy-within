import type { ConditionTest, ConditionValue, SystemView } from "@wanderlust/contracts";
import { callOf, compare, empty, heldBy, itemName, pathOf, type Scope } from "../lib/condition-test";

export type Shared = { scope: Scope; system: SystemView; self?: string };
const OPS = [["==", "is"], ["!=", "is not"], [">", "is more than"], [">=", "is at least"], ["<", "is less than"], ["<=", "is at most"]] as const;

/** A row of a test: what kind it is, then its parts. All, any, not and "at least one of" hold more rows. */
export function TestEditor({ test, change, remove, ...shared }: Shared & { test: ConditionTest; change: (t: ConditionTest) => void; remove?: () => void }) {
  const { scope, system, self } = shared;
  const facts = system.vocabulary.facts.filter((f) => f.gives === "yesno"), others = system.conditions.filter((c) => c.id !== self);
  const value = test.is === "check" ? "check:" + test.fn : test.is;
  function choose(next: string) {
    const kept = test.is === "all" || test.is === "any" ? test.of : test.is === "not" || test.is === "some" ? [test.of] : [test];
    if (next === "all" || next === "any") return change({ is: next, of: kept });
    if (next === "not") return change({ is: "not", of: kept[0] ?? compare() });
    if (next === "compare") return change(compare());
    if (next === "set") return change({ is: "set", of: empty });
    if (next === "some") return change({ is: "some", list: empty, item: itemName(scope), of: compare() });
    const fn = next.slice(6);
    change({ is: "check", ...callOf(fn, facts.find((f) => f.fn === fn)?.inputs ?? others.find((c) => c.id === fn)?.inputs.map((i) => i.type) ?? [], scope) });
  }
  const labels = test.is === "check" ? facts.find((f) => f.fn === test.fn)?.inputs.map((t, i, all) => (all.length > 1 ? (i ? "second " : "first ") : "") + t)
    ?? others.find((c) => c.id === test.fn)?.inputs.map((i) => i.name) ?? [] : [];
  return (
    <div className="sg-test">
      <div className="sg-test-kind">
        <select aria-label="Kind of test" value={value} onChange={(e) => choose(e.target.value)}>
          <optgroup label="Combine"><option value="all">All of these</option><option value="any">Any of these</option><option value="not">Not</option><option value="some">At least one of a list</option></optgroup>
          <optgroup label="Compare"><option value="compare">Compare two values</option><option value="set">A value is set or yes</option></optgroup>
          {facts.length > 0 && <optgroup label="The platform knows">{facts.map((f) => <option key={f.fn} value={"check:" + f.fn}>{f.label}</option>)}</optgroup>}
          {others.length > 0 && <optgroup label="Conditions">{others.map((c) => <option key={c.id} value={"check:" + c.id}>{c.name}</option>)}</optgroup>}
        </select>
        {remove && <button aria-label="Remove this test" onClick={remove}>×</button>}
      </div>
      {(test.is === "all" || test.is === "any") && <>
        {test.of.map((t, i) => <TestEditor key={i} {...shared} test={t} change={(n) => change({ ...test, of: test.of.map((x, j) => (j === i ? n : x)) })}
          remove={test.of.length > 1 ? () => change({ ...test, of: test.of.filter((_, j) => j !== i) }) : undefined} />)}
        <button onClick={() => change({ ...test, of: [...test.of, compare()] })}>＋ Add a test</button>
      </>}
      {test.is === "not" && <TestEditor {...shared} test={test.of} change={(of) => change({ ...test, of })} />}
      {test.is === "compare" && <div className="sg-compare">
        <ValueEditor {...shared} label="First value" value={test.a} change={(a) => change({ ...test, a })} />
        <select aria-label="Comparison" value={test.op} onChange={(e) => change({ ...test, op: e.target.value as typeof test.op })}>
          {OPS.map(([op, words]) => <option key={op} value={op}>{words}</option>)}
        </select>
        <ValueEditor {...shared} label="Second value" value={test.b} change={(b) => change({ ...test, b })} choices={pathOf(test.a, scope, system.vocabulary)?.choices} />
      </div>}
      {test.is === "set" && <ValueEditor {...shared} label="Value" value={test.of} change={(of) => change({ ...test, of })} />}
      {test.is === "check" && test.args.map((a, i) => (
        <label key={i}>{labels[i] ?? "input"}<ValueEditor {...shared} label={labels[i] ?? "input"} value={a} change={(n) => change({ ...test, args: test.args.map((x, j) => (j === i ? n : x)) })} /></label>
      ))}
      {test.is === "some" && <>
        <label>List<ValueEditor {...shared} label="List" value={test.list} change={(list) => change({ ...test, list })} lists /></label>
        <span>where “it”</span>
        <TestEditor {...shared} scope={[...scope, { id: test.item, label: "it", type: heldBy(test.list, system.vocabulary, scope) }]} test={test.of} change={(of) => change({ ...test, of })} />
      </>}
    </div>
  );
}

/** A value: something an input holds, one written here, or one the platform or the system works out. */
export function ValueEditor({ value, change, label, choices, lists, ...shared }: Shared & {
  value: ConditionValue; change: (v: ConditionValue) => void; label: string; choices?: string[]; lists?: boolean;
}) {
  const { scope, system, self } = shared, words = system.vocabulary;
  const paths = scope.flatMap((s) => [{ key: s.id, text: s.label, group: s.label }, ...(words.paths[s.type] ?? []).map((p) => ({ key: [s.id, ...p.path].join("."), text: p.label, group: s.label }))]);
  const facts = words.facts.filter((f) => f.gives !== "yesno" && (!lists || f.gives === "list")), formulas = words.formulas.filter((f) => (!lists || (f.of && !f.first)) && f.fn !== self), listed = scope.filter((s) => s.type === "creatures");
  const now = value.is === "path" ? (value.root ? "path:" + [value.root, ...value.path].join(".") : "") : value.is === "call" ? (value.fn ? "call:" + value.fn : "") : value.is;
  // A value the lists don't name still shows, and stays until another is chosen.
  const known = !now.includes(":") || paths.some((p) => "path:" + p.key === now) || [...facts, ...formulas].some((f) => "call:" + f.fn === now);
  function choose(next: string) {
    if (next.startsWith("path:")) { const [root, ...path] = next.slice(5).split("."); return change({ is: "path", root, path }); }
    if (next.startsWith("call:")) {
      const fn = next.slice(5), fact = facts.find((f) => f.fn === fn);
      return change({ is: "call", ...callOf(fn, fact?.inputs ?? formulas.find((f) => f.fn === fn && f.filter)?.inputs ?? formulas.find((f) => f.fn === fn)?.inputs.map((p) => (p === "c" ? "creature" : "")) ?? [], scope) });
    }
    change(next === "number" ? { is: "number", value: 0 } : next === "text" ? { is: "text", value: choices?.[0] ?? "" } : next === "yes" ? { is: "yes", value: true }
      : next === "nothing" ? { is: "nothing" } : next === "count" ? { is: "count", of: empty } : { is: "calc", op: "+", a: empty, b: { is: "number", value: 1 } });
  }
  const inputs = value.is === "call" ? facts.find((f) => f.fn === value.fn)?.inputs ?? formulas.find((f) => f.fn === value.fn)?.inputs ?? [] : [];
  return (
    <span className="sg-operand">
      <select aria-label={label} value={now} onChange={(e) => choose(e.target.value)}>
        <option value="" disabled>Choose…</option>
        {!known && <option value={now}>{now.slice(5)}</option>}
        {lists && listed.length > 0 && <optgroup label="Inputs">{listed.map((s) => <option key={s.id} value={"path:" + s.id}>{s.label}</option>)}</optgroup>}
        {!lists && scope.map((s) => <optgroup key={s.id} label={s.label}>{paths.filter((p) => p.key === s.id || p.key.startsWith(s.id + ".")).map((p) => <option key={p.key} value={"path:" + p.key}>{p.key === s.id ? s.label : s.label + " · " + p.text}</option>)}</optgroup>)}
        {!lists && <optgroup label="Written here"><option value="number">A number</option><option value="text">{choices ? "One of its values" : "Text"}</option><option value="yes">Yes or no</option><option value="nothing">Nothing</option></optgroup>}
        {!lists && <optgroup label="Work out"><option value="count">How many in a list</option><option value="calc">Calculate</option></optgroup>}
        <optgroup label="The platform knows">{facts.map((f) => <option key={f.fn} value={"call:" + f.fn}>{f.label}</option>)}</optgroup>
        {formulas.some((f) => f.filter) && <optgroup label="Filters">{formulas.filter((f) => f.filter).map((f) => <option key={f.fn} value={"call:" + f.fn}>{f.label}</option>)}</optgroup>}
        {formulas.some((f) => !f.filter) && <optgroup label="The system works out">{formulas.filter((f) => !f.filter).map((f) => <option key={f.fn} value={"call:" + f.fn}>{f.label}</option>)}</optgroup>}
      </select>
      {value.is === "number" && <input type="number" aria-label={label + " number"} value={Number.isFinite(value.value) ? value.value : ""} onChange={(e) => change({ is: "number", value: e.target.valueAsNumber || 0 })} />}
      {value.is === "text" && (choices?.length
        ? <select aria-label={label + " choice"} value={value.value} onChange={(e) => change({ is: "text", value: e.target.value })}>{!choices.includes(value.value) && <option value={value.value}>{value.value || "Choose…"}</option>}{choices.map((c) => <option key={c}>{c}</option>)}</select>
        : <input aria-label={label + " text"} value={value.value} maxLength={100} onChange={(e) => change({ is: "text", value: e.target.value })} />)}
      {value.is === "yes" && <select aria-label={label + " yes or no"} value={String(value.value)} onChange={(e) => change({ is: "yes", value: e.target.value === "true" })}><option value="true">Yes</option><option value="false">No</option></select>}
      {value.is === "call" && value.args.map((a, i) => <ValueEditor key={i} {...shared} label={inputs[i] ?? "input"} value={a} change={(n) => change({ ...value, args: value.args.map((x, j) => (j === i ? n : x)) })} />)}
      {value.is === "count" && <ValueEditor {...shared} label="List to count" lists value={value.of} change={(of) => change({ ...value, of })} />}
      {value.is === "calc" && <>
        <ValueEditor {...shared} label="Calculate from" value={value.a} change={(a) => change({ ...value, a })} />
        <select aria-label="Calculation" value={value.op} onChange={(e) => change({ ...value, op: e.target.value as "+" })}><option value="+">plus</option><option value="-">minus</option><option value="*">times</option><option value="/">divided by</option><option value="??">or if not set</option></select>
        <ValueEditor {...shared} label="Calculate with" value={value.b} change={(b) => change({ ...value, b })} />
      </>}
    </span>
  );
}
