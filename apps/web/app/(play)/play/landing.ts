import { fightersOn } from "@/lib/combat";
import { listTokens } from "@/lib/db/tokens";
import { getCharacterPlayer } from "@/lib/characters";
import { requestRoll, type RollAction } from "@/lib/db/rolls";
import { saveRollFor, effectiveMaxHp } from "@/lib/creatureChanges";
import { rollSpec } from "@/lib/rolls";
import type { Attribute } from "@/lib/attributes";
import { saveTokenHealth, tokenHealth } from "@/lib/health";
import { halved, lingers, modifiersOf, type Effect, type WhenEnds } from "@tew/engine/effects";
import { rollDice } from "@/lib/dice";
import { addEffectInstance, addStrain } from "@/lib/db/effects";

// Effects landing on someone out of a round (an item used, an improvisation, a hazard or area they step into, the GM's
// sheet): the saves they ask for (one throw per cause) and what happens as they land. Used by the round and by the
// areas, hazards and improvisations it plays, so it sits below them all.

/** One check a cause asks of someone, for the roll prompt: "Agility vs DC 12 halves the damage". */
export type Check = { attr: Attribute; dc: number; decides: string };
export const effectCheck = (c: Effect): Check[] => (c.applySaveAttr ? [{ attr: c.applySaveAttr, dc: c.applySaveDc, decides: `${c.applySaveOutcome === "halves" ? "halves" : "keeps out"} ${c.name}` }] : []);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * One d20 per interaction, out of combat (Q): every check a cause asks of one token is one throw. A player's character
 * is asked for it (one prompt listing what it decides; null back: settle when the roll comes in, with `rolled`); the
 * GM's creatures roll now. Back: each check's total by ability (the throw, with that ability's modifier in place of
 * the first check's).
 */
export function throwFor(levelId: number, tokenId: number, name: string, checks: Check[], action: RollAction, rolled?: number): ((attr: Attribute) => number) | null {
  if (!checks.length) return () => 0;
  const first = checks[0].attr, f = fightersOn(levelId).get(tokenId);
  const shifted = (total: number) => (attr: Attribute) => total - (f?.saveMod?.(first) ?? 0) + (f?.saveMod?.(attr) ?? 0);
  if (rolled !== undefined) return shifted(rolled);
  const tok = listTokens(levelId).find((t) => t.id === tokenId), player = tok?.character_id ? getCharacterPlayer(tok.character_id) : null;
  if (player && tok?.character_id) {
    requestRoll(player, tok.character_id, saveRollFor(tokenId, first, `${name}: ${checks.map((c) => `${cap(c.attr)} vs DC ${c.dc} ${c.decides}`).join(" · ")}`), action);
    return null;
  }
  return shifted(f ? f.save(first).total : 0);
}

/**
 * Effects landing on someone out of combat from one cause (an item used, an improvisation): their own saves as they
 * land are one throw (`throwFor`): a player's character is asked (`waiting`; it lands when the roll comes in, with
 * `rolled`), the GM's creatures roll now. What happened, a line each, for the log.
 */
export function landEffects(levelId: number, tokenId: number, source: string, effects: Effect[], rolled?: number): { lines: string[]; waiting: boolean; landed: { name: string; happened: string[] }[] } {
  if (!effects.length) return { lines: [], waiting: false, landed: [] };
  const totalOf = throwFor(levelId, tokenId, source, effects.flatMap(effectCheck), { kind: "landSave", levelId, tokenId, source, effects: effects.map((c) => c.id) }, rolled);
  if (!totalOf) return { lines: [`must roll to resist ${effects.map((c) => c.name).join(", ")}`], waiting: true, landed: [] };
  const landed: { name: string; happened: string[] }[] = [];
  const lines = effects.map((found) => {
    const { c, note } = landsOn(tokenId, found, totalOf);
    if (!c) return note;
    const happened = applyEffectNow(levelId, tokenId, c);
    landed.push({ name: c.name, happened });
    return `${note || c.name}${happened.length ? ` (${happened.join(", ")})` : ""}`;
  });
  return { lines, waiting: false, landed };
}

/**
 * An effect's own save as it lands, outside rounds (rolled by the server with their numbers): null if they resist it
 * outright, else the effect to put on (with half its rounds on a "halves" success), and a note for the GM's log.
 */
export function landsOn(tokenId: number, c: Effect, totalOf?: (attr: Attribute) => number): { c: Effect | null; note: string } {
  if (!c.applySaveAttr) return { c, note: "" };
  const dc = c.applySaveDc, total = totalOf ? totalOf(c.applySaveAttr) : rollSpec(saveRollFor(tokenId, c.applySaveAttr, `${c.applySaveAttr} save against ${c.name} (DC ${dc})`)).total;
  const vs = `${c.applySaveAttr} ${total} vs DC ${dc}`;
  if (total < dc) return { c, note: `fails to resist ${c.name} (${vs})` };
  if (c.applySaveOutcome !== "halves") return { c: null, note: `resists ${c.name} (${vs})` };
  return { c: { ...c, duration: halved(c.duration) }, note: `partly resists ${c.name} (${vs})` };
}

/**
 * An effect put on by hand (the GM's sheet), out of a round: its instant parts happen now (healing, damage,
 * temporary health) and, if there's more to it, it stays on them. Returns what happened, for the log.
 */
export function applyEffectNow(levelId: number, tokenId: number, c: Effect, within?: { area: number; whenEnds: WhenEnds }): string[] {
  const out: string[] = [];
  const h = tokenHealth(tokenId);
  if (h) {
    let next = { ...h };
    for (const m of modifiersOf(c)) {
      if (m.kind === "instant") {
        const n = Math.max(0, rollDice(m.value));
        if (m.heal) { const max = effectiveMaxHp(tokenId, h.maximum); const to = Math.min(max, next.current + n); out.push(`healed for ${to - next.current}`); next.current = to; }
        else { const fromTemp = Math.min(next.temporary, n); next = { ...next, temporary: next.temporary - fromTemp, current: Math.max(0, next.current - (n - fromTemp)) }; out.push(`${n} damage`); }
      }
      if (m.kind === "strain" && m.points) { const now = addStrain(tokenId, m.attribute, m.points); out.push(`${m.points > 0 ? `${m.points}` : `${-m.points} less`} ${m.attribute} strain (${now} now)`); }
      if (m.kind === "temphp") { const n = Math.max(0, rollDice(m.value)); if (n > next.temporary) next.temporary = n; out.push(`${n} temporary health`); }
    }
    if (next.current !== h.current || next.temporary !== h.temporary) saveTokenHealth(tokenId, next);
  }
  if (lingers(c) && !addEffectInstance(levelId, tokenId, c, null, within)) out.push(`already ${c.name.toLowerCase()}: no change`); // area: while in it
  return out;
}

