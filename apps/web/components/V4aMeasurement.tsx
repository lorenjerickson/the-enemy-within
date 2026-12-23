"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { SystemView } from "@wanderlust/contracts";
import { Button, Input } from "@wanderlust/ui";
import { setSystemMeasurement, setSystemTokenSpace } from "../app/actions";

const card = "flex flex-col gap-2 rounded-[8px] border border-line bg-surface-1 px-4 py-3";
const chip = "rounded-[4px] bg-surface-3 px-1.5 py-0.5 text-small text-fg-muted";
const amount = (n: number) => (n >= 1000 ? n.toLocaleString("en-US") : [12, 16].includes(Math.round(1 / n)) ? `1/${Math.round(1 / n)}` : String(n));
/** What the token's space is the space of, in the designer's and the GM's words. */
export const TOKEN_SPACE_LABEL = "A character token (medium) takes up";

/**
 * V4a (frame 10): how my system measures, in one place. The choice (imperial or metric) sets both its distances and its
 * weights, predefined and marked Platform; one token's space is the system's own. Each change is saved at once and checked
 * whole. The choice can change until a world plays on the system (none does before sharing, V8).
 */
export function Measurement({ system }: { system: SystemView }) {
  const router = useRouter();
  const [view, setView] = useState(system);
  useEffect(() => { if (system.revision > view.revision) setView(system); }, [system]); // eslint-disable-line react-hooks/exhaustive-deps
  const m = view.measurement;
  const other = m.measures === "metric" ? "imperial" : "metric";
  const [space, setSpace] = useState(m.tokenSpace == null ? "" : String(m.tokenSpace));
  const [problems, setProblems] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [saving, start] = useTransition();
  // Focus goes back where the designer was once the save is done (the buttons are disabled while it runs).
  const [focusId, setFocusId] = useState<string | null>(null);
  useEffect(() => { if (!saving && focusId) { document.getElementById(focusId)?.focus(); setFocusId(null); } }, [saving, focusId]);
  const saved = (r: { view?: SystemView; problems?: string[] }, said: string) => {
    if (r.view) { setView(r.view); setSpace(r.view.measurement.tokenSpace == null ? "" : String(r.view.measurement.tokenSpace)); setProblems([]); setStatus(said); router.refresh(); }
    else { setStatus(""); setProblems(r.problems ?? ["That change couldn't be saved."]); }
  };
  const change = () => { setFocusId("measurement-change"); start(async () => saved(await setSystemMeasurement(view.id, other, view.revision), `${view.name} measures in ${other} now.`)); };
  const setToken = () => { setFocusId("token-space"); start(async () => {
    const n = Number(space);
    if (space.trim() === "" || !Number.isFinite(n)) { setStatus(""); setProblems(["A character token's space is a number more than 0."]); return; }
    saved(await setSystemTokenSpace(view.id, n, view.revision), `Saved: a character token takes up ${n} ${m.unit}. GMs are asked for that space when they set a map's scale.`);
  }); };
  const units = (title: string, xs: { name: string; unit: string; base: number }[], base: string) => (
    <div className="flex min-w-0 flex-1 flex-col">
      <h3 className="m-0 text-small text-fg-secondary">{title}</h3>
      <ul className="m-0 list-none p-0">
        {xs.map((u) => (
          <li key={u.name} className="flex items-center justify-between gap-2 border-b border-line-subtle py-1.5 last:border-0">
            <span className="text-body text-fg">{u.name}{u.base !== 1 && <span className="text-fg-muted"> ({amount(u.base)} {base})</span>}</span>
            <span className={chip}>Platform</span>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <section aria-labelledby="measurement-h" className={`@container ${card}`}>
      <h2 id="measurement-h" className="m-0 text-body-strong text-fg">Measurement</h2>
      <div className="flex items-center justify-between gap-3">
        <span className="text-body text-fg">{view.name} measures in {m.measures}: its distances and weights</span>
        <Button id="measurement-change" kind="secondary" onClick={change} disabled={saving} aria-label={`Change to ${other}`}>Change</Button>
      </div>
      <div className="flex flex-col gap-4 @md:flex-row">
        {units("Distances", m.distances, m.unit)}
        {units("Weights", m.weights, m.weightUnit)}
      </div>
      <form className="flex flex-wrap items-center gap-2 pt-1" onSubmit={(e) => { e.preventDefault(); setToken(); }}>
        <label htmlFor="token-space" className="text-body text-fg">{TOKEN_SPACE_LABEL}</label>
        <div className="w-[88px]"><Input id="token-space" inputMode="decimal" value={space} onChange={(e) => setSpace(e.target.value)} aria-describedby="token-space-note" /></div>
        <span className="text-body text-fg">{m.unit}</span>
        <Button kind="secondary" type="submit" disabled={saving}>Save</Button>
      </form>
      {m.tokenSpace == null && <p className="m-0 text-small text-amber">How much space does a character token take up on a map? {view.name} needs this before a world can play on it.</p>}
      {problems.length > 0 && <ul role="alert" className="m-0 list-none rounded-[6px] border border-danger bg-danger-tint px-3 py-2 text-small text-fg">{problems.map((l) => <li key={l}>{l}</li>)}</ul>}
      <p id="token-space-note" className="m-0 text-small text-fg-muted">
        Distances and weights both come from {view.name}&apos;s measurement system: everything built on {view.name} measures and weighs in these. You can change it until a world plays on {view.name}. A character token&apos;s space is {view.name}&apos;s own; GMs are asked to click the space a character token takes up on the map{m.tokenSpace != null ? ` (${m.tokenSpace} ${m.unit})` : ""}.
      </p>
      {/* Loren, 2026-12-23: other tokens scale from the character token in graduated sizes (not built yet: BACKLOG T1). */}
      <p className="m-0 text-small text-fg-muted">Other tokens scale from it by size: tiny, small, medium (the default), large, giant, enormous.</p>
      <p role="status" aria-live="polite" className="m-0 text-small text-fg-secondary">{status}</p>
    </section>
  );
}
