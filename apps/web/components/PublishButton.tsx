"use client";

/** Asks before publishing (G3 wording). */
export function PublishButton() {
  return (
    <button type="submit" onClick={(e) => { if (!confirm("Publish the world as it is now? Campaigns can then update to it.")) e.preventDefault(); }}>
      Publish
    </button>
  );
}
