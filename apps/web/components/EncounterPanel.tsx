"use client";
import type { Sight } from "@wanderlust/contracts";
import { anywayWords, roundWords, tooLong, usedWords, waitingWords } from "../lib/encounter";
import { useConfirm } from "./Confirm";

/** An encounter's round: who's ready, what whoever this is plans for it, and the GM's controls. */
export function EncounterPanel({ of: e, gm, busy, go, act }: { of: NonNullable<Sight["encounter"]>; gm: boolean; busy: boolean; go: (what: string) => void; act: (token: string) => void }) {
  const confirm = useConfirm(), me = e.who.find((w) => w.mine), planning = e.second === null, all = e.who.every((w) => w.ready), waits = waitingWords(e);
  return (
    <section className="play-actions" aria-label="Encounter">
      <h2>Encounter</h2>
      <div className="play-round" role="status"><strong>{roundWords(e)}</strong>{waits && <span className="muted small">{waits}</span>}</div>
      {gm && planning && <button type="button" disabled={busy || !all || e.waits} onClick={() => go("encounter/play")}>{all ? "Play the round" : "Plays when everyone is ready"}</button>}
      {gm && planning && !all && <button type="button" className="secondary" disabled={busy || e.waits}
        onClick={async () => { if (await confirm({ title: `Play round ${e.round} now?`, message: anywayWords(e), confirm: "Play now" })) go("encounter/play-anyway"); }}>Play now anyway…</button>}
      {me && planning && (
        <>
          <h3>{me.name}’s plan</h3>
          {e.plan.length ? (
            <ol className="play-plan">
              {e.plan.map((p) => (
                <li key={p.id}>
                  <span><strong>{p.words}</strong>{p.gave.length > 0 && ` (${p.gave.join(", ")})`} <span className="muted small">{p.seconds} s</span>{!p.fits && <span className="play-late small">{tooLong(p, e)}</span>}</span>
                  <button type="button" className="small secondary" aria-label={`Take out ${p.words}`} disabled={busy} onClick={() => go(`plan/${p.id}/remove`)}>✕</button>
                </li>
              ))}
            </ol>
          ) : <p className="muted small">Nothing yet. Choose actions below; they happen one after another.</p>}
          <p className="muted small">{usedWords(e)}</p>
          <button type="button" className={me.ready ? "secondary" : ""} disabled={busy} onClick={() => go(me.ready ? "encounter/unready" : "encounter/ready")}>{me.ready ? "Still planning" : "Ready"}</button>
        </>
      )}
      <ul className="plain play-order" aria-label="Order of play">
        {e.who.map((w) => (
          <li key={w.token}>
            {gm && !w.token.startsWith("party:") ? <button type="button" className="link" onClick={() => act(w.token)}>{w.name}</button> : <span>{w.name}</span>}
            {w.order !== null && <span className="muted small">{w.order}</span>}
            {planning && <span className={`chip ${w.ready ? "chip-teal" : "chip-amber"}`}>{w.ready ? "Ready" : "Still planning"}</span>}
          </li>
        ))}
      </ul>
      {gm && <button type="button" className="secondary" disabled={busy} onClick={async () => { if (await confirm({ title: "End the encounter?", message: "Everyone moves freely again. What isn’t finished is abandoned.", confirm: "End encounter" })) go("encounter/end"); }}>End encounter</button>}
    </section>
  );
}
