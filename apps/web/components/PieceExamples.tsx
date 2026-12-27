import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ConditionExample } from "@wanderlust/contracts";
import type { ConditionNeed } from "@wanderlust/contracts/conditions";

type Fact = ConditionExample["facts"][string];
type Example = Pick<ConditionExample, "name" | "facts">;
type Result = { asked: ConditionNeed[]; need: ConditionNeed | null; passes: boolean; why?: string };
type Kind<E, R> = {
  attempt: (e: E) => Promise<{ result?: R; error?: string }>;
  /** What it should answer: beside its name, or after what's so. */
  expected?: (e: E, change: (e: E) => void) => ReactNode; after?: (e: E, change: (e: E) => void, r: R) => ReactNode;
  says: (r: R) => string;
};

/** Examples of a condition or filter: what's so, and the answer it should give. It asks for each thing the test reads. */
export function PieceExamples<E extends Example, R extends Result>({ examples: list, test, results, fresh, change, ...kind }: Kind<E, R> & {
  examples: E[]; test: string; results: R[]; fresh: Omit<E, "name" | "facts">; change: (examples: E[]) => void;
}) {
  return (
    <>
      <small>Examples</small>
      {list.map((e, i) => <OneExample<E, R> key={i} example={e} test={test} first={results[i]} {...kind}
        change={(n) => change(list.map((x, j) => (j === i ? n : x)))} remove={() => change(list.filter((_, j) => j !== i))} />)}
      <button onClick={() => change([...list, { name: "Example " + (list.length + 1), facts: {}, ...fresh } as unknown as E])}>＋ Add example</button>
    </>
  );
}

function OneExample<E extends Example, R extends Result>({ example, test, first, attempt, expected, after, says, change, remove }: Kind<E, R> & {
  example: E; test: string; first?: R; change: (e: E) => void; remove: () => void;
}) {
  const [now, setNow] = useState<{ result?: R; error?: string }>({ result: first });
  const latest = useRef(0), run = useRef(attempt);
  run.current = attempt;
  const { name: _name, ...asked } = example, trying = JSON.stringify(asked);
  useEffect(() => {
    // Only the newest answer counts; typing waits a moment before it's tried.
    const at = ++latest.current;
    const timer = setTimeout(() => void run.current({ name: "", ...JSON.parse(trying) } as E).then(
      (r) => { if (at === latest.current) setNow((was) => (r.result ? r : { ...was, error: r.error })); },
      () => { if (at === latest.current) setNow((was) => ({ ...was, error: "Couldn't try it. Check the connection." })); }), 250);
    return () => clearTimeout(timer);
  }, [trying, test]);
  const { result, error } = now;
  return (
    <div className="sg-example">
      <div className="sg-input">
        <input aria-label="Example name" value={example.name} maxLength={100} onChange={(e) => change({ ...example, name: e.target.value })} />
        {expected?.(example, change)}
        <button aria-label={"Remove " + example.name} onClick={remove}>×</button>
      </div>
      {result?.asked.map((n) => (
        <label key={n.key} className="sg-fact"><span>{n.words}{n.answer === "yesno" ? "?" : ""}</span>
          <Answer need={n} value={example.facts[n.key]} change={(v) => { const { [n.key]: _, ...rest } = example.facts; change({ ...example, facts: v === undefined ? rest : { ...rest, [n.key]: v } }); }} />
        </label>
      ))}
      {result && after?.(example, change, result)}
      <p role="status" className={error || (result && !result.need && !result.passes) ? "sg-failing" : ""}>
        {error ? error : !result ? "Trying…" : result.need ? "Answer the last question to see the result."
          : result.why ? "It couldn't be worked out: " + result.why : (result.passes ? "Passes" : "Doesn't pass") + ": " + says(result) + "."}
      </p>
    </div>
  );
}

function Answer({ need, value, change }: { need: ConditionNeed; value: Fact | undefined; change: (v: Fact | undefined) => void }) {
  const label = "Answer: " + need.words;
  const pick = (options: [string, string, Fact][]) => (
    <select aria-label={label} value={options.find(([, , v]) => v === value)?.[0] ?? ""} onChange={(e) => change(options.find(([k]) => k === e.target.value)?.[2])}>
      <option value="">Choose…</option>{options.map(([k, words]) => <option key={k} value={k}>{words}</option>)}
    </select>
  );
  if (need.answer === "yesno") return pick([["yes", "Yes", true], ["no", "No", false]]);
  if (need.answer === "set") return pick([["set", "It's set", true], ["none", "Nothing", null]]);
  if (need.choices) return pick([...need.choices.map((c) => ["c:" + c, c, c] as [string, string, Fact]), ["none", "Nothing", null]]);
  if (need.answer === "text") return (
    <span className="sg-or-nothing">
      <input aria-label={label} value={typeof value === "string" ? value : ""} maxLength={100} placeholder={value === null ? "Nothing" : "Type a value"} onChange={(e) => change(e.target.value || undefined)} />
      <button aria-pressed={value === null} aria-label={label + " nothing"} onClick={() => change(value === null ? undefined : null)}>Nothing</button>
    </span>
  );
  return <input type="number" step={need.answer === "count" ? 1 : "any"} aria-label={label} min={need.answer === "count" ? 0 : undefined} max={need.answer === "count" ? 5 : undefined} value={typeof value === "number" ? value : ""}
    onChange={(e) => change(e.target.value === "" ? undefined : Number(e.target.value))} />;
}
