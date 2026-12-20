"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAccessToken } from "@auth0/nextjs-auth0";
import { live } from "@wanderlust/client";
import type { Party, RunAddress, RunState } from "@wanderlust/contracts";
import { imHere } from "../app/players-actions";
import { lobbyLine, presenceState } from "../lib/sessionWords";

/**
 * F6P1, as the old app's run lobby: a player waiting for the session to begin. They're present while this page is open
 * (it checks in every 3 seconds); it lists who's here, and when the GM begins it takes them to the play screen, unless
 * the GM left them out.
 */
export function Lobby({ run, me, initial, state, liveUrl }: { run: RunAddress; me: string; initial: Party; state: RunState; liveUrl: string }) {
  const router = useRouter();
  const [party, setParty] = useState(initial);
  const [status, setStatus] = useState(state.status);
  const keptOut = party.lobby?.who.find((x) => x.userId === me)?.how === "kept-out";
  const play = `/play/${run.worldId}/${run.campaignId}/${run.runId}`;

  useEffect(() => {
    const tick = () => void imHere(run.worldId, run.campaignId!, run.runId).then((r) => r.ok && setParty(r.value));
    tick();
    const timer = setInterval(tick, 3000);
    const c = live({ baseUrl: liveUrl, token: () => getAccessToken() });
    const stop = c.watchRun(run, () => 0, (u) => {
      setStatus(u.kind === "fresh" ? u.view.state.status : u.state.status);
      tick();
    });
    return () => { clearInterval(timer); stop(); c.close(); };
  }, [liveUrl, run.runId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (status === "in-session" && !keptOut) router.push(play);
  }, [status, keptOut, play, router]);

  const session = party.lobby?.session ?? null;
  if (!session) return <p className="muted">There&apos;s no session right now.</p>;
  return (
    <>
      <h1>Session {session}</h1>
      <p className={keptOut ? "note" : "muted"} role="status">{lobbyLine(keptOut)}</p>
      <ul className="plain lobby-players">
        {party.members.map((m) => {
          const how = party.lobby?.who.find((x) => x.userId === m.userId)?.how ?? null;
          const here = party.present.includes(m.userId);
          return (
            <li key={m.userId} className="row">
              <span className={`lobby-dot ${how === "kept-out" ? "out" : here ? "here" : how === "played-for" ? "gm" : ""}`} aria-hidden />
              <strong>{m.player}</strong> <span className="muted">{m.character.name}</span> <span className="chip">{presenceState(how, here)}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
