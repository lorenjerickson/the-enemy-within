/**
 * Where a campaign's runs start, in every system because the engine puts the party there: one of the levels the campaign
 * has, and the area on it that the party's tokens go in when a run starts. Both are Campaign's, so no other level carries a
 * field it doesn't use (Loren, 2026-12-30).
 */
import { type Card, holdsOne, maker, plainType } from "./made-built-in.ts";

/** What Campaign has a field for: the level the party starts on, or the area on it. */
export type PartyField = "level" | "area";
export function putStart(cards: Card[], campaign: Card, level: Card, ...how: [at: { x: number; y: number }, taken: (name: string) => boolean, mine: (c: Card) => boolean]) {
  const { read } = maker(cards, ...how);
  read(campaign, { id: "startingLevel", name: "starting level", is: holdsOne(level), marks: { party: "level" } });
  read(campaign, { id: "startingArea", name: "starting area", is: plainType("Area"), marks: { party: "area" } });
}
