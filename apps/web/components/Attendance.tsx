"use client";

import { alphabetical } from "@wanderlust/contracts";
import type { Party, RunAddress } from "@wanderlust/contracts";
import { setAttendance } from "../app/run-actions";
import { attendanceButtons, presenceState } from "../lib/sessionWords";

/**
 * F6P2, as the old app's PlayerPresence: each player in the run's party with a dot and their state ("here", "not here
 * yet", "GM plays", "here (GM was playing)", "left out"), and for the GM: Add (GM plays), Remove, Let in. In the lobby
 * and during play.
 */
export function Attendance({ run, party, manage, onDone }: { run: RunAddress; party: Party; manage: boolean; onDone?: (message: string | null) => void }) {
  if (!party.members.length) return <p className="muted">No players&apos; characters are in this run yet.</p>;
  return (
    <ul className="plain lobby-players">
      {alphabetical(party.members, (m) => m.player).map((m) => {
        const how = party.lobby?.who.find((x) => x.userId === m.userId)?.how ?? null;
        const here = party.present.includes(m.userId);
        const set = async (to: "played-for" | "kept-out" | null) => {
          const r = await setAttendance(run, m.userId, to);
          onDone?.(r.ok ? null : r.message ?? "That didn't work.");
        };
        return (
          <li key={m.userId} className="row">
            <span className={`lobby-dot ${how === "kept-out" ? "out" : here ? "here" : how === "played-for" ? "gm" : ""}`} aria-hidden />
            <strong>{m.player}</strong> <span className="muted">{m.character.name}</span> <span className="chip">{presenceState(how, here)}</span>
            {manage && attendanceButtons(how, here).map((b) => b === "add"
              ? <button key={b} type="button" className="small" title="They're away: you play their character" onClick={() => void set("played-for")}>Add (GM plays)</button>
              : b === "remove"
                ? <button key={b} type="button" className="small secondary" title="Keep them out of this session" onClick={() => void set("kept-out")}>Remove</button>
                : <button key={b} type="button" className="small" onClick={() => void set(null)}>Let in</button>)}
          </li>
        );
      })}
    </ul>
  );
}
