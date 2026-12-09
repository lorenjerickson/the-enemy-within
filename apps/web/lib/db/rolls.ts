import type { RollSpec, RolledPart } from "@/lib/rolls";
import { db } from "@/lib/db/connection";
import { getEncounter, saveEncounter, setEncounterWaiting, getEncounterWaiting } from "@/lib/db/encounters";
import { clearAssist } from "@/lib/db/tokens";

export interface RollRequest {
  id: number;
  player_id: number;
  character_id: number;
  spec: RollSpec;
  action: RollAction;
  result: { total: number; parts: RolledPart[]; outcome: string; success: boolean } | null;
}

/** What a roll is for. */
export type RollAction =
  | { kind: "pickLock"; doorId: number; dc: number }
  | { kind: "search"; dc: number; at?: { col: number; row: number } } // at: where they searched from (a Search in a round: where they stood when it finished)
  | { kind: "initiative"; levelId: number; tokenId: number }
  | { kind: "hide"; levelId: number; tokenId: number; inRound?: boolean } // inRound: they already hid in a round; the roll only sets the total // Hide: their Stealth total is how hard they are to find (if no enemy sees them as they roll)
  | { kind: "rolloff"; levelId: number; tokenId: number } // a roll-off for a contested spot
  | { kind: "effectSave"; levelId: number; tokenId: number; key: string } // a save against an effect as it lands, mid-round
  | { kind: "improvise"; id: number } // the roll an improvisation needs (its outcome shown when it plays out)
  | { kind: "trapSave"; levelId: number; trapId: number; tokenId: number } // out of combat: the one throw for a trap that sprang on them
  | { kind: "landSave"; levelId: number; tokenId: number; source: string; effects: number[] }
  | { kind: "hazardSave"; levelId: number; hazardId: number; tokenId: number; when: "activated" | "enter" | "inside" | "leave" }; // out of combat: a save against a hazard, and what happened

 // out of combat: a save against a lasting area they walked into (left, stayed in)

type RollRequestRow = { id: number; player_id: number; character_id: number; spec: string; action: string; result: string | null };

const parseRequest = (r: RollRequestRow): RollRequest => ({ ...r, spec: JSON.parse(r.spec), action: JSON.parse(r.action), result: r.result ? JSON.parse(r.result) : null });

/** A roll request for a character who was helped (Assist): advantage on it ("helped by …"), and the help is used up. Not initiative. */
function withAssist(characterId: number, spec: RollSpec, action: RollAction): RollSpec {
  if (action.kind === "initiative" || action.kind === "effectSave") return spec; // a save mid-round: the round counts help itself
  const help = db.prepare<[number], { token_id: number; by_name: string }>("SELECT a.token_id, a.by_name FROM run_assists a JOIN run_tokens t ON t.id = a.token_id WHERE t.character_id = ?").get(characterId);
  if (!help) return spec;
  clearAssist(help.token_id);
  return { ...spec, mode: spec.mode === "disadvantage" ? "normal" : "advantage", label: `${spec.label} (helped by ${help.by_name})` };
}

/**
 * Help (Assist) given while the helped character has a roll waiting that isn't rolled yet (not initiative): it applies
 * to that one (advantage, "helped by …") and is used up. Returns whether it did.
 */
export function assistOpenRequest(tokenId: number): boolean {
  const r = db
    .prepare<[number], { id: number; spec: string; action: string; character_id: number }>(
      "SELECT r.id, r.spec, r.action, r.character_id FROM run_roll_requests r JOIN run_tokens t ON t.character_id = r.character_id WHERE t.id = ? AND r.done = 0 AND r.result IS NULL ORDER BY r.id DESC LIMIT 1"
    )
    .get(tokenId);
  if (!r) return false;
  const spec = withAssist(r.character_id, JSON.parse(r.spec) as RollSpec, JSON.parse(r.action) as RollAction);
  if (spec.label === (JSON.parse(r.spec) as RollSpec).label) return false; // not helped (initiative)
  db.prepare("UPDATE run_roll_requests SET spec = ? WHERE id = ?").run(JSON.stringify(spec), r.id);
  return true;
}

/**
 * Asks a player to roll. Rolls queue: each waits its turn (the first asked first, one already rolled until it's closed);
 * asking for the same thing again replaces the one not yet rolled.
 */
export function requestRoll(playerId: number, characterId: number, spec: RollSpec, action: RollAction): void {
  spec = withAssist(characterId, spec, action);
  db.transaction(() => {
    // Asked the same again before rolling (a double click on a slow page): the one already asked keeps its place and id, so a
    // prompt already on screen still rolls it; only its formula is brought up to date.
    const same = db.prepare<[number, string], { id: number }>("SELECT id FROM run_roll_requests WHERE player_id = ? AND done = 0 AND result IS NULL AND action = ?").get(playerId, JSON.stringify(action));
    if (same) db.prepare("UPDATE run_roll_requests SET character_id = ?, spec = ? WHERE id = ?").run(characterId, JSON.stringify(spec), same.id);
    else db.prepare("INSERT INTO run_roll_requests (run_id, player_id, character_id, spec, action) VALUES ((SELECT run_id FROM run_characters WHERE id = @c), @player, @c, @spec, @action)")
      .run({ player: playerId, c: characterId, spec: JSON.stringify(spec), action: JSON.stringify(action) }); // the run its character is in
  })();
}

/** The roll a player is being asked for now (one they've rolled and not yet closed, else the first asked). */
export function getOpenRollRequest(playerId: number): RollRequest | undefined {
  const r = db.prepare<[number], RollRequestRow>("SELECT id, player_id, character_id, spec, action, result FROM run_roll_requests WHERE player_id = ? AND done = 0 ORDER BY result IS NULL, id LIMIT 1").get(playerId);
  return r && parseRequest(r);
}

/** How many more rolls a player has waiting after the one shown. */
export const rollsWaiting = (playerId: number): number =>
  Math.max(0, db.prepare<[number], { n: number }>("SELECT COUNT(*) AS n FROM run_roll_requests WHERE player_id = ? AND done = 0").get(playerId)!.n - 1);

/** The open initiative roll asked of whoever plays this token, if they haven't rolled it. */
export function openInitiativeRequest(tokenId: number): RollRequest | undefined {
  return db.prepare<[], RollRequestRow>("SELECT id, player_id, character_id, spec, action, result FROM run_roll_requests WHERE done = 0 AND result IS NULL ORDER BY id DESC").all()
    .map(parseRequest).find((r) => r.action.kind === "initiative" && r.action.tokenId === tokenId);
}

/** The open roll-off asked of whoever plays this token, if they haven't rolled it. */
export function openRollOffRequest(tokenId: number): RollRequest | undefined {
  return db.prepare<[], RollRequestRow>("SELECT id, player_id, character_id, spec, action, result FROM run_roll_requests WHERE done = 0 AND result IS NULL ORDER BY id DESC").all()
    .map(parseRequest).find((r) => r.action.kind === "rolloff" && r.action.tokenId === tokenId);
}

/** The open effect save asked of whoever plays this token, if they haven't rolled it. */
export function openEffectSaveRequest(tokenId: number): RollRequest | undefined {
  return db.prepare<[], RollRequestRow>("SELECT id, player_id, character_id, spec, action, result FROM run_roll_requests WHERE done = 0 AND result IS NULL ORDER BY id DESC").all()
    .map(parseRequest).find((r) => r.action.kind === "effectSave" && r.action.tokenId === tokenId);
}

/** Puts away any roll-offs still asked for (the contest was settled another way). */
export function closeRollOffRequests(): void {
  db.prepare("UPDATE run_roll_requests SET done = 1 WHERE done = 0 AND result IS NULL AND json_extract(action, '$.kind') = 'rolloff'").run();
}

/** An initiative roll lands: into the turn order, highest first (a re-roll replaces an earlier one); no longer waited on. */
export function settleInitiative(levelId: number, tokenId: number, total: number): void {
  const enc = getEncounter(levelId);
  if (!enc) return;
  const order = [...enc.order.filter((o) => o.token_id !== tokenId), { token_id: tokenId, initiative: total }].sort((x, y) => y.initiative - x.initiative);
  saveEncounter(levelId, { ...enc, order });
  setEncounterWaiting(levelId, getEncounterWaiting(levelId).filter((id) => id !== tokenId));
}

export function saveRollResult(id: number, result: NonNullable<RollRequest["result"]>): void {
  db.prepare("UPDATE run_roll_requests SET result = ? WHERE id = ?").run(JSON.stringify(result), id);
}

export function closeRollRequest(id: number, playerId: number): void {
  db.prepare("UPDATE run_roll_requests SET done = 1 WHERE id = ? AND player_id = ?").run(id, playerId);
}
