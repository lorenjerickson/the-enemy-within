import type { Diagram } from "@wanderlust/contracts";

/**
 * Edits that aren't saved yet, kept in this browser as they're made, so nothing that takes the page away takes them too.
 * Each tab keeps its own.
 */
export type Kept = { key: string; revision: number; at: number; doc: Diagram };
/** `back`: they go on from what's saved now. `older`: the system has been saved since, so it's the person who decides. */
export type Found = { kept: Kept; back: boolean };

const PREFIX = "wanderlust:studio:unsaved:v1:", TAB = "wanderlust:studio:tab";

/** This tab, the same one after a reload. */
export function thisTab(asNew = false) {
  try {
    const had = asNew ? null : sessionStorage.getItem(TAB), id = had ?? crypto.randomUUID();
    if (!had) sessionStorage.setItem(TAB, id);
    return id;
  } catch {
    return "tab";
  }
}

const keyOf = (systemId: string, tab: string) => `${PREFIX}${systemId}:${tab}`;

/** Whether it could be kept: storage may be off or full. */
export function keep(systemId: string, tab: string, revision: number, doc: Diagram, at = Date.now()) {
  try {
    localStorage.setItem(keyOf(systemId, tab), JSON.stringify({ revision, at, doc }));
    return true;
  } catch {
    return false;
  }
}

/** Not when it's the one `tab` keeps. */
export function forget(key: string, tab?: string) {
  try {
    if (!tab || !key.endsWith(":" + tab)) localStorage.removeItem(key);
  } catch {
    // Nothing was kept, then.
  }
}
export const forgetOwn = (systemId: string, tab: string) => forget(keyOf(systemId, tab));

function read(key: string): Kept | undefined {
  try {
    const { revision, at, doc } = JSON.parse(localStorage.getItem(key) ?? "null") ?? {};
    return Number.isInteger(revision) && Number.isFinite(at) && Array.isArray(doc?.cards) && Array.isArray(doc?.wires) ? { key, revision, at, doc } : undefined;
  } catch {
    return undefined;
  }
}

/** Whether two drawings are the same system: a save gives an enum its list, and may put the parts of a card in another order. */
export function alike(a: Diagram, b: Diagram) {
  const said = (d: Diagram) => JSON.stringify(d, (k, v) => (k === "list" ? undefined : v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1))) : v));
  return said(a) === said(b);
}

/** What was left unsaved: this tab's own, otherwise the latest of another's. What's the same as `saved` is nothing to bring back. */
export function find(systemId: string, tab: string, revision: number, saved: Diagram): Found | undefined {
  let keys: string[] = [];
  try {
    keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).filter((k) => k.startsWith(`${PREFIX}${systemId}:`));
  } catch {
    return undefined;
  }
  const own = keyOf(systemId, tab);
  const all = keys.map(read).filter((k): k is Kept => !!k && !alike(k.doc, saved));
  const kept = all.find((k) => k.key === own) ?? all.sort((a, b) => b.at - a.at)[0];
  return kept && { kept, back: kept.revision === revision };
}

/** What a system opens with. What waits to be decided is left alone by what this tab keeps from now on. */
export function open(systemId: string, revision: number, saved: Diagram) {
  const tab = thisTab(), found = find(systemId, tab, revision, saved);
  return { tab: found && !found.back && found.kept.key === keyOf(systemId, tab) ? thisTab(true) : tab, found, doc: found?.back ? found.kept.doc : saved };
}
