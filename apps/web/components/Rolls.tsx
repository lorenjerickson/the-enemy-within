"use client";
import { useState } from "react";
import type { AskedRoll, MyRolls, RunAddress } from "@wanderlust/contracts";
import { MODIFIER_TARGET_GROUPS } from "@wanderlust/engine/modifiers";
import { askRoll, closeMine, rollMine } from "../app/run-actions";
import { ROLL_WORDS, modeLabel, moreRolls, rollName, rollPrompt } from "../lib/runWords";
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
      <p><span title={`${r.formula}: a d20, plus the bonus`}>{r.formula}</span> · {modeLabel(r.mode)}</p>
      {r.blind && <p className="muted" role="note">{ROLL_WORDS.blind}</p>}
      {rolled && (
        <>
          <Dice faces={rolled.faces.slice(0, 1)} />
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

const ROLLABLE = MODIFIER_TARGET_GROUPS.filter(([group]) => group === "Attributes" || group === "Skills");
const ATTRIBUTES = (MODIFIER_TARGET_GROUPS.find(([g]) => g === "Attributes")?.[1] ?? []) as [string, string][];

/**
 * F6c1: the GM asks a character for a roll on the spot (a check or a save, blind or not), and sees every roll asked:
 * waiting, or its total; a blind roll's dice too (item 58).
 */
export function RollAsk({ run, who, asked, onAsked }: { run: RunAddress; who: { id: string; name: string }[]; asked: AskedRoll[]; onAsked: () => void }) {
  const [character, setCharacter] = useState(who[0]?.id ?? "");
  const [kind, setKind] = useState<"check" | "save">("check");
  const [roll, setRoll] = useState("skill:perception");
  const [save, setSave] = useState(ATTRIBUTES[0]?.[0] ?? "attribute:dexterity");
  const [dc, setDc] = useState(12);
  const [blind, setBlind] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const ask = async () => {
    setProblem(null);
    const r = await askRoll(run, { character: character || who[0]!.id, roll: kind === "save" ? `save:${save.split(":")[1]}` : roll, dc: kind === "save" ? dc : null, blind });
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
            {who.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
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
          <label className="small"><input type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} /> Blind (only you see the result)</label>
          <button type="button" className="small" onClick={() => void ask()}>Ask</button>
        </div>
      ) : <p className="muted small">No one to ask yet.</p>}
      {problem && <p className="error" role="alert">{problem}</p>}
      {!!open.length && (
        <ol className="plain play-asked">
          {open.map((a) => (
            <li key={a.id}>
              <strong>{a.name}</strong> {rollName(a.roll)}{a.blind ? " (blind)" : ""}:{" "}
              {a.total === null ? <span className="muted">waiting for their roll</span> : <span>{a.total}{a.faces ? ` (dice ${a.faces[0]})` : ""}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
