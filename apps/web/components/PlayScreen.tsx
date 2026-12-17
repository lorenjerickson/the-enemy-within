"use client";
import { useMemo, useState, type ReactNode } from "react";
import type { Party, RunView, Sight } from "@wanderlust/contracts";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
const GRID = 5;

/**
 * F6b1: the play screen, as Figma's "Session · GM free exploration" and "Player free exploration" frames lay it out:
 * a top bar (the run, a GM or Player chip, the state chip), the level filling the middle (tokens as initials in rings:
 * the party teal, the selected one amber, others red), the GM's left panel (who's at the table), a right panel (the
 * selected token), and a bottom bar with the log. A player sees only what their character sees (the server's sight):
 * the rest of the level is dark.
 */
export function PlayScreen({ view, sight, party, spectators, campaignName, log }: {
  view: RunView; sight: Sight; party: Party | null; spectators: string[]; campaignName: string; log: ReactNode;
}) {
  const gm = view.viewer === "gm";
  const [chosen, setChosen] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [showLog, setShowLog] = useState(false);
  const level = sight.level;
  const tokens = sight.tokens.filter((t) => t.level === level?.id);
  const box = useMemo(() => {
    const pts = [...tokens.map((t) => t.at), ...(level?.walls.flatMap((w) => [w.a, w.b]) ?? [])];
    if (!pts.length) return { x: 0, y: 0, w: 100, h: 60 };
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x = Math.min(...xs) - 15, y = Math.min(...ys) - 15;
    return { x, y, w: Math.max(...xs) - x + 15, h: Math.max(...ys) - y + 15 };
  }, [tokens, level]);
  const w = box.w / zoom, h = box.h / zoom, x = box.x + (box.w - w) / 2, y = box.y + (box.h - h) / 2;
  const picked = tokens.find((t) => t.id === chosen) ?? null;
  const playedBy = (characterId: string) => party?.members.find((m) => m.character.id === characterId)?.player ?? null;
  const state = view.state.status === "in-session" ? "Exploring" : view.state.lobby?.open ? "Lobby" : view.state.status === "ended" ? "Ended" : "Between sessions";
  const atTable = (party?.members.length ?? 0) + spectators.length + 1;

  return (
    <div className={`play ${gm ? "play-gm" : "play-player"}`}>
      <header className="play-top">
        <h1>{view.name}</h1>
        <span className={`chip ${gm ? "chip-amber" : "chip-teal"}`}>{gm ? "GM" : view.viewer === "player" ? "Player" : "Spectator"}</span>
        <span className="chip">{state}</span>
      </header>
      {gm && (
        <aside className="play-left" aria-label="At the table">
          <h2 className="eyebrow">At the table</h2>
          <ul className="plain people">
            <li><span className="avatar amber">GM</span><span><strong>You</strong><small>GM</small></span></li>
            {party?.members.map((m) => (
              <li key={m.userId}><span className="avatar teal">{initials(m.player)}</span><span><strong>{m.player}</strong><small>Player · {m.character.name}</small></span></li>
            ))}
            {spectators.map((s) => <li key={s}><span className="avatar">{initials(s)}</span><span><strong>{s}</strong><small>Spectator</small></span></li>)}
          </ul>
        </aside>
      )}
      <main className="play-map" aria-label={level ? `Map of ${level.name}` : "The map"}>
        {!level ? <p className="muted play-empty">{gm ? "No tokens on a level yet: place them in the campaign's Maps, publish a version and update the run to it." : "Your character isn't on the map yet."}</p> : (
          <svg viewBox={`${x} ${y} ${w} ${h}`} preserveAspectRatio="xMidYMid meet" style={{ background: level.background }}>
            <defs>
              <pattern id="play-grid" width={GRID} height={GRID} patternUnits="userSpaceOnUse"><path d={`M ${GRID} 0 L 0 0 0 ${GRID}`} className="play-gridline" /></pattern>
              {sight.sight && <mask id="play-sight"><rect x={x - 1000} y={y - 1000} width={w + 2000} height={h + 2000} fill="white" /><polygon points={sight.sight.polygon.map((p) => `${p.x},${p.y}`).join(" ")} fill="black" /></mask>}
            </defs>
            <rect x={x - 1000} y={y - 1000} width={w + 2000} height={h + 2000} fill="url(#play-grid)" />
            {level.walls.map((s, i) => <line key={i} x1={s.a.x} y1={s.a.y} x2={s.b.x} y2={s.b.y} className={s.door ? (s.open ? "play-door open" : "play-door") : "play-wall"} />)}
            {tokens.map((t, i) => (
              <g key={t.id} className={`play-token ${t.id === chosen ? "picked" : t.from === "party" ? "party" : "other"}`} onClick={() => setChosen(t.id)} role="button" aria-label={t.name}>
                <circle cx={t.at.x} cy={t.at.y} r={2.2} />
                <text x={t.at.x} y={t.at.y + 0.6} textAnchor="middle" className="play-initials">{initials(t.name)}</text>
                <title>{t.name}</title>
                {/* A name under each token, unless an earlier one stands within 8 ft (then it shows when picked). */}
                {(t.id === chosen || !tokens.slice(0, i).some((o) => Math.hypot(o.at.x - t.at.x, o.at.y - t.at.y) < 8)) && <text x={t.at.x} y={t.at.y + 4.6} textAnchor="middle" className="play-name">{t.name}</text>}
              </g>
            ))}
            {sight.sight && <rect x={x - 1000} y={y - 1000} width={w + 2000} height={h + 2000} className="play-fog" mask="url(#play-sight)" />}
          </svg>
        )}
        {level && <p className="play-level">{level.name}</p>}
        <div className="play-zoom">
          <button type="button" className="small secondary" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, z / 1.25))}>−</button>
          <button type="button" className="small secondary" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(4, z * 1.25))}>+</button>
          <button type="button" className="small secondary" onClick={() => setZoom(1)}>Fit</button>
        </div>
      </main>
      <aside className="play-right" aria-label="Selected">
        {picked ? (
          <>
            <h2>{picked.name}{picked.of.kind === "character" && playedBy(picked.of.id) ? ` · ${playedBy(picked.of.id)}` : ""}</h2>
            <p className="muted">{view.state.status === "in-session" ? "Free movement" : "Waiting for the session"}</p>
            <dl className="play-facts"><dt>Doing</dt><dd>{view.state.status === "in-session" ? "Exploring" : "Resting"}</dd><dt>On</dt><dd>{level?.name}</dd></dl>
          </>
        ) : <p className="muted">Choose a token on the map to see it here.</p>}
      </aside>
      <footer className="play-bottom">
        <button type="button" className="link" aria-expanded={showLog} onClick={() => setShowLog((v) => !v)}>Log</button>
        <span className="muted">{atTable} at the table</span>
        <span className="muted play-where">{campaignName} · Session {Math.max(1, view.state.session)}</span>
      </footer>
      {showLog && <section className="play-log" aria-label="The run's log">{log}</section>}
    </div>
  );
}
