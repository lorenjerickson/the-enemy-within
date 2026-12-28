/** Which node the canvas is narrowed to, and what's been added since: that shows too, before it's connected to anything. */
export type Track = { view: string; ids: readonly string[]; chosen?: string; at?: string; added: readonly string[] };
export const track: Track = { view: "", ids: [], added: [] };

/** It goes along with what's chosen, except to something just added: that's added to what's shown, so it can be connected. */
export function follow(t: Track, view: string, ids: readonly string[], chosen?: string): Track {
  const same = ids.length === t.ids.length && ids.every((id, i) => id === t.ids[i]);
  if (view === t.view && same && chosen === t.chosen) return t;
  const had = new Set(t.ids), fresh = view === t.view ? ids.filter((id) => !had.has(id)) : [];
  const moved = !!chosen && chosen !== t.chosen && ids.includes(chosen) && !fresh.includes(chosen);
  return { view, ids, chosen, at: moved ? chosen : t.at, added: moved ? [] : fresh.length ? [...t.added, ...fresh] : t.added };
}

/** The node, what a wire goes straight to or from, and those wires. Undefined when it isn't on this canvas. */
export function connectedTo<W extends { source: string; target: string }>(at: string | undefined, ids: readonly string[], wires: readonly W[], added: readonly string[] = []) {
  if (!at || !ids.includes(at)) return undefined;
  const own = wires.filter((w) => w.source === at || w.target === at);
  const shown = new Set([at, ...added, ...own.flatMap((w) => [w.source, w.target])]);
  return { ids: ids.filter((id) => shown.has(id)), wires: own };
}
