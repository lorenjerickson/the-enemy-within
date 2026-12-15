import type { HealthChange, RunEvent } from "./run.ts";

/** F3d2: a character's health in a run, from the run's events (decisions 9 and 10). */
export type RunHealth = { dice: string; rolls: number[]; plus: number; max: number; current: number; temporary: number };

/** Each character's health in the run, folded from its events in order; one not yet rolled isn't there. */
export function healthIn(events: Iterable<RunEvent>): Map<string, RunHealth> {
  const out = new Map<string, RunHealth>();
  for (const e of events) {
    if (e.type === "CharacterHealthRolled") out.set(e.id, { dice: e.dice, rolls: e.rolls, plus: e.plus, max: e.max, current: e.max, temporary: 0 });
    else if (e.type === "CharacterHealthSet") {
      const h = out.get(e.id);
      if (h) out.set(e.id, { ...h, current: e.current, temporary: e.temporary });
    }
  }
  return out;
}

/**
 * What a change leaves: damage takes temporary health first and never goes below 0; healing goes up to the maximum;
 * temporary health is set (it doesn't stack); restoring brings current health back to the maximum. A reason when it can't.
 */
export function changeHealth(h: RunHealth, how: HealthChange, amount: number): { current: number; temporary: number } | string {
  if (how !== "restore" && (!Number.isInteger(amount) || amount < 0)) return "Give a whole number, 0 or more.";
  switch (how) {
    case "damage": {
      const fromTemporary = Math.min(h.temporary, amount);
      return { temporary: h.temporary - fromTemporary, current: Math.max(0, h.current - (amount - fromTemporary)) };
    }
    case "heal": return { temporary: h.temporary, current: Math.min(h.max, h.current + amount) };
    case "temporary": return { temporary: amount, current: h.current };
    case "restore": return { temporary: h.temporary, current: h.max };
  }
}

/** At 0 health a character is down. */
export const isDown = (h: RunHealth) => h.current <= 0;
