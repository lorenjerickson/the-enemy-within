"use client";
import { alphabetical } from "@wanderlust/contracts";
import Link from "next/link";
import { useState, useTransition } from "react";
import type { ChangeHealth, Party, RosterEntry, ScopeRef } from "@wanderlust/contracts";
import { changeHealth, rollHealth, takeOutOfRun } from "../app/characters-actions";
import { useConfirm } from "./Confirm";

/**
 * F3d2: a run's roster for its GM: each character with its health, the living first, those at 0 marked down. A
 * character's maximum is rolled here once (the GM's Roll, each die shown); then the GM damages, heals, gives temporary
 * health or restores it. Every change is the run's only, recorded in its log.
 */
export function RunRoster({ scope, base, initial, rollsHealth }: { scope: ScopeRef; base: string; initial: RosterEntry[]; rollsHealth: boolean }) {
  const [roster, setRoster] = useState(initial);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [note, setNote] = useState<{ id: string; text: string; error?: boolean } | null>(null);
  const [busy, start] = useTransition();

  const roll = (c: RosterEntry) => start(async () => {
    const r = await rollHealth(scope, c.id);
    if (!r.ok) return setNote({ id: c.id, text: r.message, error: true });
    setRoster(r.value.characters);
    const h = r.value.characters.find((x) => x.id === c.id)?.health;
    setNote(h ? { id: c.id, text: `Rolled ${h.rolls.join(" + ")}${h.plus ? ` ${h.plus > 0 ? "+" : "-"} ${Math.abs(h.plus)}` : ""} = ${h.max} health.` } : null);
  });
  const change = (c: RosterEntry, how: ChangeHealth["how"]) => start(async () => {
    const amount = Number(amounts[c.id] ?? "");
    if (how !== "restore" && (!(amounts[c.id] ?? "").trim() || !Number.isInteger(amount) || amount < 0)) return setNote({ id: c.id, text: "Give a whole number, 0 or more.", error: true });
    const r = await changeHealth(scope, c.id, { how, amount: how === "restore" ? 0 : amount });
    if (!r.ok) return setNote({ id: c.id, text: r.message, error: true });
    setRoster(r.value.characters);
    setAmounts((a) => ({ ...a, [c.id]: "" }));
    setNote(null);
  });

  return (
    <ul className="cards">
      {roster.map((c) => (
        <li key={c.id} className={`card${c.down ? " down" : ""}`}>
          <span className="card-body">
            <Link href={`${base}/characters/${c.id}`} className="stretched"><strong>{c.name}</strong></Link>
            <span className="muted clamp">{c.card}</span>
            {c.health ? (
              <span>
                <strong>{c.down ? "Down" : `Health ${c.health.current} of ${c.health.max}`}</strong>
                {c.health.temporary ? ` · ${c.health.temporary} temporary` : ""}
                <span className="muted"> · rolled {c.health.dice}: {c.health.rolls.join(" + ")}{c.health.plus ? ` ${c.health.plus > 0 ? "+" : "-"} ${Math.abs(c.health.plus)}` : ""}</span>
              </span>
            ) : rollsHealth && <span className="muted">Health not rolled in this run yet ({c.healthDice}).</span>}
            <span className="above actions">
              {c.health ? (
                <>
                  <input type="number" min={0} step={1} inputMode="numeric" aria-label={`Amount for ${c.name}`} placeholder="Amount" style={{ width: "6em" }}
                    value={amounts[c.id] ?? ""} onChange={(e) => setAmounts((a) => ({ ...a, [c.id]: e.target.value }))} />
                  <button type="button" className="secondary" disabled={busy} onClick={() => change(c, "damage")}>Damage</button>
                  <button type="button" className="secondary" disabled={busy} onClick={() => change(c, "heal")}>Heal</button>
                  <button type="button" className="secondary" disabled={busy} onClick={() => change(c, "temporary")}>Temporary</button>
                  <button type="button" className="secondary" disabled={busy || c.health.current === c.health.max} onClick={() => change(c, "restore")}>Restore</button>
                </>
              ) : rollsHealth && <button type="button" disabled={busy} onClick={() => roll(c)}>Roll {c.healthDice}</button>}
            </span>
            {note?.id === c.id && <span role="status" className={note.error ? "error" : "done"}>{note.text}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** F6a1: the run's party for its GM: the players' characters in it, each of which the GM can take out (a confirm). */
export function RunParty({ scope, initial }: { scope: ScopeRef; initial: Party }) {
  const [party, setParty] = useState(initial);
  const [note, setNote] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const confirm = useConfirm();
  const takeOut = async (m: Party["members"][number]) => {
    if (!(await confirm({ title: `Take ${m.character.name} out of the run?`, message: `${m.player} can join a run again from their Tavern.`, confirm: "Take out", danger: true }))) return;
    start(async () => {
      const r = await takeOutOfRun(scope, m.userId);
      setNote(r.ok ? null : r.message);
      if (r.ok) setParty(r.value);
    });
  };
  return (
    <section aria-label="The party">
      <h3>The party</h3>
      {!party.members.length ? <p className="muted">No player has joined this run yet. Players join from their Tavern.</p> : (
        <ul className="plain">
          {alphabetical(party.members, (m) => m.character.name).map((m) => (
            <li key={m.userId}>
              <strong>{m.character.name}</strong> <span className="muted">played by {m.player}</span>{" "}
              <button type="button" className="secondary small" disabled={busy} onClick={() => void takeOut(m)}>Take {m.character.name} out of the run</button>
            </li>
          ))}
        </ul>
      )}
      {note && <p role="alert">{note}</p>}
    </section>
  );
}
