"use client";
import { byName } from "@wanderlust/contracts";
import { useEffect, useState } from "react";
import type { AskedRoll, MyRolls, RollDone, RunAddress, Sight } from "@wanderlust/contracts";
import { useSystemLists } from "./SystemLists";
import { answerRoll, askRoll, closeMine, rollMine, rollPreset } from "../app/run-actions";
import { ROLL_WORDS, RULE_ROLL, termsWords, modeLabel, modeNote, moreRolls, partFormula, rollName, rollPrompt } from "../lib/runWords";
import { Dice } from "./Dice";

/**
 * F6c1 (the old app's RollPrompt): the roll a player is asked for, over the map: what it's for, how many more wait, the
 * formula and its mode, and Roll. The server rolls, and the dice show its numbers; then the total, the outcome and
 * Close. A blind roll (Loren): they still click Roll, but never see the dice or the result.
 */
export function RollPrompt({ run, rolls, playing, onChange }: { run: RunAddress; rolls: MyRolls; playing?: string; onChange: (r: MyRolls) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const r = rolls.open;
  if (!r) return null;
  const act = async (go: typeof rollMine) => {
    setBusy(true);
    setProblem(null);
    const out = await go(run, r.id, playing);
    setBusy(false);
    if (!out.ok) return setProblem(go === rollMine ? `The dice didn't roll: ${out.message}` : out.message);
    onChange(out.value);
  };
  const rolled = r.result;
  return (
    <dialog open className="confirm play-roll" aria-labelledby="play-roll-title">
      <h2 id="play-roll-title">{rollPrompt(r)}</h2>
      {rolls.more > 0 && <p className="muted small">{moreRolls(rolls.more)}</p>}
      <p className="play-roll-line">
        {/* F6c2 (the old prompt): hover or focus the formula for where each part comes from. */}
        <span className="play-roll-formula" tabIndex={0}>
          <span className="play-roll-formula-text">{r.formula}</span>
          <span role="tooltip" className="play-roll-breakdown">
            <table><tbody>
              {r.parts.map((p, i) => (
                <tr key={i}>
                  <td className="mono">{partFormula(p.formula, i === 0)}</td><td>{p.source}</td>
                  {rolled && <td className="mono">{i === 0 ? `[${rolled.faces[rolled.kept]}]` : ""}{i === 0 && rolled.faces.length > 1 && <s className="muted"> {rolled.faces[1 - rolled.kept]}</s>}</td>}
                </tr>
              ))}
            </tbody></table>
            {modeNote(r.mode) && <small className="muted">{modeNote(r.mode)}</small>}
          </span>
        </span>
        <span className={`chip play-mode-${r.mode}`}>{modeLabel(r.mode)}</span>
      </p>
      {r.blind && <p className="muted" role="note">{ROLL_WORDS.blind}</p>}
      {rolled && (
        <>
          <Dice faces={rolled.faces} kept={rolled.kept} />
          <p className="play-roll-total"><strong>{rolled.total}</strong></p>
          <p className={rolled.outcome.includes("make it.") && !rolled.outcome.includes("don't") ? "success" : "warning"}>{rolled.outcome}</p>
        </>
      )}
      {problem && <p className="error" role="alert">{problem}</p>}
      <p className="actions end">
        {r.rolled
          ? <button type="button" autoFocus disabled={busy} onClick={() => void act(closeMine)}>{ROLL_WORDS.close}</button>
          : <button type="button" autoFocus disabled={busy} onClick={() => void act(rollMine)}>{busy ? ROLL_WORDS.rolling : ROLL_WORDS.roll}</button>}
      </p>
    </dialog>
  );
}

/**
 * The rolls the system's rules wait for. Whoever has one to make gets it over the map: what the designer called it, the
 * formula, and Roll; then every die and the total. The GM also has a list of everyone's, to roll one for them or drop it.
 */
export function RuleRolls({ run, rolls, gm, playing, acting, onSight }: { run: RunAddress; rolls: Sight["rolls"]; gm: boolean; playing?: string; acting?: string; onSight: (s: Sight) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<RollDone | null>(null);
  const answer = async (id: string, how: "roll" | "drop") => {
    setBusy(true);
    setProblem(null);
    const out = await answerRoll(run, id, how, playing, acting);
    setBusy(false);
    if (!out.ok) return setProblem(out.message);
    setDone(out.value.done);
    onSight(out.value.sight);
  };
  const mine = rolls.filter((r) => r.yours), next = gm ? undefined : mine[0], sides = [...new Set(done?.terms.flatMap((t) => (t.faces ? [Number(t.term.split("d")[1])] : [])))];
  return (
    <>
      {gm && rolls.length > 0 && (
        <section className="play-actions" aria-label={RULE_ROLL.waiting}>
          <h2>{RULE_ROLL.waiting}</h2>
          <ul className="plain">
            {rolls.map((r) => (
              <li key={r.id}>
                <p><strong>{r.name}</strong> · {r.label} <span className="mono">{r.formula}</span></p>
                <p className="actions">
                  <button type="button" className="small" disabled={busy} onClick={() => void answer(r.id, "roll")}>{r.yours ? ROLL_WORDS.roll : RULE_ROLL.forThem}</button>
                  <button type="button" className="small secondary" disabled={busy} title={RULE_ROLL.dropNote} onClick={() => void answer(r.id, "drop")}>{RULE_ROLL.drop}</button>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {(done || next) && (
        <dialog open className="confirm play-roll" aria-labelledby="play-rule-roll-title">
          <h2 id="play-rule-roll-title">{done ? done.label : next!.label}</h2>
          {!done && mine.length > 1 && <p className="muted small">{moreRolls(mine.length - 1)}</p>}
          <p className="play-roll-line"><span className="play-roll-formula-text">{done ? done.formula : next!.formula}</span></p>
          {done && sides.length === 1 && <Dice faces={done.terms.flatMap((t) => t.faces ?? [])} sides={sides[0]} />}
          {done && <><p className="mono">{termsWords(done.terms)}</p><p className="play-roll-total"><strong>{done.total}</strong></p></>}
          <p className="actions end">
            {done ? <button type="button" autoFocus onClick={() => setDone(null)}>{ROLL_WORDS.close}</button>
              : <button type="button" autoFocus disabled={busy} onClick={() => void answer(next!.id, "roll")}>{busy ? ROLL_WORDS.rolling : ROLL_WORDS.roll}</button>}
          </p>
        </dialog>
      )}
      {problem && <p className="error" role="alert">{problem}</p>}
    </>
  );
}

/**
 * F6c1: the GM asks a character for a roll on the spot (a check or a save, blind or not), and sees every roll asked:
 * waiting, or its total; a blind roll's dice too (item 58).
 */
export function RollAsk({ run, who, asked, onAsked }: { run: RunAddress; who: { id: string; name: string }[]; asked: AskedRoll[]; onAsked: () => void }) {
  // V3b: what can be rolled comes from the world's system.
  const groups = useSystemLists().modifierTargets;
  const ROLLABLE = groups.filter(([group]) => group === "Attributes" || group === "Skills");
  const ATTRIBUTES = groups.find(([g]) => g === "Attributes")?.[1] ?? [];
  const [character, setCharacter] = useState(who[0]?.id ?? "");
  const [kind, setKind] = useState<"check" | "save">("check");
  const [roll, setRoll] = useState("skill:perception");
  const [save, setSave] = useState(ATTRIBUTES[0]?.[0] ?? "attribute:dexterity");
  const [dc, setDc] = useState(12);
  const [blind, setBlind] = useState(false);
  // F6c2 (Loren): the GM grants advantage or disadvantage at their discretion; effects may have preselected it.
  const [mode, setMode] = useState<"normal" | "advantage" | "disadvantage">("normal");
  const who0 = character || who[0]?.id || "";
  const rolling = kind === "save" ? `save:${save.split(":")[1]}` : roll;
  useEffect(() => {
    if (!who0) return;
    let gone = false;
    void rollPreset(run, who0, rolling).then((m) => { if (!gone) setMode(m); });
    return () => { gone = true; };
  }, [who0, rolling]); // eslint-disable-line react-hooks/exhaustive-deps
  const [problem, setProblem] = useState<string | null>(null);
  const ask = async () => {
    setProblem(null);
    const r = await askRoll(run, { character: who0, roll: rolling, dc: kind === "save" ? dc : null, blind, mode });
    if (!r.ok) return setProblem(r.message);
    onAsked();
  };
  const open = asked.filter((a) => a.status !== "closed" || a.total !== null).slice(-6).reverse();
  return (
    <section className="play-ask" aria-label="Ask for a roll">
      <h2 className="eyebrow play-section">Ask for a roll</h2>
      {who.length ? (
        <div className="play-ask-form">
          <select aria-label="Who rolls" value={character || who[0]!.id} onChange={(e) => setCharacter(e.target.value)}>
            {byName(who).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
          <select aria-label="Check or save" value={kind} onChange={(e) => setKind(e.target.value as "check" | "save")}>
            <option value="check">Check</option>
            <option value="save">Save</option>
          </select>
          {kind === "check" ? (
            <select aria-label="What's rolled" value={roll} onChange={(e) => setRoll(e.target.value)}>
              {ROLLABLE.map(([group, opts]) => <optgroup key={group} label={group}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</optgroup>)}
            </select>
          ) : (
            <>
              <select aria-label="Which save" value={save} onChange={(e) => setSave(e.target.value)}>
                {ATTRIBUTES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <label className="small">DC <input type="number" min={0} max={99} className="play-dc" value={dc} onChange={(e) => setDc(Number(e.target.value) || 0)} /></label>
            </>
          )}
          <select aria-label="Advantage" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            {(["normal", "advantage", "disadvantage"] as const).map((m) => <option key={m} value={m}>{modeLabel(m)}</option>)}
          </select>
          <label className="small"><input type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} /> Blind (only you see the result)</label>
          <button type="button" className="small" onClick={() => void ask()}>Ask</button>
        </div>
      ) : <p className="muted small">No one to ask yet.</p>}
      {problem && <p className="error" role="alert">{problem}</p>}
      {!!open.length && (
        <ol className="plain play-asked">
          {open.map((a) => (
            <li key={a.id}>
              <strong>{a.name}</strong> {rollName(a.roll)}{a.mode !== "normal" ? `, ${modeLabel(a.mode).toLowerCase()}` : ""}{a.blind ? " (blind)" : ""}:{" "}
              {a.total === null ? <span className="muted">waiting for their roll</span> : <span>{a.total}{a.faces ? ` (dice ${(a.mode === "normal" ? a.faces.slice(0, 1) : a.faces).join(", ")})` : ""}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
