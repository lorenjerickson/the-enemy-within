"use client";
import { useState } from "react";
import type { Declarable, Declare } from "@wanderlust/contracts";
import { askWords, nextAsk, typedValue, type Declaring } from "../lib/declare";

/** What the world's own system lets this character do: a tile for each, then what it asks for, one thing at a time. */
export function DeclareActions({ can, now, busy, begin, give }: { can: Declarable[]; now: Declaring | null; busy: boolean; begin: (d: Declarable | null) => void; give: (name: string, value: Declare["given"][string]) => void }) {
  const [text, setText] = useState("");
  const what = now && can.find((d) => d.event === now.event), ask = what && nextAsk(what, now), typed = ask && typedValue(ask, text);
  return (
    <>
      <div className="play-tiles">
        {can.map((d) => (
          <button key={d.event} type="button" className={`play-tile${what === d ? " on" : ""}`} aria-pressed={what === d} disabled={busy || !!d.problem} onClick={() => { setText(""); begin(what === d ? null : d); }}>
            <strong>{d.words}</strong>{d.problem && <span className="small muted">{d.problem}</span>}
          </button>
        ))}
      </div>
      {ask && <p role="status">{askWords(ask)}</p>}
      {ask && ask.options.length > 0 && <div className="play-tiles">{ask.options.map((o) => <button key={o.id} type="button" className="play-tile" onClick={() => give(ask.name, { option: o.id })}><strong>{o.name}</strong></button>)}</div>}
      {ask?.type && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (typed != null) { setText(""); give(ask.name, typed); } }}>
          <input aria-label={ask.label} value={text} maxLength={2000} inputMode={ask.type === "int" ? "decimal" : "text"} autoFocus onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="small" disabled={typed == null}>OK</button>
        </form>
      )}
    </>
  );
}
