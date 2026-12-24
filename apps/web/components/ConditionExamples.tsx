import { useEffect, useRef, useState } from "react";
import type { ConditionDraft, ConditionExample, ConditionResult } from "@wanderlust/contracts";
import type { ConditionNeed } from "@wanderlust/contracts/conditions";

type Fact = ConditionExample["facts"][string];
type Attempt = (facts: ConditionExample["facts"], expect: boolean) => Promise<{ result?: ConditionResult; error?: string }>;

/** Examples of a condition: what's so, and the answer it should give. It asks for each thing the test reads. */
export function ConditionExamples({ draft, results, change, attempt }: {
  draft: ConditionDraft; results: ConditionResult[]; change: (examples: ConditionExample[]) => void; attempt: Attempt;
}) {
  const list = draft.examples;
  const set = (at: number, next: ConditionExample) => change(list.map((e, i) => (i === at ? next : e)));
  return (
    <>
      <small>Examples</small>
      {list.map((e, i) => <OneExample key={i} example={e} test={JSON.stringify([draft.test, draft.inputs])} first={results[i]} attempt={attempt}
        change={(n) => set(i, n)} remove={() => change(list.filter((_, j) => j !== i))} />)}
      <button onClick={() => change([...list, { name: "Example " + (list.length + 1), facts: {}, expect: true }])}>＋ Add example</button>
    </>
  );
}

function OneExample({ example, test, first, attempt, change, remove }: {
  example: ConditionExample; test: string; first?: ConditionResult; attempt: Attempt; change: (e: ConditionExample) => void; remove: () => void;
}) {
  const [now, setNow] = useState<{ result?: ConditionResult; error?: string }>({ result: first });
  const latest = useRef(0), run = useRef(attempt);
  run.current = attempt;
  const facts = JSON.stringify(example.facts);
  useEffect(() => {
    // Only the newest answer counts; typing waits a moment before it's tried.
    const at = ++latest.current;
    const timer = setTimeout(() => void run.current(JSON.parse(facts), example.expect).then(
      (r) => { if (at === latest.current) setNow((was) => (r.result ? r : { ...was, error: r.error })); },
      () => { if (at === latest.current) setNow((was) => ({ ...was, error: "Couldn't try it. Check the connection." })); }), 250);
    return () => clearTimeout(timer);
  }, [facts, example.expect, test]);
  const { result, error } = now;
  return (
    <div className="sg-example">
      <div className="sg-input">
        <input aria-label="Example name" value={example.name} maxLength={100} onChange={(e) => change({ ...example, name: e.target.value })} />
        <select aria-label={"Expected answer for " + example.name} value={String(example.expect)} onChange={(e) => change({ ...example, expect: e.target.value === "true" })}>
          <option value="true">Expect yes</option><option value="false">Expect no</option>
        </select>
        <button aria-label={"Remove " + example.name} onClick={remove}>×</button>
      </div>
      {result?.asked.map((n) => (
        <label key={n.key} className="sg-fact"><span>{n.words}{n.answer === "yesno" ? "?" : ""}</span>
          <Answer need={n} value={example.facts[n.key]} change={(v) => { const { [n.key]: _, ...rest } = example.facts; change({ ...example, facts: v === undefined ? rest : { ...rest, [n.key]: v } }); }} />
        </label>
      ))}
      <p role="status" className={error || (result && !result.need && !result.passes) ? "sg-failing" : ""}>
        {error ? error : !result ? "Trying…" : result.need ? "Answer the last question to see the result."
          : result.why ? "It couldn't be worked out: " + result.why : (result.passes ? "Passes" : "Doesn't pass") + ": the answer is " + (result.got ? "yes" : "no") + "."}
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
  if (need.answer === "text") return <input aria-label={label} value={typeof value === "string" ? value : ""} maxLength={100} placeholder="Type a value" onChange={(e) => change(e.target.value || undefined)} />;
  return <input type="number" aria-label={label} min={need.answer === "count" ? 0 : undefined} max={need.answer === "count" ? 5 : undefined} value={typeof value === "number" ? value : ""}
    onChange={(e) => change(e.target.value === "" ? undefined : Number(e.target.value))} />;
}
