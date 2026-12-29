import { byName } from "@wanderlust/contracts";
import { useState } from "react";
import { boostTarget, diagramEffect } from "@wanderlust/contracts/diagram";
import { TimeUnit } from "@wanderlust/contracts/f2a";
import { ATTRIBUTES } from "@wanderlust/domain";
import { blankEffect, effectText, modifierText, type EffectDraft } from "../lib/diagram-actions";

export const effectMime = "application/x-wanderlust-effect";

export function EffectLibrary({ definitions, query = "", place, save }: {
  definitions: EffectDraft[];
  /** What's looked for in the list it's part of. */
  query?: string;
  place: (d: EffectDraft) => void;
  save: (d: EffectDraft) => void;
}) {
  const [draft, setDraft] = useState<EffectDraft>();
  const [target, setTarget] = useState("");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"advantage" | "disadvantage">("disadvantage");
  const duration = draft?.duration;
  const timed = typeof duration === "object" && duration;
  function open(d?: EffectDraft) {
    setDraft(d);
    setTarget("");
    setAmount("");
  }
  const duplicate = draft && definitions.some((d) => d.id !== draft.id && d.name.toLowerCase() === draft.name.trim().toLowerCase());
  const roll = target === "roll:attack" || target === "roll:attacked";
  const parsed = diagramEffect.safeParse(draft);
  return (
    <section className="sg-library">
      <small>Effects</small>
      {definitions.length > 0 && <p>Drag or click to add a shared Effect source.</p>}
      {byName(definitions).filter((d) => d.name.toLowerCase().includes(query.trim().toLowerCase())).map((d) => (
        <div key={d.id} className="sg-definition">
          <button draggable onClick={() => place(d)} onDragStart={(e) => {
            e.dataTransfer.setData(effectMime, d.id);
            e.dataTransfer.effectAllowed = "copy";
          }}>
            {d.name}<span className="sg-muted">{effectText(d)}</span>
          </button>
          <button aria-label={"Edit effect " + d.name} onClick={() => open(d)}>Edit</button>
        </div>
      ))}
      {!draft ? <button onClick={() => open(blankEffect())}>＋ New effect</button> :
        <form onSubmit={(e) => {
          e.preventDefault();
          if (!parsed.success || duplicate || target) return;
          save(parsed.data);
          open();
        }}>
          <label>Effect name
            <input value={draft.name} maxLength={100} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          {duplicate && <p role="alert">Choose a different name.</p>}
          <small>Initial save</small>
          <label>Attribute
            <select value={draft.applySaveAttr} onChange={(e) =>
              setDraft({ ...draft, applySaveAttr: e.target.value as EffectDraft["applySaveAttr"] })}>
              <option value="">Choose attribute</option>
              {ATTRIBUTES.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label>Difficulty (DC)
            <input type="number" min={0} max={40} value={draft.applySaveDc ?? ""} placeholder="Unset"
              onChange={(e) => setDraft({ ...draft, applySaveDc: e.target.value === "" ? null : e.target.valueAsNumber })} />
          </label>
          <p>A successful initial save prevents application.</p>
          <small>Duration</small>
          <select aria-label="Duration" value={timed ? timed.unit : duration || ""}
            onChange={(e) => {
              const unit = e.target.value;
              setDraft({ ...draft, duration: !unit ? null : unit === "permanent" ? unit :
                { n: timed ? timed.n : 1, unit: TimeUnit.parse(unit) } });
            }}>
            <option value="">Choose duration</option>
            {TimeUnit.options.map((u) => <option key={u}>{u}</option>)}
            <option value="permanent">Until removed</option>
          </select>
          {timed && <input aria-label="Duration count" type="number" min={1} value={timed.n || ""}
            onChange={(e) => setDraft({ ...draft, duration: { ...timed, n: Number(e.target.value) } })} />}
          <small>Target modifiers</small>
          <p>These changes last while the effect is active.</p>
          {draft.modifiers.map((m, i) => (
            <button type="button" key={i} onClick={() =>
              setDraft({ ...draft, modifiers: draft.modifiers.filter((_, j) => j !== i) })}>
              Remove {modifierText(m)}
            </button>
          ))}
          <select aria-label="Modifier target" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Choose modifier</option>
            {boostTarget.options.map((t) => <option key={t} value={t}>Adjust {t}</option>)}
            <option value="roll:attack">Attack rolls</option>
            <option value="roll:attacked">Rolls against target</option>
          </select>
          {target && (roll ?
            <select aria-label="Roll mode" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
              <option>disadvantage</option><option>advantage</option>
            </select> :
            <input aria-label="Signed modifier" placeholder="Signed integer" value={amount} onChange={(e) => setAmount(e.target.value)} />)}
          {target && <button type="button" disabled={draft.modifiers.length >= 40 || (!roll && !/^-?[1-9]\d{0,5}$/.test(amount))}
            onClick={() => {
              const m: EffectDraft["modifiers"][number] = roll
                ? { kind: "roll", roll: target === "roll:attack" ? "attack" : "attacked", mode }
                : { kind: "boost", target: boostTarget.parse(target), value: amount };
              setDraft({ ...draft, modifiers: [...draft.modifiers, m] });
              setTarget("");
              setAmount("");
            }}>Add modifier</button>}
          <p>{effectText(draft)}</p>
          <button disabled={!parsed.success || !!duplicate || !!target}>
            {definitions.some((d) => d.id === draft.id) ? "Update all uses" : "Add to library"}
          </button>
          <button type="button" onClick={() => open()}>Cancel</button>
        </form>}
    </section>
  );
}
