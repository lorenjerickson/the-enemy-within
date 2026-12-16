"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { RebasePreview } from "@wanderlust/contracts";
import { applyUpdate, previewUpdate, rename, type Level } from "../app/f1-actions";
import { usePrompt } from "./Confirm";
import { Button } from "@wanderlust/ui";

/** Rename a world, campaign or run in the app's own dialog (F1 wording: "Rename", "Renamed."). */
export function RenameButton({ level, name }: { level: Level; name: string }) {
  const prompt = usePrompt();
  const router = useRouter();
  const [said, setSaid] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <Button kind="ghost" onClick={async () => {
        const next = await prompt({ title: "Rename", label: "Name", value: name, confirm: "Rename", maxLength: 120 });
        if (!next || next === name) return;
        const r = await rename(level, next);
        setSaid(r.ok ? "Renamed." : r.message);
        if (r.ok) router.refresh();
      }}>Rename</Button>
      {said && <span role="status" className="text-small text-fg-muted">{said}</span>}
    </span>
  );
}

const CHANGE_WORDS = { added: "Added", changed: "Changed", removed: "Removed" } as const;

/**
 * Update a campaign's world pin or a run's campaign pin (F1): pick a newer version, see what would change, then
 * "Update to version N", all or nothing. Conflicts are named; your own version is kept (resolving them comes later).
 */
export function UpdatePanel({ level, pinned, latest }: { level: Level & { campaignId: string }; pinned: number | null; latest: number | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState(latest ?? 0);
  const [preview, setPreview] = useState<RebasePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, start] = useTransition();

  useEffect(() => {
    if (!open || !to) return;
    setPreview(null);
    setError(null);
    start(async () => {
      const r = await previewUpdate(level, to);
      if (r.ok) setPreview(r.value);
      else setError(r.message);
    });
  }, [open, to, level.worldId, level.campaignId, level.runId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (done) return <p role="status" className="done">{done}</p>;
  if (latest === null || (pinned !== null && latest <= pinned)) return null;
  const choices = Array.from({ length: latest - (pinned ?? 0) }, (_, i) => latest - i);
  if (!open) return <button type="button" className="above" onClick={() => setOpen(true)}>Update</button>;

  const groups = preview ? (["added", "changed", "removed"] as const).map((k) => [k, preview.changes.filter((c) => c.change === k)] as const) : [];
  return (
    <div className="update-panel above">
      <label>Update to{" "}
        <select value={to} onChange={(e) => setTo(Number(e.target.value))}>
          {choices.map((n) => <option key={n} value={n}>Version {n}</option>)}
        </select>
      </label>
      <h4>What would change</h4>
      {busy && !preview && <p className="muted">Comparing…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {preview && preview.changes.length === 0 && <p className="muted">Nothing changes between these versions.</p>}
      {groups.map(([k, list]) => list.length > 0 && (
        <div key={k}>
          <strong>{CHANGE_WORDS[k]}</strong>
          <ul>{list.map((c) => <li key={c.id}>{c.name || "Unnamed"}{c.fields.length ? <span className="muted"> ({c.fields.join(", ")})</span> : null}</li>)}</ul>
        </div>
      ))}
      {preview && preview.conflicts.length > 0 && (
        <div className="conflicts">
          <strong>Conflicts: your own version is kept</strong>
          <ul>{preview.conflicts.map((c) => <li key={c.id}>{c.name || "Unnamed"}{c.fields.length ? <span className="muted"> ({c.fields.join(", ")})</span> : null}</li>)}</ul>
        </div>
      )}
      <p className="actions">
        <button type="button" disabled={!preview || busy} onClick={() => start(async () => {
          const r = await applyUpdate(level, to);
          if (!r.ok) return setError(r.message);
          setDone(`Updated to version ${r.value.to}.`);
          router.refresh();
        })}>Update to version {to}</button>
        <button type="button" className="quiet" onClick={() => setOpen(false)}>Cancel</button>
      </p>
    </div>
  );
}
