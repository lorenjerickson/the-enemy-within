"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Party, RunAddress, RunState } from "@wanderlust/contracts";
import { doCommand, partyNow } from "../app/run-actions";
import { GM_LOBBY } from "../lib/sessionWords";
import { Attendance } from "./Attendance";
import { usePrompt } from "./Confirm";

export const sessionHref = (run: RunAddress, n: number) => `/worlds/${run.worldId}/campaigns/${run.campaignId}/runs/${run.runId}/sessions/${n}`;
export const playHref = (run: RunAddress) => `/play/${run.worldId}/${run.campaignId}/${run.runId}`;

/**
 * F6P3, as the old app's startSession: "Start new session" ends a running session first (asking for the GM's words,
 * F6P2 (c)) and opens the next one's lobby, then goes to that session's page.
 */
export function StartSession({ run, state }: { run: RunAddress; state: Pick<RunState, "status" | "session" | "lobby"> }) {
  const router = useRouter();
  const prompt = usePrompt();
  const [error, setError] = useState<string | null>(null);
  if (state.status === "ended" || state.lobby?.open) return null;
  const running = state.status === "in-session";
  return (
    <span className="row">
      {running && <span className="muted small">ends the running session</span>}
      <button type="button" onClick={async () => {
        const summary = running ? await prompt({ title: `End session ${state.session}?`, message: "Starting a new session ends the running one.", label: "Summary", confirm: "End it and start", maxLength: 4000 }) : "";
        if (summary === null) return;
        const r = await doCommand(run, running ? { type: "open-session", summary } : { type: "open-session" }, crypto.randomUUID());
        if (!r.ok) return setError(r.message);
        router.push(sessionHref(run, state.session + 1));
      }}>Start new session</button>
      {error && <span className="error" role="alert">{error}</span>}
    </span>
  );
}

/**
 * F6P3, as the old session page's lobby: Begin session (which takes the GM to the play screen), the GM's line and
 * every player's attendance, asked again every 3 seconds (the old page's AutoRefresh).
 */
export function SessionLobby({ run, first }: { run: RunAddress; first: Party }) {
  const router = useRouter();
  const [party, setParty] = useState(first);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => void partyNow(run).then((p) => p && setParty(p));
    const timer = setInterval(tick, 3000);
    return () => clearInterval(timer);
  }, [run.runId]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <p className="row end">
        <button type="button" onClick={async () => {
          const r = await doCommand(run, { type: "begin-session" }, crypto.randomUUID());
          if (!r.ok) return setError(r.message);
          router.push(playHref(run));
        }}>Begin session</button>
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="narrow">
        <p className="muted">{GM_LOBBY}</p>
        <Attendance run={run} party={party} manage onDone={(m) => { setError(m); void partyNow(run).then((p) => p && setParty(p)); }} />
      </div>
    </>
  );
}
