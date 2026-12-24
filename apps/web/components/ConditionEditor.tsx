import type { ConditionDraft, ConditionResult, ConditionView, FilterDraft, FilterResult, FilterView } from "@wanderlust/contracts";
import { removeCondition, removeFilter, saveCondition, saveFilter, tryCondition, tryFilter } from "../app/condition-actions";
import { draftOf, filterDraftOf, heldBy } from "../lib/condition-test";
import { PieceExamples } from "./PieceExamples";
import { TestEditor, ValueEditor } from "./ConditionTest";
import { PieceEditor, type EditorProps } from "./PieceEditor";

export function ConditionRows({ rows }: { rows: ConditionView["rows"] }) {
  return <ul className="sg-test-rows">{rows.map((r, i) => <li key={i} style={{ paddingLeft: r.depth * 14 }}>{r.text}</li>)}</ul>;
}
const Locked = ({ rows }: { rows: ConditionView["rows"] }) => <><ConditionRows rows={rows} /><p>This test has parts that can&apos;t be edited here yet.</p></>;
const yesno = (v: boolean) => (v ? "yes" : "no");

export function ConditionEditor(props: EditorProps<ConditionView>) {
  const { system, piece } = props, locked = !!piece && !piece.test;
  const sent = (d: ConditionDraft) => ({ ...d, test: locked ? null : d.test });
  return (
    <PieceEditor {...props} noun="condition" example="Is bloodied" first={draftOf(piece)} locked={locked}
      save={(d, revision) => saveCondition(system.id, sent(d), revision, piece?.id)} remove={(revision) => removeCondition(system.id, piece!.id, revision)}>
      {(draft, set, scope, usedBy) => <>
        <small>True when</small>
        {locked ? <Locked rows={piece!.rows} /> : draft.test && <TestEditor test={draft.test} scope={scope} system={system} self={piece?.id} change={(test) => set({ ...draft, test })} />}
        {usedBy}
        {draft.inputs.some((i) => i.type === "any") ? <p>Examples aren&apos;t available for this condition yet.</p> : (
          <PieceExamples<ConditionDraft["examples"][number], ConditionResult> examples={draft.examples} test={JSON.stringify([draft.test, draft.inputs])} results={piece?.examples.map((e) => e.result) ?? []}
            fresh={{ expect: true }} change={(examples) => set({ ...draft, examples })}
            attempt={({ facts, expect }) => tryCondition(system.id, { ...(piece ? { id: piece.id } : {}), condition: { ...sent(draft), examples: [], name: draft.name.trim() || "New condition" }, facts, expect })}
            expected={(e, change) => (
              <select aria-label={"Expected answer for " + e.name} value={String(e.expect)} onChange={(x) => change({ ...e, expect: x.target.value === "true" })}>
                <option value="true">Expect yes</option><option value="false">Expect no</option>
              </select>
            )} says={(r) => "the answer is " + yesno(!!r.got)} />
        )}
      </>}
    </PieceEditor>
  );
}

/** A filter: the list it picks from, the test each thing is put to, and whether every match comes back or the first. */
export function FilterEditor(props: EditorProps<FilterView>) {
  const { system, piece } = props, locked = !!piece && !piece.test;
  const sent = (d: FilterDraft) => ({ ...d, test: locked ? null : d.test });
  return (
    <PieceEditor {...props} noun="filter" example="Enemies nearby" first={filterDraftOf(piece)} locked={locked}
      save={(d, revision) => saveFilter(system.id, sent(d), revision, piece?.id)} remove={(revision) => removeFilter(system.id, piece!.id, revision)}>
      {(draft, set, scope, usedBy) => <>
        {locked ? <Locked rows={piece!.rows} /> : <>
          <label>Pick from<ValueEditor lists label="Pick from" scope={scope} system={system} self={piece?.id} value={draft.list} change={(list) => set({ ...draft, list })} /></label>
          <label>Give back
            <select aria-label="Give back" value={draft.first ? "first" : "all"} onChange={(e) => set({ ...draft, first: e.target.value === "first" })}>
              <option value="all">Everything that matches</option><option value="first">Only the first match</option>
            </select>
          </label>
          <small>Keep “it” when</small>
          {draft.test && <TestEditor test={draft.test} system={system} self={piece?.id} scope={[...scope, { id: draft.item, label: "it", type: heldBy(draft.list, system.vocabulary, scope) }]} change={(test) => set({ ...draft, test })} />}
        </>}
        {usedBy}
        <PieceExamples<FilterDraft["examples"][number], FilterResult> examples={draft.examples} test={JSON.stringify([draft.list, draft.test, draft.first, draft.inputs])} results={piece?.examples.map((e) => e.result) ?? []}
          fresh={{ keep: [] }} change={(examples) => set({ ...draft, examples })}
          attempt={({ facts, keep }) => tryFilter(system.id, { ...(piece ? { id: piece.id } : {}), filter: { ...sent(draft), examples: [], name: draft.name.trim() || "New filter" }, facts, keep })}
          after={(e, change, r) => r.items.length > 0 && <fieldset><legend>Who should be kept?</legend>{r.items.map((i) => (
            <label key={i.key}><input type="checkbox" checked={e.keep.includes(i.key)} onChange={(x) => change({ ...e, keep: x.target.checked ? [...e.keep, i.key] : e.keep.filter((k) => k !== i.key) })} /> {i.words}</label>
          ))}</fieldset>}
          says={(r) => "it keeps " + (r.items.filter((i) => r.got!.includes(i.key)).map((i) => i.words).join(", ") || "nothing")} />
      </>}
    </PieceEditor>
  );
}
