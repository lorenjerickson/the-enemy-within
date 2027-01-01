/**
 * What a system comes with, ready to use: effects its designer named, and the sounds those play. Each is kept with the drawing
 * by the rows of its fields, as an entity's starting values are, and read in the system by the keys its fields are read by.
 * A world has them beside its own, and can't change them (Loren, 2026-12-31).
 */
import { cantFill, cantPick, type Held, inLibrary, LIVES, worldLists } from "./held-by-world.ts";
import type { Kept, Sound } from "./kept-library.ts";

type System = { kinds?: Record<string, { name?: string; kindOf?: string; fields?: Record<string, { type: string; row?: string }> }>; library?: Kept };

/** What a system comes with, as a world holds its own. */
export function libraryOf(bundle: object): Held[] {
  const { things = [], media = [] } = (bundle as System).library ?? {}, lists = things.length ? worldLists(bundle) : [];
  return [...things.map((t) => ({ ...t, in: lists.find((l) => l.of === "world" && l.can.some((c) => c.id === t.is))?.key ?? LIVES })), ...media.map((m) => inLibrary(m.id, m.name))];
}
/** The sounds a system comes with. */
export const soundsOf = (bundle: object): Sound[] => (bundle as System).library?.media ?? [];
/** What's wrong with it, if anything is. */
export function libraryProblems(bundle: object): string[] {
  const held = libraryOf(bundle), kinds = (bundle as System).kinds ?? {};
  return ((bundle as System).library?.things ?? []).flatMap((t) => {
    const name = typeof t.values.name === "string" ? t.values.name : "An effect";
    if (!kinds[t.is]) return [`${name} is one of an entity that isn't in the system any more.`];
    const bad = cantFill(bundle, t.is, t.values) ?? cantPick(bundle, held.find((h) => h.id === t.id)!, held);
    return bad ? [`${name}: ${bad}`] : [];
  });
}
