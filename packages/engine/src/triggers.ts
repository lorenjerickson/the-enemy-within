/**
 * Map triggers: zones the GM places (Triggers layer), always hidden from players, that make things happen when someone
 * comes into one, starts a round in one or ends a move in one (the same zones and choices as traps; see
 * lib/traps.ts): open or lock a door, switch a light or map effect, reveal a secret or a discovery, set off a trap,
 * stop the mover, or run a script. Outside rounds they act at once; in a round they're noted the second they fire and
 * act once the round is resolved (only stopping the mover is immediate).
 */
import type { AreaFires } from "./aoe.ts";
import { canSpring, distanceToTrap, type TrapArea, type TrapOften, type TrapWho } from "./traps.ts";
import type { Allegiance } from "./sides.ts";

export type TriggerOutcome =
  | { kind: "door"; door: number; to: "open" | "close" | "lock" | "unlock" }
  | { kind: "light"; light: number; on: boolean }
  | { kind: "vfx"; vfx: number; on: boolean } // a placed VFX (rain, fog…)
  | { kind: "secret"; secret: number } // revealed to the players
  | { kind: "discovery"; discovery: number } // into the party's journals
  | { kind: "hazard"; hazard: number; to: "activate" | "deactivate" } // a hazard: activated (switched on if off; a dormant one goes off, an active one catches whoever is in it) or deactivated
  | { kind: "stop" } // stops whoever set it off where they are
  | { kind: "script"; script: string }; // a game script, run on this level

export interface MapTrigger {
  id: number;
  name: string;
  area: TrapArea;
  firesWhen: AreaFires[];
  who: TrapWho;
  often: TrapOften;
  outcomes: TriggerOutcome[];
  firedFor: number[]; // tokens it has fired for
  interact?: boolean; // also fires when someone within reach Interacts with it (a lever, a switch, an object: by its name)
  visibility?: "gm" | "hidden" | "shown"; // players: never see it (default); see it once found (a Search beating findDc, setting it off); always
  findDc?: number;
  found?: boolean;
}

/** Whether players see a trigger on the map (a found pressure plate, a lever in plain sight). */
export const triggerSeen = (t: Pick<MapTrigger, "visibility" | "found">) => t.visibility === "shown" || (t.visibility === "hidden" && !!t.found);

export const OUTCOME_KINDS: [TriggerOutcome["kind"], string][] = [
  ["door", "a door"], ["light", "a light"], ["vfx", "a VFX"], ["secret", "reveal a secret"], ["discovery", "reveal a discovery"],
  ["hazard", "a hazard"], ["stop", "stop them"], ["script", "run a script"],
];

/** "opens Cellar door", "turns Lamp off", "sets off Spike pit"… (`name` names the thing by id). */
export function describeOutcome(o: TriggerOutcome, name: (kind: TriggerOutcome["kind"], id: number) => string = (_, id) => `#${id}`): string {
  switch (o.kind) {
    case "door": return `${o.to === "close" ? "closes" : `${o.to}s`} ${name("door", o.door)}`;
    case "light": return `turns ${name("light", o.light)} ${o.on ? "on" : "off"}`;
    case "vfx": return `turns ${name("vfx", o.vfx)} ${o.on ? "on" : "off"}`;
    case "secret": return `reveals ${name("secret", o.secret)}`;
    case "discovery": return `reveals ${name("discovery", o.discovery)}`;
    case "hazard": return o.to === "activate" ? `sets off ${name("hazard", o.hazard)}` : `turns ${name("hazard", o.hazard)} off`; // words until the M-D Wording step
    case "stop": return "stops them";
    case "script": return "runs a script";
  }
}

/** Interactable triggers (levers, switches, objects) a token at `at` (its centre) can reach and set off: by name. */
export function interactablesNear(triggers: MapTrigger[], tokenId: number, side: Allegiance, at: { x: number; y: number }, reach: number): { id: number; name: string }[] {
  return triggers.filter((t) => t.interact && canSpring({ ...t, sprung: t.firedFor }, tokenId, side) && distanceToTrap(t.area, at) <= reach).map((t) => ({ id: t.id, name: t.name }));
}

/** A trigger as the zone checks (shared with hazards, which keep their names until M-E) take it, carrying the trigger. */
export const asZone = (t: MapTrigger) => ({ area: t.area, springs: t.firesWhen, who: t.who, often: t.often, sprung: t.firedFor, trigger: t });
