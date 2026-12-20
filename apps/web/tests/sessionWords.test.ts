import { test } from "node:test";
import assert from "node:assert/strict";
import { attendanceButtons, GM_LOBBY, homeLine, lobbyLine, NONE_PLAYED, presenceState, promptText, promptTitle } from "../lib/sessionWords.ts";

test("F6P1: the old app's words for joining a session, naming the run and the character", () => {
  const s = { session: 3, runName: "Undercity", character: "Wren", began: false };
  assert.equal(promptTitle(s), "Session 3 of Undercity is waiting for Wren");
  assert.equal(promptTitle({ ...s, began: true }), "Session 3 of Undercity is under way for Wren");
  assert.equal(promptText(s), "The GM has opened the session. Join the others in the lobby?");
  assert.equal(promptText({ began: true }), "The GM has begun. Join the others?");
  assert.equal(homeLine(s), "Session 3 of Undercity is about to begin for Wren.");
  assert.equal(homeLine({ ...s, began: true }), "Session 3 of Undercity is under way for Wren.");
  assert.equal(lobbyLine(false), "Waiting for everyone to join. The GM will begin the session.");
  assert.equal(lobbyLine(true), "The GM has left you out of this session.");
  assert.deepEqual([presenceState(null, true), presenceState(null, false), presenceState("played-for", false), presenceState("played-for", true), presenceState("kept-out", true)],
    ["here", "not here yet", "GM plays", "here (GM was playing)", "left out"]);
});

test("F6P2: the GM's attendance buttons and words, as the old app's", () => {
  assert.deepEqual(attendanceButtons(null, false), ["add", "remove"], "away: Add (GM plays) or Remove");
  assert.deepEqual(attendanceButtons(null, true), ["remove"], "here: Remove only");
  assert.deepEqual(attendanceButtons("played-for", false), ["remove"]);
  assert.deepEqual(attendanceButtons("kept-out", true), ["let-in"]);
  assert.equal(GM_LOBBY, "Waiting for the players to join. They join from their home page. Mark anyone who can't make it as GM plays, then use Play as in the game to play for them.");
  assert.equal(NONE_PLAYED, "None. Add absent players in the session's lobby list.");
});
