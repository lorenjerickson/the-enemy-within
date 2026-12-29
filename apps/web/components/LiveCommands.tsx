"use client";
import { byName } from "@wanderlust/contracts";
import { Fragment, useEffect, useRef, useState } from "react";
import type { GiveCommand, LiveView, RunAddress } from "@wanderlust/contracts";
import { giveCommand, liveOf } from "../app/run-actions";

type Thing = LiveView["things"][number];
type Given = GiveCommand["given"];
/** What a form starts with: what's chosen, or the only one there is, where it fits. */
export function startsWith(command: Thing["commands"][number], chosen: string | null): Given {
  return Object.fromEntries(command.asks.flatMap((a): [string, string | string[]][] => {
    const one = a.options.find((o) => o.id === chosen) ?? (a.options.length === 1 ? a.options[0] : undefined);
    return a.type || !one ? [] : [[a.name, a.many ? [one.id] : one.id]];
  }));
}
/** Whether everything it asks for is there; a list may be empty. */
export const ready = (command: Thing["commands"][number], given: Given) => command.asks.every((a) => !a.problem && (a.many || (given[a.name] !== undefined && given[a.name] !== "" && !Number.isNaN(given[a.name]))));

/** What the system lets this person do in the run, and to what they've chosen: a button for each command, then what it asks for. */
export function LiveCommands({ run, playing, token, changed }: { run: RunAddress; playing?: string; token: string | null; changed: unknown }) {
  const [view, setView] = useState<LiveView | null>(null), [pick, setPick] = useState(""), [open, setOpen] = useState<{ on: string; id: string; given: Given } | null>(null);
  const [said, setSaid] = useState<string | null>(null), [busy, setBusy] = useState(false), asked = useRef(0);
  useEffect(() => {
    const mine = ++asked.current;
    void liveOf(run, playing).then((v) => { if (v && mine === asked.current) setView(v); });
  }, [changed, playing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = token && view?.things.find((x) => x.token === token); if (t) setPick(t.id); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps
  const here = view?.things.filter((t) => (t.id === "instance" && (t.values.length || t.commands.length)) || (t.id === "world" && t.commands.length)) ?? [], rest = byName(view?.things ?? []).filter((t) => !here.includes(t) && (t.values.length || t.commands.length)), picked = rest.find((t) => t.id === pick);
  if (!view || (!here.length && !rest.length && !view.problems.length)) return null;
  async function send(on: string, command: string, given: Given) {
    setBusy(true); setSaid(null);
    const r = await giveCommand(run, { on, command, given }, playing);
    setBusy(false);
    if (!r.ok) return setSaid(r.message);
    asked.current++; setView(r.value); setOpen(null);
  }
  const commands = (t: Thing) => {
    const now = open?.on === t.id ? t.commands.find((c) => c.id === open.id) : undefined;
    const set = (name: string, v: Given[string]) => setOpen((o) => o && { ...o, given: { ...o.given, [name]: v } });
    return <>
      {t.commands.length > 0 && <div className="play-tiles">{byName(t.commands).map((c) => <button key={c.id} type="button" className={`play-tile${now === c ? " on" : ""}`} aria-pressed={now === c} disabled={busy}
        onClick={() => { setSaid(null); if (!c.asks.length) void send(t.id, c.id, {}); else setOpen(now === c ? null : { on: t.id, id: c.id, given: startsWith(c, pick || null) }); }}><strong>{c.name}</strong></button>)}</div>}
      {now && open && <form className="play-actions" aria-label={now.name} onSubmit={(e) => { e.preventDefault(); if (ready(now, open.given)) void send(t.id, now.id, open.given); }}>
        {now.asks.map((a) => a.problem ? <p key={a.name} className="small muted">{a.label}: {a.problem}</p> : a.many ? <fieldset key={a.name}><legend>{a.label}</legend>
          {a.options.length ? a.options.map((o) => { const has = (open.given[a.name] as string[] | undefined) ?? []; return <label key={o.id} className="row"><input type="checkbox" checked={has.includes(o.id)} onChange={(e) => set(a.name, e.target.checked ? [...has, o.id] : has.filter((x) => x !== o.id))} /> {o.name}</label>; }) : <span className="small muted">There are none yet.</span>}
        </fieldset> : <label key={a.name}>{a.label}
          {a.type ? <input value={String(open.given[a.name] ?? "")} maxLength={2000} type={a.type === "number" ? "number" : "text"} step="any" onChange={(e) => set(a.name, a.type === "number" && e.target.value !== "" ? Number(e.target.value) : e.target.value)} />
            : <select value={String(open.given[a.name] ?? "")} onChange={(e) => set(a.name, e.target.value)}><option value="" disabled>{a.options.length ? "Choose…" : "There are none yet"}</option>{a.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>}
        </label>)}
        <div className="row"><button type="submit" className="small" disabled={busy || !ready(now, open.given)}>{now.name}</button><button type="button" className="small secondary" onClick={() => setOpen(null)}>Cancel</button></div>
      </form>}
    </>;
  };
  const values = (t: Thing) => t.values.length > 0 && <dl className="play-facts">{t.values.map((v) => <div key={v.name} style={{ display: "contents" }}><dt>{v.name}</dt><dd>{v.words}</dd></div>)}</dl>;
  return <section className="play-actions" aria-label="Commands">
    {here.map((t) => <Fragment key={t.id}><h2>{t.name}</h2>{values(t)}{commands(t)}</Fragment>)}
    {rest.length > 0 && <label>Look at<select aria-label="Look at" value={picked ? pick : ""} onChange={(e) => { setPick(e.target.value); setOpen(null); setSaid(null); }}><option value="">Choose something…</option>{rest.map((t) => <option key={t.id} value={t.id}>{t.name === t.what || !t.what ? t.name : `${t.name} · ${t.what}`}</option>)}</select></label>}
    {picked && <>{values(picked)}{commands(picked)}</>}
    {view.problems.map((p) => <p key={p} role="alert">{p}</p>)}
    {said && <p role="alert">{said}</p>}
  </section>;
}
