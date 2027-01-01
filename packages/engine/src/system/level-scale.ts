import { onPicture } from "./area.ts";
import { blanksOf, CAMPAIGNS_OWN, filledIn, type Held, ownEntities, worldsOwn } from "./held-by-world.ts";

type Values = Record<string, unknown>;
/**
 * A level measured anew (Loren, 2026-12-30): what's drawn on it stays where it is on the picture, so where it is changes, and
 * how big it is. A light reaches as far as it did, whatever the picture shows. What's to be kept, the level last; nothing when that isn't a level that's measured.
 */
export function rescaled(bundle: object, held: Held[], id: string, across: number): { id: string; values: Values }[] | undefined {
  const all = new Map(held.map((h) => [h.id, h])), values = (h: Held): Values => filledIn(bundle, h.is, h.values, held), level = all.get(id), blanks = level ? blanksOf(bundle, level.is) : [], scale = blanks.find((b) => b.place === "scale");
  if (!level || !scale) return undefined;
  const now = values(level), was = now[scale.key], times = typeof was === "number" && was > 0 ? across / was : 1, changed = new Map<string, Values>();
  const ids = (v: unknown) => (v && typeof v === "object" ? Object.values(v) : [v]).flatMap((x) => all.get(String(x)) ?? []), sets = new Set(ownEntities(bundle).filter((e) => e.danger === "trigger").map((e) => e.id));
  const move = (h: Held) => {
    if (changed.has(h.id)) return;
    const has = values(h), its = blanksOf(bundle, h.is), light = its.some((b) => b.light && b.light !== "without"), drawn = its.filter((b) => (b.type === "position" || b.type === "area" || b.type === "line") && has[b.key]);
    changed.set(h.id, { ...has, ...Object.fromEntries(drawn.map((b) => [b.key, onPicture(has[b.key], times, !light)])) });
    // What sets a hazard off is on the map in its own place, and a creature is by its token.
    for (const b of its) if (b.type === "pick") for (const t of ids(has[b.key])) {
      if (sets.has(t.is) || b.token === "token") move(t);
      // What's there is where its placement is, and what sets that off, or gives it away, is in its own place too.
      else if (b.find === "thing") triggers(t);
    }
  };
  function triggers(of: Held) { const had = values(of); for (const x of blanksOf(bundle, of.is)) if (x.type === "pick") for (const s of ids(had[x.key])) { if (sets.has(s.is)) move(s); else if (x.find === "cues") triggers(s); } }
  if (times !== 1) {
    for (const b of blanks) if (b.place === "placed") for (const h of ids(now[b.key])) move(h);
    // The area a campaign's party starts in, when it's on this level.
    const its = worldsOwn(bundle, CAMPAIGNS_OWN)?.blanks ?? [], on = its.find((b) => b.party === "level"), area = its.find((b) => b.party === "area"), campaign = on && area && held.find((h) => h.in === CAMPAIGNS_OWN && h.values[on.key] === id);
    if (campaign && campaign.values[area!.key]) { const has = values(campaign); changed.set(campaign.id, { ...has, [area!.key]: onPicture(has[area!.key], times, true) }); }
  }
  return [...[...changed].filter(([x]) => x !== id).map(([x, v]) => ({ id: x, values: v })), { id, values: { ...now, [scale.key]: across } }];
}
