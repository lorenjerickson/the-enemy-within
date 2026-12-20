import type { RunSession } from "@wanderlust/contracts";

/**
 * F6P3, as the old app's SessionSummary: what happened in a session, written when it ended, as headed lists, or
 * "Nothing was recorded." The GM's words come last, under Notes (Loren, 2026-12-20 (b); a session ended before F6P3
 * keeps its one-line summary there, (d)).
 */
export function SessionSummary({ session }: { session: Pick<RunSession, "sections" | "notes"> }) {
  const sections = [...session.sections, ...(session.notes.trim() ? [{ heading: "Notes", lines: session.notes.split("\n").filter((l) => l.trim()) }] : [])];
  if (!sections.length) return <p className="muted small">Nothing was recorded.</p>;
  return (
    <div className="session-summary">
      {sections.map((s) => (
        <div key={s.heading}>
          <h4>{s.heading}</h4>
          <ul>{s.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}
