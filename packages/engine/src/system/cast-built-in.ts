/**
 * Who's in the game, in every system because the engine puts them on levels: a Creature is a template, so each one that's
 * placed is a copy, and a Character is a kind of Creature that there's only ever one of. A world has characters, and so has
 * a campaign beside those (Loren, 2026-12-30). What either of them is stays the designer's.
 * Each has a name, and a Token, which is what's drawn of it: putting it on a level fills in its token's position, and a copy
 * of a creature has a token of its own, with the same picture. A world has the creatures that are copied, and a level has
 * whoever is on it. A character says who controls it, the game master or a player.
 */
import { canBeOnMap, onlyOnMap } from "./kinds.ts";
import { type Card, holdsOne, maker, plainType } from "./made-built-in.ts";

export type Cast = "creature" | "character" | "token" | "controller";
export const CAST_NAMES: Record<Cast, string> = { creature: "Creature", character: "Character", token: "Token", controller: "Controller" };
/** Who can control a character, as it's kept. */
export const CONTROLLERS = ["game master", "player"] as const;
type Actor = Card & { onMap?: boolean; stands?: string };

export function putCast(cards: Card[], having: Card[], level: Card, ...how: [at: { x: number; y: number }, taken: (name: string) => boolean, mine: (c: Card) => boolean]) {
  const { up, get, read, list } = maker(cards, ...how), only = onlyOnMap(Object.fromEntries((cards as Actor[]).filter((c) => c.kind === "entity").map((c) => [c.id, c])));
  const creature = get("creature", CAST_NAMES.creature, { template: true }), character = get("character", CAST_NAMES.character), token = get("token", CAST_NAMES.token, { template: true }).card, who = get("controller", CAST_NAMES.controller, { kind: "enum" }).card;
  // The one entity a system has had for all of its tokens still is that.
  const was = cards.find((c) => c.id === only) as Actor | undefined;
  if (was && was !== creature.card) was.stands = "all";
  // Two the designer drew are kinds of what they say they are.
  if ((creature.made || character.made) && !character.card.kindOf && !up(creature.card).includes(character.card)) {
    character.card.kindOf = creature.card.id;
    if (creature.card.template) character.card.template ??= false;
  }
  for (const c of [creature.card, character.card] as Actor[]) if (!up(c).some((x) => canBeOnMap(x as Actor))) c.onMap = true;
  // A character that has a name of its own has it from what it's a kind of now, so that a creature has one too.
  const isName = (r: Card["rows"][number]) => ["Fields", "Attributes"].includes(r.group) && r.name.trim().toLowerCase() === "name" && (r.fieldType?.name ?? r.type) === "Text", inIt = up(character.card).includes(creature.card);
  if (inIt && character.card !== creature.card && !up(creature.card).some((c) => c.rows.some(isName))) { const own = character.card.rows.find(isName); if (own) { character.card.rows.splice(character.card.rows.indexOf(own), 1); creature.card.rows.unshift({ ...own, group: "Fields" }); } }
  for (const c of [creature.card, character.card]) if (!up(c).some((x) => x.rows.some(isName))) read(c, { id: "name", name: "name", is: plainType("Text") });
  read(token, { id: "position", name: "position", is: plainType("Position"), had: /./, marks: { token: "position" } });
  read(token, { id: "art", name: "art", is: plainType("Media"), had: /./, marks: { token: "art" } });
  // A character has a creature's, unless it was drawn as something of its own.
  for (const c of [creature.card, character.card]) if (c === creature.card || !inIt) read(c, { id: "token", name: "token", is: holdsOne(token), marks: { token: "token" } });
  for (const name of CONTROLLERS) { const had = who.rows.find((r) => r.name.trim().toLowerCase() === name); if (had) had.app = true; else who.rows.push({ id: `${who.id}-${name.replace(" ", "-")}`, group: "Values", name, type: "", app: true }); }
  read(character.card, { id: "controlledBy", name: "controlledBy", is: { type: who.name, fieldType: { kind: "enum", id: who.id } }, marks: { token: "control" }, starts: { "": who.rows.find((r) => r.name.trim().toLowerCase() === CONTROLLERS[0])!.id } });
  for (const c of having) list(c, "characters", character.card, { cast: true });
  // The world's are those that copies are made of; a level's are the ones on it, characters too.
  list(having[0]!, "creatures", creature.card);
  const from = having[0]!.rows.find((r) => r.app && !r.cast && r.fieldType?.kind === "list" && (r.fieldType.of as { id?: string } | undefined)?.id === creature.card.id);
  if (from) from.token = "from";
  list(level, "creatures", creature.card);
}
