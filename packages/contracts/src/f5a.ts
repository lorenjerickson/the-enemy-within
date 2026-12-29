import { z } from "zod";
import { Origin, Revision } from "./base.ts";
import { Spot } from "./f4b.ts";
import { Grant, Path } from "./f5c.ts";

/**
 * F5a's contracts: discoveries (docs/spec/f5-tasks.md, docs/spec/discoveries.md DR1–DR21), made in a world, a campaign
 * or a run, and a discovery's spot on a level. A discovery has a name, the players' text and the GM's (kept from
 * players), and what it's attached to: anything in its scope (DR13), each a link. Zod only.
 */

const Id = z.uuid();

/** What a discovery can be attached to (DR13: "almost anything"), and how each is called on screen. */
export const ATTACHABLE = [
  "item", "creature", "character", "location", "level", "structure", "control", "trigger", "hazard", "placement",
  "terrain", "note", "sound", "light", "map_effect", "discovery", "objective", "thing",
] as const;
export const Attachable = z.enum(ATTACHABLE);
export type Attachable = z.infer<typeof Attachable>;
export const ATTACHABLE_LABELS: Record<Attachable, string> = {
  item: "Item", creature: "Creature", character: "Character", location: "Location", level: "Level",
  structure: "Wall, door or window", control: "Thing on the map", trigger: "Trigger", hazard: "Hazard",
  placement: "Placement", terrain: "Terrain area", note: "Note", sound: "Sound", light: "Light",
  map_effect: "Map effect", discovery: "Another discovery", objective: "Objective",
  thing: "In World's lists",
};

/** One thing a discovery is attached to. */
export const AttachedTo = z.object({ kind: Attachable, id: Id });
export type AttachedTo = z.infer<typeof AttachedTo>;

export const DiscoveryFields = z.object({
  name: z.string().trim().min(1).max(120),
  /** What players read once they know it (DR3). */
  text: z.string().max(20_000),
  /** What only the GM reads (DR3); never sent to a player. */
  gmText: z.string().max(20_000),
  /** What it's attached to, in order (DR13). */
  on: z.array(AttachedTo).max(50),
  /** F5c: what it gives when revealed, in order (DR6). */
  grants: z.array(Grant).max(40),
  /** F5d: the ways it's revealed besides the GM's hand, each automatic or behind a check. */
  paths: z.array(Path).max(40),
});
export type DiscoveryFields = z.infer<typeof DiscoveryFields>;

/** One thing it's attached to, as read back: its kind, name, and where it is (a part's level). */
export const AttachedName = z.object({ kind: Attachable, id: Id, name: z.string(), where: z.string().nullable() });
export type AttachedName = z.infer<typeof AttachedName>;

/** A discovery as the API answers it; `spot` is the level it's placed on, if it is (Q18). */
export const Discovery = z.object({
  id: Id, fields: DiscoveryFields, revision: Revision, origin: Origin,
  on: z.array(AttachedName),
  spot: z.object({ id: Id, level: Id, levelName: z.string() }).nullable(),
  /** F5c: the names of what its grants point at, by id; and the objectives it completes (set on them, F5b). */
  names: z.record(z.string(), z.string()),
  completes: z.array(z.object({ id: Id, name: z.string() })),
  /** F5d: the map triggers whose "Reveal a discovery" step reveals it (set on the trigger). */
  triggers: z.array(z.object({ id: Id, name: z.string(), level: Id })),
});
export type Discovery = z.infer<typeof Discovery>;

export const CreateDiscovery = z.object({ fields: DiscoveryFields.partial({ text: true, gmText: true, on: true, grants: true, paths: true }) });
export type CreateDiscovery = z.infer<typeof CreateDiscovery>;
export const ChangeDiscovery = z.object({ fields: DiscoveryFields.partial() });
export type ChangeDiscovery = z.infer<typeof ChangeDiscovery>;
export const DISCOVERY_DEFAULTS = { text: "", gmText: "", on: [], grants: [], paths: [] } as const;

/** What can be attached, of one kind, in this scope: for `discoveries/attachable?kind=`. */
export const AttachableThing = z.object({ kind: Attachable, id: Id, name: z.string(), where: z.string().nullable() });
export type AttachableThing = z.infer<typeof AttachableThing>;

/** A discovery's spot on a level (DR9, Q18): one per discovery, in feet like F4's parts. */
export const DiscoverySpotFields = z.object({ level: Id, at: Spot, discovery: Id });
export type DiscoverySpotFields = z.infer<typeof DiscoverySpotFields>;
export const DiscoverySpot = z.object({ id: Id, fields: DiscoverySpotFields, revision: Revision, origin: Origin, of: z.string().nullable() });
export type DiscoverySpot = z.infer<typeof DiscoverySpot>;
export const CreateDiscoverySpot = z.object({ fields: DiscoverySpotFields });
export const ChangeDiscoverySpot = z.object({ fields: DiscoverySpotFields.pick({ at: true }).partial() });
