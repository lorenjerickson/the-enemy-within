/** The Player systems used to come with, kept beside User: it can be taken off like any other, and takes only what the app filled in with it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Diagram } from "@wanderlust/contracts";
import { entity, row } from "../lib/diagram";
import { removalProblem, removeCard } from "../lib/field-types";

const holding = (name: string, of: string, words: string, more = {}) => ({ ...row("Fields", name, words), fieldType: { kind: "entity", id: of }, ...more }) as never;
function before() {
  const player = { ...entity("Player", 0, 0), app: "player" as const };
  const world = { ...entity("World", 0, 0, [holding("owner", player.id, "Player", { app: true })]), app: "world" as const };
  const game = { ...entity("Campaign Instance", 0, 0, [row("Commands", "Start")]), app: "instance" as const };
  return { doc: { version: 1, cards: [world, game, player], wires: [] } as unknown as Diagram, player };
}

test("Player can be removed first: what the app filled in goes with it, and the rest stays", () => {
  const { doc, player } = before();
  assert.equal(removalProblem(doc, player), undefined);
  removeCard(doc, player);
  assert.deepEqual(doc.cards.map((c) => [c.name, c.rows.map((r) => r.name)]), [["World", []], ["Campaign Instance", ["Start"]]]);
});

test("a field the designer gave that type still holds it back", () => {
  const { doc, player } = before();
  doc.cards.push(entity("Character", 0, 0, [holding("played by", player.id, "Player")]));
  assert.match(removalProblem(doc, player)!, /Player is the type of Character\.played by, so it can't be removed/);
  assert.doesNotMatch(removalProblem(doc, player)!, /World/);
});
