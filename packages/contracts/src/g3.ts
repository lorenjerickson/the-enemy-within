import { z } from "zod";
import { Origin, Revision } from "./base.ts";
import { ItemGear } from "./f2c.ts";

export { Origin, Revision };

/**
 * G3's API contracts (G0e API-9, API-10, API-15's authoring views, API-17's drafts rooms), proved on items. Each kind
 * gets its own typed calls (`/items`, later `/creatures`…) rather than API-9's one `/artifacts?kind=`, so every call
 * is typed by what it authors (G1's typed-by-kind authoring). Zod only.
 */
const Id = z.uuid();
const When = z.iso.datetime();
export const IF_MATCH = "if-match";

/** Today's item types (the frozen app's catalogue). */
export const ItemType = z.enum(["consumable", "armor", "weapon", "ingredient", "tool", "utility", "container"]);
export type ItemType = z.infer<typeof ItemType>;

/** How hard an item is to come by, and how well it's made (item 25; scales from G0d, Loren 2026-12-10). */
export const Rarity = z.enum(["mundane", "uncommon", "rare", "legendary", "unique"]);
export type Rarity = z.infer<typeof Rarity>;
export const Quality = z.enum(["crude", "common", "fine", "exquisite", "masterwork"]);
export type Quality = z.infer<typeof Quality>;

/** An item's own fields in G3 (Loren, 2026-12-11: its effects and actions come with F2). */
export const ItemFields = z.object({
  name: z.string().trim().min(1).max(120),
  type: ItemType,
  description: z.string().max(4000),
  /** A media asset of the world's (G6), or none. */
  image: Id.nullable(),
  /** F5c (decision 11): the discovery that reveals its effects to a character; until then their sheet hides them. */
  effectsRevealedBy: Id.nullable().optional(),
  weight: z.number().nonnegative().optional(),
  /** In the campaign's currency, smallest unit. */
  value: z.number().int().nonnegative(),
  rarity: Rarity,
  quality: Quality,
  /** F2c: the rest of the item, and its effect and action copies; absent on items saved before. */
  ...ItemGear.partial().shape,
});
export type ItemFields = z.infer<typeof ItemFields>;


/** An item as a screen shows it, folded through the scope's layers (API-15). */
export const Item = z.object({ id: Id, fields: ItemFields, revision: Revision, origin: Origin, /** F2c: what it does, one line */ card: z.string().optional() });
export type Item = z.infer<typeof Item>;

/** POST …/items. */
export const CreateItem = z.object({ fields: ItemFields });
export type CreateItem = z.infer<typeof CreateItem>;
/** PATCH …/items/:id with `If-Match: <revision>`: only the fields given change. A stale revision is `conflict`. */
export const ChangeItem = z.object({ fields: ItemFields.partial() });
export type ChangeItem = z.infer<typeof ChangeItem>;

/** A published version of a world (API-10). */
export const Version = z.object({ id: Id, number: z.number().int().positive(), publishedAt: When, /** F1 */ note: z.string().nullable() });
export type Version = z.infer<typeof Version>;

/** A campaign's card (Loren, 2026-12-11): its pin and whether a newer version exists. The image comes with F4. */
export const CampaignCard = z.object({
  id: Id,
  name: z.string(),
  pinnedVersion: z.number().int().positive().nullable(),
  latestVersion: z.number().int().positive().nullable(),
});
export type CampaignCard = z.infer<typeof CampaignCard>;
export const CreateCampaign = z.object({ name: z.string().trim().min(1).max(120) });
export type CreateCampaign = z.infer<typeof CreateCampaign>;

// ── identity ──

/** The kinds the API authors so far; each Tier 2 slice adds its own. */
export const Kind = z.enum(["item", "effect", "action", "creature", "profession", "rank", "script", "character", "location", "level", "structure", "tile", "light", "map_effect", "sound", "note", "control", "placement", "party_start", "terrain", "hazard", "trigger", "discovery", "discovery_placement", "objective", "thing"]);
export type Kind = z.infer<typeof Kind>;
/** Where an artifact is seen from: a world's draft, or a campaign's (its layer over its pinned world version). */
export const ScopeRef = z.object({ worldId: Id, campaignId: Id.nullable(), /** F3d1: a run of the campaign (its characters) */ runId: Id.nullable().optional() });
export type ScopeRef = z.infer<typeof ScopeRef>;
/**
 * An artifact's identity pinned to what was seen (Loren, 2026-12-11): which artifact, in which scope, at which
 * revision. The one shape for "this thing as I saw it": updates, conflicts, history and links reuse it.
 */
export const ArtifactRef = z.object({ scope: ScopeRef, kind: Kind, id: Id, revision: Revision });
export type ArtifactRef = z.infer<typeof ArtifactRef>;

// ── the socket (API-17): drafts rooms, for the GM who owns the world or campaign (Loren, 2026-12-11) ──

/** `drafts.join`: the client names the world, and the campaign for its room; the answer is joined or refused. */
export const DraftsJoin = ScopeRef;
export type DraftsJoin = z.infer<typeof DraftsJoin>;
export const DraftsJoined = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), error: z.enum(["not-found", "forbidden", "unauthenticated"]) }),
]);
export type DraftsJoined = z.infer<typeof DraftsJoined>;
/** `drafts.changed`: something in the room's drafts changed; the screen refetches what it shows. */
export const DraftsChanged = z.object({ ref: ArtifactRef, removed: z.boolean() });
export type DraftsChanged = z.infer<typeof DraftsChanged>;
export const SOCKET_EVENTS = { join: "drafts.join", changed: "drafts.changed" } as const;

const items = (base: string) => ({
  list: { method: "GET", path: `${base}/items`, body: null, answer: z.array(Item) },
  get: { method: "GET", path: `${base}/items/:id`, body: null, answer: Item },
  create: { method: "POST", path: `${base}/items`, body: CreateItem, answer: Item },
  change: { method: "PATCH", path: `${base}/items/:id`, body: ChangeItem, answer: Item },
  remove: { method: "DELETE", path: `${base}/items/:id`, body: null, answer: null },
});

/** Every G3 call. Changes need the world's or campaign's owning GM and are refused while acting as a character. */
export const G3_ROUTES = {
  worldItems: items("/worlds/:w"),
  campaignItems: {
    ...items("/worlds/:w/campaigns/:c"),
    /** Removes the campaign's overlay of a world item: it reads as the world's again. */
    revert: { method: "DELETE", path: "/worlds/:w/campaigns/:c/items/:id/overlay", body: null, answer: Item },
  },
  publish: { method: "POST", path: "/worlds/:w/versions", body: null, answer: Version },
  versions: { method: "GET", path: "/worlds/:w/versions", body: null, answer: z.array(Version) },
  campaigns: { method: "GET", path: "/worlds/:w/campaigns", body: null, answer: z.array(CampaignCard) },
  createCampaign: { method: "POST", path: "/worlds/:w/campaigns", body: CreateCampaign, answer: CampaignCard },
  /** Moves the campaign's pin to the world's latest version (API-10's rebase, without the preview: F1). */
  updateToLatest: { method: "POST", path: "/worlds/:w/campaigns/:c/pin", body: null, answer: CampaignCard },
} as const;
