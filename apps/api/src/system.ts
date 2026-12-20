import { Controller, Get } from "@nestjs/common";
import type { SystemSummary } from "@wanderlust/contracts";
import type { HealthChange } from "@wanderlust/engine/run";
import { turnOfTheCentury } from "@wanderlust/engine/system/bundles";
import { loadSystem, type Platform } from "@wanderlust/engine/system/interpreter";
import { possession, type GearRules } from "@wanderlust/engine/gear";
import { equipmentRules } from "@wanderlust/engine/system/equipment";

/**
 * SYS2: the game system the API runs, loaded once from its bundle (Turn of the Century). The API asks it instead of
 * importing rules: the attributes and skills, a check's bonus, the health roll, health changes and when a character is
 * down. A bundle that fails its checks stops the API at start, naming every problem.
 *
 * The platform side, for characters: their attributes and their health in the run, and possession (who holds what,
 * inside what) for the equipment rules (SYS2b). Characters carry no effects or gear modifiers in a run yet, so every
 * modifier list is empty.
 */
type Health = { max: number; current: number; temporary: number };
type Being = { name: string; attributes: Record<string, number>; statuses: never[]; mods: never[]; items: never[]; concentratingOn: never[]; health: Health };

const platform: Platform = { modifiers: () => [], worn: () => [], sees: () => true, creatures: () => [], effectsOn: () => [], alive: (c: unknown) => (c as Being).health.current > 0, ...possession };
const sys = loadSystem(turnOfTheCentury, platform);
const being = (attributes: Record<string, number> = {}, health: Health = { max: 0, current: 0, temporary: 0 }): Being =>
  ({ name: "", attributes, statuses: [], mods: [], items: [], concentratingOn: [], health });
const equipment = equipmentRules(sys);
const lists = sys.lists as { attribute: { values: string[] }; skill: { byAttribute: Record<string, string[]> } };

export const theSystem = {
  id: turnOfTheCentury.system.id,
  name: (turnOfTheCentury.system as { name?: string }).name ?? turnOfTheCentury.system.id,
  /** The attributes, in the system's order. */
  attributes: (): string[] => lists.attribute.values,
  /** The skills, by the attribute (or attributes) they use. */
  skillsByAttribute: (): Record<string, string[]> => lists.skill.byAttribute,
  /** A check's bonus: `skill:<name>` the best of its attributes' modifiers, `attribute:<name>` that one's; other checks none. */
  checkBonus(scores: Record<string, number>, roll: string): number {
    const [kind, name] = roll.split(":") as [string, string];
    const c = being(scores);
    if (kind === "skill") return sys.formula("skillMod")(c, name);
    if (kind === "attribute") return sys.formula("attrMod")(c, name);
    return 0;
  },
  /** A health roll (the system's `health` roll type): each die as it lands, the number added, the total. */
  rollHealth: (dice: string) => sys.rollType("health", dice),
  /** Health dice already rolled, read again: their total. */
  healthTotal: (dice: string, rolls: number[]) => sys.rollType("health", dice, rolls).total,
  /** What a health change leaves, from the system's rules; a reason when it can't be made. */
  changeHealth(h: Health, how: HealthChange, amount: number): { current: number; temporary: number } | string {
    if (how !== "restore" && (!Number.isInteger(amount) || amount < 0)) return "Give a whole number, 0 or more.";
    const target = being({}, { max: h.max, current: h.current, temporary: h.temporary });
    const event = how === "damage" ? { type: "DamageDealt", target, amount, damageType: null }
      : how === "heal" ? { type: "HealingGiven", target, amount }
      : how === "temporary" ? { type: "TemporaryHealthGiven", target, amount }
      : { type: "HealthRestored", target };
    const changed = sys.handle(event).events.find((e) => e.type === "HealthChanged");
    if (!changed) throw new Error(`The system answered a health change (${how}) with no new health.`);
    return { current: changed.current as number, temporary: changed.temporary as number };
  },
  /** SYS2b: why an item can't go to a place in someone's gear, in the system's words, or null when it can. */
  whyNot: equipment.whyNot,
  /** SYS2b: the system's equipment rules, as gearProblems takes them. */
  gearRules: (): GearRules => equipment,
  /** SYS3: a creature's speeds in ft/s, from its movement (none set: the system's defaults). */
  speeds: (movement: unknown): { walking: number; running: number; swimming: number } => ({
    walking: sys.formula("speedOf")(movement ?? null, "walking"), running: sys.formula("speedOf")(movement ?? null, "running"), swimming: sys.formula("speedOf")(movement ?? null, "swimming"),
  }),
  /** SYS3: how fast a walk plays out, in ft/s (never 0). */
  walkingPace: (movement: unknown): number => sys.formula("walkingPace")(movement ?? null),
  /** SYS3: whether terrain with these traits blocks a walker with these speeds. */
  blocksWalking: (traits: string[] | undefined, speeds: Record<string, number>): boolean => sys.formula("blocksWalking")(traits ?? [], speeds),
  /** SYS3: whether a trigger or hazard holds a walk for the GM, and whether it goes off only once. */
  zoneStops: (kind: "trigger" | "hazard", zone: unknown): boolean => sys.formula("zoneStops")(kind, zone),
  zoneOnce: (kind: "trigger" | "hazard", zone: unknown): boolean => sys.formula("zoneOnce")(kind, zone),
  /** SYS3: the system's walking refusals. */
  walkWords: () => (turnOfTheCentury.moving as { words: { cantMove: string; cantRun: string } }).words,
  /** At 0 health a character is down (the system's isDown). */
  isDown: (h: Health): boolean => sys.formula("isDown")(being({}, h)),
};

/** SYS2: what the screens need of the system: its name, attributes and skills (the editors' lists), and its bundle, so the gear panel runs the same equipment rules at once (SYS2b). */
@Controller("system")
export class SystemController {
  @Get()
  summary(): SystemSummary {
    return { id: theSystem.id, name: theSystem.name, attributes: theSystem.attributes(), skillsByAttribute: theSystem.skillsByAttribute(), bundle: turnOfTheCentury };
  }
}
