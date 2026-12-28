import type { Found } from "../lib/unsaved";

const when = (at: number) => { const d = new Date(at), time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString("en-US", { month: "long", day: "numeric" })}, ${time}`; };

/** Unsaved edits this browser kept: back on the canvas, or waiting to be chosen when the system has been saved since. */
export function KeptChanges({ found, bring, discard, close }: { found: Found; bring: () => void; discard: () => void; close: () => void }) {
  return (
    <div className="sg-kept" role="status">
      <p>{found.back
        ? `Your unsaved changes from ${when(found.kept.at)} are back. They aren’t saved yet.`
        : `You have unsaved changes from ${when(found.kept.at)}, but this system has been saved since. If you bring them back and save, they replace what was saved since.`}</p>
      {!found.back && <button onClick={bring}>Bring them back</button>}
      <button onClick={discard}>{found.back ? "Discard unsaved changes" : "Discard them"}</button>
      {found.back && <button aria-label="Close this message" onClick={close}>×</button>}
    </div>
  );
}
