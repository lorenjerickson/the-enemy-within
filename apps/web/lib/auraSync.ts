/**
 * Auras out of a round: after a token moves (the GM drags it, a player walks), an effect is put on or taken off,
 * or sides change, those within an aura get its effect and those out of it lose it. (In a round, the engine does
 * this every second.) A save as it lands is rolled here by the server for now (backlog: players roll their own).
 */
import { downTokens, listTokens, tokenLabels } from "@/lib/db/tokens";
import { listEffectInstances, listAuraPasses, saveEffectInstances, saveAuraPasses } from "@/lib/db/effects";
import { fightersOn } from "@/lib/combat";
import { auraEffectInstance, aurasOf, auraWants, syncAuras } from "@/lib/auras";
import { NO_SAVE_DC, UNTIL_REMOVED, type LastingArea } from "@/lib/aoe";
import { FEET_PER_SQUARE } from "@/lib/movement";
import { afterLeaving, describeEffect, lingers, roundsLeftText } from "@tew/engine/effects";
import { isGridlessLevel } from "@/lib/db/maps";
import { listStructures } from "@/lib/db/structures";
import { blockingSegments } from "@/lib/visibility";
import { currentScope, services } from "@/lib/services";

/** Brings a level's aura effects in line with where everyone is; returns what happened (also logged). */
export function syncAurasOn(levelId: number): string[] {
  const effectsOn = listEffectInstances(levelId), passes = listAuraPasses(levelId), fighters = fightersOn(levelId), tokens = listTokens(levelId);
  const labels = tokenLabels(levelId), name = (id: number) => labels.get(id) ?? "someone";
  const before = [...passes].sort().join();
  const log: string[] = [];
  let changed = false;
  const wants = auraWants({
    ids: [...fighters.keys()],
    where: (id) => { const t = tokens.find((x) => x.id === id); return t ? { col: t.col, row: t.row } : undefined; },
    allegiance: (id) => fighters.get(id)?.allegiance ?? "hostile",
    down: downTokens(levelId),
    standing: (id) => fighters.get(id)?.auras ?? [],
    effectsOn,
    gridless: isGridlessLevel(levelId),
    walls: blockingSegments(listStructures(levelId)),
  });
  syncAuras(effectsOn, wants, passes,
    (target, c, source, whenEnds) => {
      if (c.applySaveAttr) {
        const dc = c.applySaveDc, s = fighters.get(target)?.save(c.applySaveAttr);
        if (s && s.total >= dc && c.applySaveOutcome !== "halves") {
          log.push(`${name(target)} comes within ${name(source)}'s aura and resists ${c.name} (${c.applySaveAttr} ${s.total} vs DC ${dc}).`);
          return false;
        }
      }
      if (!lingers(c)) return false; // an instant effect isn't kept while within (E6-4c); its instant parts aren't applied out of a round, as before
      effectsOn.set(target, [...(effectsOn.get(target) ?? []), auraEffectInstance(c, source, whenEnds)]);
      log.push(`${name(target)} comes within ${name(source)}'s aura: ${c.name} (${describeEffect(c, false)}) while there.`);
      changed = true;
      return true;
    },
    (target, a) => {
      const kept = afterLeaving(a); // its grant says "runs" (E6-5): it stays, counting down its own duration (nothing said yet: E6-6)
      effectsOn.set(target, (effectsOn.get(target) ?? []).flatMap((x) => (x !== a ? [x] : kept ? [kept] : [])));
      log.push(`${name(target)} is out of ${name(a.aura ?? -1)}'s aura: ${kept ? `still ${a.effect.name.toLowerCase()} (${roundsLeftText(kept)})` : `no longer ${a.effect.name.toLowerCase()}`}.`);
      changed = true;
    });
  if (changed) saveEffectInstances(levelId, effectsOn);
  if ([...passes].sort().join() !== before) saveAuraPasses(levelId, passes);
  if (log.length) services.gameSessions.log(currentScope(), log.join(" "));
  return log;
}

/** Auras with a look, drawn round whoever gives them off (a ghoul's green haze): circles following their tokens, as areas to draw (not stored). */
export function auraLooks(levelId: number, tokenIds?: number[]): LastingArea[] {
  const effectsOn = listEffectInstances(levelId), fighters = fightersOn(levelId), down = downTokens(levelId);
  return listTokens(levelId).filter((t) => !down.has(t.id) && (!tokenIds || tokenIds.includes(t.id))).flatMap((t) =>
    aurasOf(fighters.get(t.id)?.auras ?? [], effectsOn.get(t.id)).filter((a) => a.look).map((a, i): LastingArea => ({ effectsWhenEnds: "ends",
      id: -(1_000_000 + t.id * 100 + i), name: `${a.given.name} (aura)`, look: a.look!, ends: UNTIL_REMOVED, damage: null, dc: NO_SAVE_DC, save: "agility", half: false,
      area: { shape: "circle", origin: { x: t.col + 0.5, y: t.row + 0.5 }, dir: 0, size: a.radius / FEET_PER_SQUARE },
    })));
}
