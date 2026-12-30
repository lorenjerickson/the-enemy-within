/**
 * Who's in the game, in every system because the engine puts them on levels: a Creature is a template, so each one that's
 * placed is a copy, and a Character is a kind of Creature that there's only ever one of. A world has characters, and so has
 * a campaign beside those (Loren, 2026-12-30). What either of them is stays the designer's.
 */
import { canBeOnMap, onlyOnMap } from "./kinds.ts";
import { type Card, maker, plainType } from "./made-built-in.ts";

export type Cast = "creature" | "character";
export const CAST_NAMES: Record<Cast, string> = { creature: "Creature", character: "Character" };
type Actor = Card & { onMap?: boolean; stands?: string };

export function putCast(cards: Card[], having: Card[], ...how: [at: { x: number; y: number }, taken: (name: string) => boolean, mine: (c: Card) => boolean]) {
  const { up, get, read, list } = maker(cards, ...how), only = onlyOnMap(Object.fromEntries((cards as Actor[]).filter((c) => c.kind === "entity").map((c) => [c.id, c])));
  const creature = get("creature", CAST_NAMES.creature, { template: true }), character = get("character", CAST_NAMES.character);
  // The one entity a system has had for all of its tokens still is that.
  const was = cards.find((c) => c.id === only) as Actor | undefined;
  if (was && was !== creature.card) was.stands = "all";
  // Two the designer drew are kinds of what they say they are.
  if ((creature.made || character.made) && !character.card.kindOf && !up(creature.card).includes(character.card)) {
    character.card.kindOf = creature.card.id;
    if (creature.card.template) character.card.template ??= false;
  }
  for (const c of [creature.card, character.card] as Actor[]) if (!up(c).some((x) => canBeOnMap(x as Actor))) c.onMap = true;
  if (character.made && !up(character.card).some((c) => c.rows.some((r) => r.name.trim().toLowerCase() === "name"))) read(character.card, { id: "name", name: "name", is: plainType("Text") });
  for (const c of having) list(c, "characters", character.card, { cast: true });
}
