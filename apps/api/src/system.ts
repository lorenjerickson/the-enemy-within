import { runningRules } from "@wanderlust/engine/system/rule-graph";
import { changedEvent, WORLD_READY } from "@wanderlust/engine/system/platform";
import { Controller, Get } from "@nestjs/common";
import { eventWords, fold, measurementOf } from "@wanderlust/engine/system/designer";
import type { SystemSummary } from "@wanderlust/contracts";
import type { HealthChange } from "@wanderlust/engine/run";
import { turnOfTheCentury } from "@wanderlust/engine/system/bundles";
import { loadSystem, TooDeep, type Awaited, type Bundle, type Came, type Event, type Hearers, type Platform } from "@wanderlust/engine/system/interpreter";
import { actionOf, areaEntity, areaEvents, asksToMove, declarable, encounterEntities, entityOf, hears, usedBy, movedEvents, startsAs, valueWords, type Declarable, type Begins, type InArea, type InUse, type Thing } from "@wanderlust/engine/system/on-the-map";
import { lineage, onMap, POSITION } from "@wanderlust/engine/system/kinds";
import { possession, type GearRules } from "@wanderlust/engine/gear";
import { equipmentRules } from "@wanderlust/engine/system/equipment";
import { notFound, type Scope } from "@wanderlust/services";
import type { Repos } from "./deps.ts";

/**
 * SYS2: the game systems the API runs, each loaded from its bundle: the built-in one (Turn of the Century), and the ones
 * designers saved, for the worlds played on them. The API asks a world's system instead of importing rules: the attributes and skills, a check's bonus, the health roll, health changes and when a character is
 * down. A bundle that fails its checks stops the API at start, naming every problem.
 *
 * The platform side, for characters: their attributes and their health in the run, and possession (who holds what,
 * inside what) for the equipment rules (SYS2b). Characters carry no effects or gear modifiers in a run yet, so every
 * modifier list is empty.
 */
type Health = { max: number; current: number; temporary: number };
type Mode = "normal" | "advantage" | "disadvantage";
type Being = { name: string; attributes: Record<string, number>; statuses: never[]; mods: never[]; items: never[]; concentratingOn: never[]; health: Health };

const platform: Platform = { modifiers: () => [], worn: () => [], sees: () => true, creatures: () => [], effectsOn: () => [], ...possession };
const being = (attributes: Record<string, number> = {}, health: Health = { max: 0, current: 0, temporary: 0 }, name = ""): Being =>
  ({ name, attributes, statuses: [], mods: [], items: [], concentratingOn: [], health });
/** Something the system's rules published because someone's health changed, in the system's words ("Ada went down."). */
export type Said = { what: string; words: string };

/** The pace of a walk, in ft/s, when the system says nothing about it: only how it's shown and timed. */
const PLAIN_SPEEDS = { walking: 5, running: 10, swimming: 0 };
type Area = { steps?: { do: string }[]; stops?: boolean; once?: boolean };

/** One system, as the API asks it things: the built-in one, or one a designer saved. */
export function systemFrom(bundle: Bundle) {
  const said = (events: Event[]): Said[] => events.slice(events.findIndex((e) => e.type === "HealthChanged") + 1).map((e) => ({ what: e.type, words: eventWords(bundle, e, sys.words) }));
  const sys = loadSystem(bundle, platform, { fold });
  // F6c1: the same system, told who a player plays (their rolls wait for them). F6c3: and a player's save total come in.
  let came: number | undefined;
  const sysPlayed = loadSystem(bundle, { ...platform, played: (c: unknown) => !!(c as { played?: boolean }).played, rolled: () => came }, { fold });
  const equipment = equipmentRules(sys);
  const lists = sys.lists as { attribute?: { values: string[] }; skill?: { byAttribute: Record<string, string[]> } };

  // A system drawn from nothing has none of the formulas the platform once named: each has a plain default.
  const has = (name: string) => Object.keys(bundle.formulas).some((sig) => sig.startsWith(name + "("));
  let asks: boolean | undefined, listens: { is: boolean } | undefined;
  const changed = changedEvent((bundle as { diagram?: { cards: object[] } }).diagram);

  const self = {
    id: bundle.system.id, bundle,
    /** G1a: how far a character token's body reaches from its centre, for walking past walls: half its space (feet). */
    tokenReach: (): number => (measurementOf(bundle as never).tokenSpace ?? 5) / 2,
    name: (bundle.system as { name?: string }).name ?? bundle.system.id,
    /** The attributes, in the system's order. */
    attributes: (): string[] => lists.attribute?.values ?? [],
    /** The skills, by the attribute (or attributes) they use. */
    skillsByAttribute: (): Record<string, string[]> => lists.skill?.byAttribute ?? {},
    /** A check's bonus: `skill:<name>` the best of its attributes' modifiers, `attribute:<name>` that one's; other checks none. */
    checkBonus(scores: Record<string, number>, roll: string): number {
      const [kind, name] = roll.split(":") as [string, string];
      const c = being(scores);
      if (kind === "skill") return sys.formula("skillMod")(c, name);
      if (kind === "attribute") return sys.formula("attrMod")(c, name);
      return 0;
    },
    /** F6c1: a roll's bonus: a check's (as checkBonus), or a save's (`save:<attribute>`, the system's saveBonus). */
    rollBonus(scores: Record<string, number>, roll: string): number {
      const [kind, name] = roll.split(":") as [string, string];
      return kind === "save" ? sys.formula("saveBonus")(being(scores), name) : self.checkBonus(scores, roll);
    },
    /** F6c1: asks a roll of a creature through the system (its check.ask and save.ask rules): "waits" for a player's
     * character (the system's CheckRequested or SaveRequested), else the faces the server rolled for it now. */
    askRoll(scores: Record<string, number>, played: boolean, roll: string, source: string, blind: boolean, dc: number | null, mode: Mode | null = null): { waits: true; mode: Mode } | { waits: false; faces: number[]; mode: Mode } {
      const [kind, name] = roll.split(":") as [string, string];
      const subject = { ...being(scores), played };
      const event = kind === "save" ? { type: "SaveAsked", subject, attribute: name, dc: dc ?? 0, purpose: "", source, blind, mode } : { type: "CheckAsked", subject, skill: roll, purpose: "", source, blind, mode };
      const out = sysPlayed.handle(event).events;
      const asked = out.find((e) => e.type === "CheckRequested" || e.type === "SaveRequested");
      if (asked) return { waits: true, mode: asked.mode as Mode };
      const rolled = out.find((e) => e.type === "CheckRolled" || e.type === "SaveRolled");
      if (!rolled) throw new Error(`The system answered a ${kind} asked with no roll.`);
      return { waits: false, faces: rolled.faces as number[], mode: rolled.mode as Mode };
    },
    /**
     * F6c3: a hazard catching someone, through the system (its area.damage rule): a player's character's save "waits";
     * else (the GM's creature, no save, or the player's total come in as `rolled`) the damage it did and the health left.
     */
    caught(c: { name: string; scores: Record<string, number>; played: boolean; health: Health | null; hazard: { name: string; damage: string; save: { ability: string; dc: number; half?: boolean } | null }; source: string; rolled?: number }):
      { waits: true; attribute: string; dc: number; mode: Mode } | { waits: false; saved: boolean; total: number | null; amount: number; after: { current: number; temporary: number } | null; said: Said[] } {
      const h = c.hazard, attribute = h.save ? h.save.ability.trim().toLowerCase() : null;
      const area = { name: h.name, damage: h.damage, damageType: "", save: attribute, dc: h.save?.dc ?? null, half: h.save?.half !== false };
      const subject = { ...being(c.scores, c.health ?? { max: 0, current: 0, temporary: 0 }, c.name), played: c.played };
      came = c.rolled;
      try {
        const out = sysPlayed.handle({ type: "CaughtInArea", subject, area, how: "enter", source: c.source }).events;
        const asked = out.find((e) => e.type === "SaveRequested");
        if (asked) return { waits: true, attribute: attribute!, dc: area.dc!, mode: asked.mode as Mode };
        const rolled = out.find((e) => e.type === "SaveRolled"), dealt = out.find((e) => e.type === "DamageDealt"), changed = out.find((e) => e.type === "HealthChanged");
        const total = c.rolled ?? (rolled ? self.d20Total(rolled.faces as number[], self.rollBonus(c.scores, `save:${attribute}`), rolled.mode as Mode) : null);
        const before = c.health ? c.health.current + c.health.temporary : 0;
        const after = c.health && changed ? { current: changed.current as number, temporary: changed.temporary as number } : null;
        return { waits: false, saved: total !== null && area.dc !== null && total >= area.dc, total, amount: after ? before - after.current - after.temporary : Number(dealt?.amount ?? 0), after, said: after ? said(out) : [] };
      } finally { came = undefined; }
    },
    /** F6c2: the mode the system gives a roll from what grants advantage or disadvantage (the GM's ask starts on it). */
    presetMode(scores: Record<string, number>, roll: string): Mode {
      return (self.askRoll(scores, true, roll, "preset", false, 0) as { mode: Mode }).mode;
    },
    /** F6c2: a d20 test's total from its two faces, the mode (the first kept, the higher, the lower) and the bonus. */
    d20Total: (faces: number[], bonus: number, mode: Mode = "normal"): number => sys.rollType("d20Test", "2d20", faces.slice(0, 2), mode).total + bonus,
    /** F6c2 (the old prompt's breakdown): where each part of a roll's formula comes from. */
    rollParts(scores: Record<string, number>, roll: string): { formula: string; source: string }[] {
      const [kind, name] = roll.split(":") as [string, string];
      const cap = (s: string) => s.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
      const c = being(scores);
      const attrs = kind === "skill" ? Object.entries(self.skillsByAttribute()).filter(([, ss]) => ss.includes(name)).map(([a]) => a) : [name];
      const best = attrs.reduce<string | null>((b, a) => (b === null || sys.formula("attrMod")(c, a) > sys.formula("attrMod")(c, b) ? a : b), null);
      const parts = [{ formula: "1d20", source: `${cap(name)} ${kind === "save" ? "save" : "check"}` }];
      const bonus = self.rollBonus(scores, roll);
      if (best && bonus !== 0) parts.push({ formula: String(bonus), source: `${cap(best)} ${scores[best] ?? 10} (${bonus > 0 ? "+" : ""}${bonus})` });
      return parts;
    },
    /** The server's two d20s for a d20 test (the system rolls them for anyone who doesn't wait for a player). */
    /** A health roll (the system's `health` roll type): each die as it lands, the number added, the total. */
    rollsHealth: (): boolean => !!(bundle as { dice?: { rollTypes?: Record<string, unknown> } }).dice?.rollTypes?.health,
    rollHealth: (dice: string) => sys.rollType("health", dice),
    /** Health dice already rolled, read again: their total. */
    healthTotal: (dice: string, rolls: number[]) => sys.rollType("health", dice, rolls).total,
    /** What a health change leaves, and what the system's rules say followed from it; a reason when it can't be made. */
    changeHealth(h: Health, how: HealthChange, amount: number, name = ""): { current: number; temporary: number; said: Said[] } | string {
      if (how !== "restore" && (!Number.isInteger(amount) || amount < 0)) return "Give a whole number, 0 or more.";
      const target = being({}, { max: h.max, current: h.current, temporary: h.temporary }, name);
      const event = how === "damage" ? { type: "DamageDealt", target, amount, damageType: null }
        : how === "heal" ? { type: "HealingGiven", target, amount }
        : how === "temporary" ? { type: "TemporaryHealthGiven", target, amount }
        : { type: "HealthRestored", target };
      const out = sys.handle(event).events, changed = out.find((e) => e.type === "HealthChanged");
      if (!changed) throw new Error(`The system answered a health change (${how}) with no new health.`);
      return { current: changed.current as number, temporary: changed.temporary as number, said: said(out) };
    },
    /** SYS2b: why an item can't go to a place in someone's gear, in the system's words, or null when it can. */
    whyNot: equipment.whyNot,
    /** SYS2b: the system's equipment rules, as gearProblems takes them. */
    gearRules: (): GearRules => equipment,
    /** SYS3: a creature's speeds in ft/s, from its movement (none set: the system's defaults). */
    speeds: (movement: unknown): { walking: number; running: number; swimming: number } => !has("speedOf") ? PLAIN_SPEEDS : ({
      walking: sys.formula("speedOf")(movement ?? null, "walking"), running: sys.formula("speedOf")(movement ?? null, "running"), swimming: sys.formula("speedOf")(movement ?? null, "swimming"),
    }),
    /** SYS3: how fast a walk plays out, in ft/s (never 0). */
    walkingPace: (movement: unknown): number => !has("walkingPace") ? PLAIN_SPEEDS.walking : sys.formula("walkingPace")(movement ?? null),
    /** SYS3: whether terrain with these traits blocks a walker with these speeds. */
    blocksWalking: (traits: string[] | undefined, speeds: Record<string, number>): boolean => has("blocksWalking") && sys.formula("blocksWalking")(traits ?? [], speeds),
    /** SYS3: whether a trigger or hazard holds a walk for the GM, and whether it goes off only once. */
    zoneStops: (kind: "trigger" | "hazard", zone: unknown): boolean => has("zoneStops") ? sys.formula("zoneStops")(kind, zone) : kind === "trigger" ? ((zone as Area).steps ?? []).some((x) => x.do === "stop") : (zone as Area).stops === true,
    zoneOnce: (kind: "trigger" | "hazard", zone: unknown): boolean => has("zoneOnce") ? sys.formula("zoneOnce")(kind, zone) : (zone as Area).once ?? kind === "trigger",
    /** SYS3: the system's walking refusals. */
    walkWords: () => (bundle.moving as { words?: { cantMove: string; cantRun: string } } | undefined)?.words ?? { cantMove: "You can't move", cantRun: "You can't run" },
    /** Whether the system calls someone with this health down. One that says nothing about it has nobody down. */
    isDown: (h: Health): boolean => has("isDown") && !!sys.formula("isDown")(being({}, h)),
    /** What a token on the map is in this system: which entity, what that starts as, its name, and where it stands. */
    thing: (t: { id: string; name: string; at: { x: number; y: number }; of: { kind: "character" | "creature" } }): Thing => {
      const entity = entityOf(bundle, t.of.kind);
      const kinds = (bundle as { kinds?: Parameters<typeof onMap>[0] }).kinds ?? {};
      return { ...startsAs(bundle, entity), ...(entity ? { $is: entity } : {}), $token: t.id, $at: t.at, ...(entity && onMap(kinds, entity) ? { [POSITION]: { $is: "position", x: t.at.x, y: t.at.y } } : {}), name: t.name };
    },
    /** What a hazard or a trigger on the map is in this system, when it says one is: its rules decide what those do, not the platform. */
    area: (t: { id: string; name: string; at: { x: number; y: number }; of: "hazard" | "trigger" }): Thing | null => {
      const entity = areaEntity(bundle, t.of), kinds = (bundle as { kinds?: Parameters<typeof onMap>[0] }).kinds ?? {};
      return entity ? { ...startsAs(bundle, entity), $is: entity, $token: t.id, $at: t.at, ...(onMap(kinds, entity) ? { [POSITION]: { $is: "position", ...t.at } } : {}), name: t.name || (kinds[entity] as { name?: string }).name || "" } : null;
    },
    /** What an encounter is in this system, as it begins: one of each entity that has an event for that. */
    encounter: (id: string): (Thing & { $token: string })[] => encounterEntities(bundle).map((k) => ({ ...startsAs(bundle, k), $is: k, $token: `${id}:${k}`, name: (bundle as { kinds?: Record<string, { name?: string }> }).kinds?.[k]?.name ?? "" })),
    /** Whether any of its rules goes for each of those that are there to hear something. */
    toEach: sys.toEach,
    hears: (how: InArea | InUse | Begins) => hears(bundle, how),
    usedBy: (thing: Thing) => usedBy(bundle, thing),
    /** What happens in the system when someone does this with an area, or with something they have. */
    areaEvents: (how: InArea | InUse | Begins, area: Thing, who?: Thing) => areaEvents(bundle, how, area, who),
    /** What this thing's player can declare, given what isn't on the map. */
    declarable: (thing: Thing, others: Thing[]) => declarable(bundle, thing, others),
    /** An action that's active for this thing. */
    actionOf: (kind: string, thing: Thing, others: Thing[], from?: string[]) => actionOf(bundle, kind, thing, others, from),
    /** What one of a thing's values is called. */
    valueWords: (thing: Thing, value: string) => valueWords(bundle, thing, value),
    /** Whether how things move is up to the system's own rules: one asks for it, and there's something to declare. */
    movesThings: (can: Declarable[]): boolean => can.some((d) => !d.problem) && (asks ??= asksToMove(bundle)),
    /** What follows from something having moved, for the system's own rules to hear. */
    movedEvents: (thing: Thing, from: object, to: object) => movedEvents(bundle, thing, from, to),
    /** What a thing of this entity starts as. */
    starts: (entity: string) => startsAs(bundle, entity),
    /** Whether this can be asked of this thing by this player now. */
    available: sys.available,
    /** The world is there and its rules hear it, with whoever runs it. Why they couldn't finish, or nothing: then nothing of it counts. */
    worldReady(world: Thing, gmUser: Thing | null): string | null {
      const event = (bundle.events as Record<string, { roles: Record<string, unknown> }>)[WORLD_READY];
      return event ? this.told({ type: WORLD_READY, world, ...("gmUser" in event.roles ? { gmUser } : {}) }, "while a world starts") : null;
    },
    /** A character joined the run and its rules hear it. The event carries each by its type; one from before may not carry the run. */
    characterJoined(type: string, run: Thing, character: Thing): string | null {
      const event = (bundle.events as Record<string, { phrase?: string; roles: Record<string, { kind: string }>; fields: Record<string, string> }>)[type];
      if (!event) return "The event for it carries something this system doesn't have yet.";
      const kinds = (bundle as { kinds?: Record<string, { kindOf?: string }> }).kinds ?? {}, is = (t: Thing, of: string) => !!t.$is && lineage((k) => kinds[k]?.kindOf, t.$is).includes(of);
      const with_ = Object.entries(event.roles).map(([k, r]) => [k, [character, run].find((t) => is(t, r.kind))] as const), not = with_.find(([, t]) => !t)?.[0] ?? Object.keys(event.fields)[0];
      return not ? `“${event.phrase}” carries ${not}, and all the app knows is the character and the run.` : this.told({ type, ...Object.fromEntries(with_) }, "as a character joins", [run]);
    },
    /** Whether any rule goes when something in the run changes. */
    hearsChange: (): boolean => (listens ??= { is: !!changed && [...bundle.rules, ...runningRules(bundle)].some((r) => [r.when].flat().includes(changed)) }).is,
    /** Something in the run changed, and its rules hear it: each thing there is handles it for itself. What they published, in words, or why they couldn't finish. */
    stateChanged(run: Thing, all: Thing[]): { words: string[] } | { problem: string } {
      const event = (bundle.events as Record<string, { phrase?: string; roles: Record<string, unknown>; fields: Record<string, unknown> }>)[changed!], words: string[] = [];
      const [role, more] = event ? Object.keys({ ...event.roles, ...event.fields }) : [];
      if (!event || more) return { problem: "The event for it carries something the app doesn't know." };
      const problem = this.told({ type: changed!, ...(role ? { [role]: run } : {}) }, "because something changed", all, words);
      return problem ? { problem } : { words };
    },
    /** Something the app says happened, all of it at once. */
    told(event: Event, when: string, also: Thing[] = [], said: string[] = []): string | null {
      try {
        const run = sys.handle(event, {}, { hears: "carried", also });
        if (run.rejected) return run.rejected.say;
        if (run.awaits || run.events.some((e) => e.type === "DiceRolled")) return `Nothing can be rolled ${when}.`;
        said.push(...run.events.slice(1).flatMap((e) => ((bundle.events as Record<string, { drawn?: boolean }>)[e.type]?.drawn ? [eventWords(bundle, e, sys.words)] : [])));
        return run.events.some((e) => ["MoveAsked", "InterruptAsked", "OrderAsked"].includes(e.type)) ? `Nothing can be moved, interrupted or put in order ${when}.` : null;
      } catch (e) {
        if (e instanceof TooDeep) return e.message;
        throw e;
      }
    },
    /** A command, and everything it leads to: only what's carried is there for a rule. Refused, none of it happens. */
    command(id: string, self_: Thing, player_: Thing | null, carried: Record<string, unknown>, came: Came = {}) {
      try {
        const run = sys.handle({ ...carried, type: id, self_, player_ }, came, { hears: "carried" });
        if (run.rejected) return { refused: run.rejected.say };
        const label = (step: string) => (bundle as { diagram?: { cards: { id: string; rollLabel?: string }[] } }).diagram?.cards.find((c) => c.id === step)?.rollLabel?.trim() || "Roll";
        if (run.awaits) return { thrown: run.thrown, awaits: run.awaits.map((a) => ({ ...a, label: label(a.step) })) };
        return { events: run.events, words: run.events.slice(1).flatMap((e) => ((bundle.events as Record<string, { drawn?: boolean }>)[e.type]?.drawn || e.type === "DiceRolled" ? [eventWords(bundle, e, sys.words)] : [])) };
      } catch (e) {
        if (e instanceof TooDeep) return { refused: e.message, endless: true };
        throw e;
      }
    },
    /** One event, everything it leads to in order, and the words of each that is the system's own; or why it was refused. */
    happen(event: Event, came: Came = {}, who: Hearers = {}): { events: Event[]; words: (string | null)[]; awaits?: (Awaited & { label: string })[]; thrown?: Came } | { refused: string } | "endless" {
      try {
        const run = sys.handle(event, came, who);
        if (run.rejected) return { refused: run.rejected.say };
        // Some of its rolls aren't in: none of it has happened.
        if (run.awaits) return { events: [], words: [], thrown: run.thrown, awaits: run.awaits.map((a) => ({ ...a, label: (bundle as { diagram?: { cards: { id: string; rollLabel?: string }[] } }).diagram?.cards.find((c) => c.id === a.step)?.rollLabel?.trim() || "Roll" })) };
        return { events: run.events, ...(run.thrown ? { thrown: run.thrown } : {}), words: run.events.map((e) => ((bundle.events as Record<string, { drawn?: boolean }>)[e.type]?.drawn ? eventWords(bundle, e, sys.words) : null)) };
      } catch (e) {
        if (e instanceof TooDeep) return "endless";
        throw e;
      }
    },
  };
  return self;
}
export type PlayedSystem = ReturnType<typeof systemFrom>;
export const theSystem = systemFrom(turnOfTheCentury);

/**
 * The system a world is played on: the built-in one, or the one its GM designed, as last saved. A saved system is loaded
 * once for each time it's saved.
 */
const loaded = new Map<string, { revision: number; system: PlayedSystem }>();
export async function systemOf(repos: Repos, scope: Scope): Promise<PlayedSystem> {
  const world = await repos.scopes.world(scope);
  if (world.systemId === theSystem.id) return theSystem;
  const stored = await repos.systems.byId(world.gmUserId, world.systemId);
  if (!stored) throw notFound("The system this world is played on is gone.");
  const had = loaded.get(stored.id);
  if (had?.revision === stored.revision) return had.system;
  const system = systemFrom(stored.bundle as unknown as Bundle);
  loaded.set(stored.id, { revision: stored.revision, system });
  return system;
}

/** SYS2: what the screens need of the system: its name, attributes and skills (the editors' lists), and its bundle, so the gear panel runs the same equipment rules at once (SYS2b). */
@Controller("system")
export class SystemController {
  @Get()
  summary(): SystemSummary {
    return { id: theSystem.id, name: theSystem.name, attributes: theSystem.attributes(), skillsByAttribute: theSystem.skillsByAttribute(), bundle: turnOfTheCentury };
  }
}
