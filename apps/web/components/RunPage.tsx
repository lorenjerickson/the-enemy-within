"use client";
import { useEffect, useRef, useState } from "react";
import { getAccessToken } from "@auth0/nextjs-auth0";
import { live, type Live } from "@wanderlust/client";
import type { Command, LogEntry, Pace, Party, PlaybackSpan, RunAddress, RunState, RunView } from "@wanderlust/contracts";
import { doCommand, partyNow, setAttendance } from "../app/run-actions";
import { logLine, statusLine } from "../lib/runWords";
import { useConfirm, usePrompt } from "./Confirm";

type Film = {
  label: string;
  index: number;
  total: number;
  state: RunState;
  log: LogEntry[];
  pace: Pace;
  paused: boolean;
  controls: { pause(): void; resume(): void; step(): void; pace(p: Pace): void; stop(): void };
};
const PACES: [Pace, string][] = [["as-it-happened", "As it happened"], ["4x", "4×"], ["16x", "16×"], ["step", "Step"]];

/**
 * A run's page (G4): its status, the GM's controls and the log, kept current by the run room's updates. Each command
 * is sent once with a key chosen for that click; the page shows nothing as done until the update arrives, so every
 * screen, this one too, shows a change the same way. Playback shows the film in place of the live log.
 */
export function RunPage({ initial, liveUrl, party: first }: { initial: RunView; liveUrl: string; party?: Party | null }) {
  const confirm = useConfirm();
  const prompt = usePrompt();
  const [view, setView] = useState(initial);
  const position = useRef(initial.position);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [film, setFilm] = useState<Film | null>(null);
  const conn = useRef<Live | null>(null);
  const run: RunAddress = { worldId: initial.scope.worldId, campaignId: initial.scope.campaignId, runId: initial.id };
  const gm = view.viewer === "gm";
  // F6P1: who's present comes from their open lobby or play page, so the GM's list asks again every 3 seconds, as the
  // old app's sessions page refreshed.
  const [party, setParty] = useState(first ?? null);
  const lobbyOpen = !!view.state.lobby?.open;
  useEffect(() => {
    if (!gm || !first || !lobbyOpen) return;
    const tick = () => void partyNow(run).then((p) => p && setParty(p));
    tick();
    const timer = setInterval(tick, 3000);
    return () => clearInterval(timer);
  }, [gm, lobbyOpen, view.position]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const c = live({ baseUrl: liveUrl, token: () => getAccessToken() });
    conn.current = c;
    const stop = c.watchRun(run, () => position.current, (u) => {
      if (u.kind === "fresh") {
        position.current = u.view.position;
        setView(u.view);
        return;
      }
      if (u.position <= position.current) return; // already shown (a catch-up and a live update can overlap)
      position.current = u.position;
      setView((v) => {
        const known = new Set(v.log.map((e) => e.position));
        return { ...v, position: u.position, state: u.state, log: [...u.added.filter((e) => !known.has(e.position)), ...v.log] };
      });
    }, undefined, setConnected);
    return () => {
      stop();
      c.close();
    };
  }, [liveUrl, run.runId]);

  async function send(command: Command) {
    setPending(true);
    setError(null);
    const r = await doCommand(run, command, crypto.randomUUID());
    setPending(false);
    if (!r.ok) setError(r.message);
    return r.ok;
  }

  async function playBack(span: PlaybackSpan, label: string) {
    if (!conn.current) return;
    film?.controls.stop();
    const shown: LogEntry[] = [];
    let latest: { index: number; state: RunState } | null = null;
    const r = await conn.current.playBack(run, span, "as-it-happened", (f) => {
      shown.unshift(f.entry);
      latest = { index: f.index, state: f.state };
      setFilm((x) => (x ? { ...x, index: f.index, state: f.state, log: [...shown] } : x));
    }, () => setFilm(null));
    if (!r.ok) {
      setError(r.error === "nothing-to-play" ? "There's nothing to play back yet." : "That can't be played back.");
      return;
    }
    setError(null);
    const at = latest as { index: number; state: RunState } | null;
    setFilm({ label, index: at?.index ?? 0, total: r.started.total, state: at?.state ?? r.started.state, log: [...shown], pace: "as-it-happened", paused: false, controls: r });
  }

  const s = film ? film.state : view.state;
  const log = film ? film.log : view.log;
  const open = gm && view.state.status !== "ended" && !film;
  return (
    <>
      <h1>{view.name}</h1>
      <p className="status-line">{statusLine(s)}</p>
      {connected === false && <p className="note" role="status">Reconnecting…</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {open && (
        <fieldset className="controls" disabled={pending}>
          <div className="row">
            {view.state.status !== "in-session" && !view.state.lobby?.open && (
              <button type="button" className="secondary" onClick={() => send({ type: "open-session" })}>Open session {view.state.session + 1}</button>
            )}
            {view.state.status !== "in-session"
              ? <button type="button" onClick={() => send({ type: "begin-session" })}>{view.state.lobby?.open ? "Begin play" : "Begin session"}</button>
              : <button type="button" onClick={async () => {
                  const summary = await prompt({ title: `End session ${view.state.session}?`, label: "Summary", confirm: "End session", maxLength: 4000 });
                  if (summary !== null) await send({ type: "end-session", summary });
                }}>End session</button>}
            <button type="button" className="danger" onClick={async () => {
              if (await confirm({ title: `End ${view.name}?`, message: "No more play can be recorded in it.", confirm: "End run", danger: true })) await send({ type: "end-run" });
            }}>End run</button>
          </div>
          {view.state.lobby?.open && party && (
            <section aria-label="Lobby">
              <h2>Session {view.state.lobby.session} is open</h2>
              {!party.members.length ? <p className="muted">No players&apos; characters are in this run yet.</p> : (
                <ul className="plain">
                  {party.members.map((m) => {
                    const set = view.state.lobby!.who.find((x) => x.userId === m.userId)?.how ?? null;
                    const how = set ?? (party.present.includes(m.userId) ? "here" : null);
                    const attend = async (to: "played-for" | "kept-out" | null) => {
                      setPending(true);
                      const r = await setAttendance(run, m.userId, to);
                      setPending(false);
                      setError(r.ok ? null : r.message ?? "That didn't work.");
                    };
                    return (
                      <li key={m.userId}>
                        <strong>{m.character.name}</strong> <span className="muted">played by {m.player}: {how === "here" ? "checked in" : how === "played-for" ? "you play for them" : how === "kept-out" ? "sitting this one out" : "not here yet"}</span>{" "}
                        {set === null && <>
                          <button type="button" className="small" onClick={() => attend("played-for")}>Play for {m.character.name}</button>{" "}
                          <button type="button" className="small secondary" onClick={() => attend("kept-out")}>Keep {m.character.name} out</button>
                        </>}
                        {(how === "played-for" || how === "kept-out") && <button type="button" className="small secondary" onClick={() => attend(null)}>Undo</button>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
          <form className="row" onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const minutes = Number(f.get("amount")) * (f.get("unit") === "hours" ? 60 : 1);
            if (minutes >= 1) await send({ type: "advance-clock", minutes: Math.round(minutes) });
          }}>
            <input name="amount" type="number" min={1} step={1} defaultValue={30} aria-label="How long" />
            <select name="unit" aria-label="Minutes or hours" defaultValue="minutes"><option value="minutes">minutes</option><option value="hours">hours</option></select>
            <button type="submit">Advance the clock</button>
          </form>
          <form className="row" onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget, f = new FormData(form);
            if (await send({ type: "roll", expression: String(f.get("expression")), visibility: f.get("hidden") ? "gm" : "open" })) form.reset();
          }}>
            <input name="expression" placeholder="2d6+1" aria-label="Dice" required maxLength={60} />
            <label className="check"><input type="checkbox" name="hidden" /> Only I see this</label>
            <button type="submit">Roll</button>
          </form>
          <form className="row" onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget, f = new FormData(form);
            if (await send({ type: "correct", note: String(f.get("note")), visibility: f.get("hidden") ? "gm" : "open" })) form.reset();
          }}>
            <input name="note" placeholder="What should have happened" aria-label="Correction" required maxLength={2000} className="grow" />
            <label className="check"><input type="checkbox" name="hidden" /> Only I see this</label>
            <button type="submit">Add a correction</button>
          </form>
        </fieldset>
      )}

      <div className="playback">
        {!film ? (
          <p className="row">
            <span>Play back:</span>
            <button type="button" className="secondary" disabled={view.state.status !== "in-session"}
              onClick={() => playBack({ of: "session", session: view.state.session }, `session ${view.state.session}`)}>This session</button>
            <button type="button" className="secondary" disabled={view.state.session === 0}
              onClick={() => playBack({ of: "last-session" }, `session ${view.state.session}`)}>Last session</button>
            <button type="button" className="secondary" onClick={() => playBack({ of: "whole-run" }, "the whole run")}>The whole run</button>
          </p>
        ) : (
          <>
            <p className="film-bar" role="status">Playing back {film.label}: {film.index} of {film.total}</p>
            <p className="row">
              {PACES.map(([p, label]) => (
                <button key={p} type="button" className={film.pace === p ? undefined : "secondary"} aria-pressed={film.pace === p}
                  onClick={() => {
                    if (p === "step" && film.pace === "step") film.controls.step();
                    else (film.controls.pace(p), setFilm({ ...film, pace: p, paused: false }));
                  }}>{label}</button>
              ))}
              {film.pace !== "step" && (film.paused
                ? <button type="button" className="secondary" onClick={() => (film.controls.resume(), setFilm({ ...film, paused: false }))}>Resume</button>
                : <button type="button" className="secondary" onClick={() => (film.controls.pause(), setFilm({ ...film, paused: true }))}>Pause</button>)}
              <button type="button" className="secondary" onClick={() => film.controls.stop()}>Stop</button>
            </p>
          </>
        )}
      </div>

      <ol className="log" reversed>
        {log.map((e) => (
          <li key={e.position}>
            {logLine(e)}{e.visibility === "gm" && <span className="muted"> (only you)</span>}
          </li>
        ))}
      </ol>
    </>
  );
}
