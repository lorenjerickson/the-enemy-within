import { z } from "zod";
import { RunState } from "./g4.ts";
import { Character } from "./f3a.ts";
import { Gear } from "./f3b.ts";
import { Item } from "./g3.ts";

/**
 * F3c1's contracts: a campaign's players (docs/spec/f3-tasks.md, F3c). The GM invites someone to a campaign by email
 * (their account is made as a player if they have none); the player sees the campaigns they're invited to, across
 * worlds, and joins. Making their character comes with F3c2.
 */

const Id = z.uuid();
const When = z.iso.datetime({ offset: true });

/** Waiting: invited, not joined yet. Joined: they accepted. Withdrawn: the GM took the invitation back. */
export const PlayerStatus = z.enum(["waiting", "joined", "withdrawn"]);
export type PlayerStatus = z.infer<typeof PlayerStatus>;

/** One of a campaign's players, as its GM sees them. */
export const CampaignPlayer = z.object({
  userId: Id,
  email: z.string(),
  name: z.string().nullable(),
  status: PlayerStatus,
  invitedAt: When,
  joinedAt: When.nullable(),
  /** The campaign's Join page, for the GM to share by hand if the email didn't arrive. */
  link: z.string(),
  /** F3c2: their character's name once they've made it. */
  characterName: z.string().nullable().default(null),
  /** C1c: their character here, and whether the GM approved it (a player's change waits for the GM again). */
  characterId: Id.nullable().default(null),
  approved: z.boolean().default(false),
});
export type CampaignPlayer = z.infer<typeof CampaignPlayer>;

/** What inviting answers: the player, and whether the invitation email went out. */
export const InvitedPlayer = z.object({ player: CampaignPlayer, sent: z.boolean() });
export type InvitedPlayer = z.infer<typeof InvitedPlayer>;

export const CampaignPlayers = z.object({ players: z.array(CampaignPlayer) });
export type CampaignPlayers = z.infer<typeof CampaignPlayers>;

/** The GM invites someone to the campaign by email, with their name if the account is new. */
/** F6a1b: optionally to play in one of the campaign's runs, and how their character comes (Loren, 2026-12-16). */
export const CharacterMode = z.enum(["existing", "new", "either"]);
export type CharacterMode = z.infer<typeof CharacterMode>;
export const InvitePlayer = z.object({
  email: z.email().max(320), name: z.string().trim().min(1).max(120).optional(),
  run: z.object({ id: z.string(), mode: CharacterMode }).optional(),
});
export type InvitePlayer = z.infer<typeof InvitePlayer>;

/** A campaign the signed-in person is invited to or has joined (their home page and the Join page). */
export const MyCampaign = z.object({
  worldId: Id,
  worldName: z.string(),
  campaignId: Id,
  campaignName: z.string(),
  gmName: z.string().nullable(),
  status: PlayerStatus.exclude(["withdrawn"]),
  invitedAt: When,
  joinedAt: When.nullable(),
});
export type MyCampaign = z.infer<typeof MyCampaign>;

export const MyCampaigns = z.object({ campaigns: z.array(MyCampaign) });
export type MyCampaigns = z.infer<typeof MyCampaigns>;

// ── F3c2a: making a player's character ──

/** A creature a player can start as (marked "Players can start as this" in the world). */
export const PlayableCreature = z.object({
  id: Id, name: z.string(), card: z.string(), description: z.string(), health: z.string(),
  image: Id.nullable(), tokenOverhead: Id.nullable(), tokenSide: Id.nullable(),
});
export type PlayableCreature = z.infer<typeof PlayableCreature>;

/** A profession, with the rank a new character starts at and the items that rank starts with. */
export const StartingProfession = z.object({
  id: Id, name: z.string(), description: z.string(),
  firstRank: z.object({ id: Id, name: z.string(), startsWith: z.array(z.string()) }).nullable(),
});
export type StartingProfession = z.infer<typeof StartingProfession>;

/** What a joined player chooses from: the playable creatures, the professions, and the world's images for artwork. */
export const MakeOptions = z.object({
  campaignName: z.string(),
  creatures: z.array(PlayableCreature),
  professions: z.array(StartingProfession),
  images: z.array(z.object({ id: Id, name: z.string(), url: z.string().nullable() })),
  /** Whether the system rolls health at all. */
  rollsHealth: z.boolean().default(true),
});
export type MakeOptions = z.infer<typeof MakeOptions>;

/** The player's health roll: the creature's dice, each die as it landed, and the total kept (never below 1). */
export const HealthRoll = z.object({ dice: z.string(), rolls: z.array(z.number().int()), total: z.number().int().min(1) });
export type HealthRoll = z.infer<typeof HealthRoll>;

/** Pressing Roll: for the creature they've chosen. */
export const RollHealth = z.object({ creature: Id });
export type RollHealth = z.infer<typeof RollHealth>;

/** Making the character: what the player chooses (everything else reads from the creature). */
export const MakeCharacter = z.object({
  name: z.string().trim().min(1).max(120),
  creature: Id,
  profession: Id.nullable(),
  description: z.string().max(4000),
  background: z.string().max(4000),
  image: Id.nullable(), tokenOverhead: Id.nullable(), tokenSide: Id.nullable(),
});
export type MakeCharacter = z.infer<typeof MakeCharacter>;

/** The player's own place: their health roll once made, and their character once made (with its sheet). */
/** F3c2b: a line of the character's short history ("Joined Undercity"), with when. */
export const HistoryEntry = z.object({ at: z.string().datetime(), text: z.string() });
export type HistoryEntry = z.infer<typeof HistoryEntry>;

export const MyCharacter = z.object({
  health: HealthRoll.nullable(), character: Character.nullable(),
  /** F3c2b: the campaign's items, for the Gear panel. */
  items: z.array(Item).default([]),
  /** F3c2b: the short history, oldest first. */
  history: z.array(HistoryEntry).default([]),
  /** The Tavern stash: what they've taken out of their character's gear, to put back from the Gear panel. */
  stash: z.array(z.object({ item: Id, name: z.string(), count: z.number().int() })).default([]),
  /** C1c: whether the GM approved it; only an approved character is admitted to a run. */
  approved: z.boolean().default(false),
});
export type MyCharacter = z.infer<typeof MyCharacter>;

/**
 * F3c2b: what a player changes on their own character (PATCH with If-Match): its name, description, background,
 * portrait and tokens (null gives back the creature's), and its gear (null gives back the creature's equipment).
 * Creature, profession, rank and health stay as made: the GM changes those from the campaign.
 */
export const ChangeMyCharacter = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(4000).nullable().optional(),
  background: z.string().max(4000).nullable().optional(),
  image: Id.nullable().optional(), tokenOverhead: Id.nullable().optional(), tokenSide: Id.nullable().optional(),
  gear: Gear.nullable().optional(),
  /** Throws away from the Tavern stash: item → how many. */
  drop: z.record(Id, z.number().int().min(1)).optional(),
});
export type ChangeMyCharacter = z.infer<typeof ChangeMyCharacter>;

/** F6a1: a campaign's runs as a player sees them: which one their character is in (one at a time). */
/** F6a1b: the run their character is in (mine), and the run they're invited to play in (invited, with how it comes). */
export const MyRun = z.object({ id: z.string(), name: z.string(), status: z.enum(["set-up", "playing", "ended"]), mine: z.boolean(), invited: CharacterMode.nullable() });
export type MyRun = z.infer<typeof MyRun>;
export const MyRuns = z.object({ runs: z.array(MyRun), character: z.object({ id: z.string(), name: z.string() }).nullable() });
export type MyRuns = z.infer<typeof MyRuns>;
/** F6a1: the players whose characters are in a run, first joined first (for its GM and its players). */
export const PartyMember = z.object({ userId: z.string(), player: z.string(), character: z.object({ id: z.string(), name: z.string() }), joinedAt: z.string() });
export type PartyMember = z.infer<typeof PartyMember>;
export const Party = z.object({
  members: z.array(PartyMember), /** F6a2 */ lobby: RunState.shape.lobby,
  /** F6P1: the players present now (their lobby or play page open; not those the GM kept out), by user id. */
  present: z.array(z.string()),
});
export type Party = z.infer<typeof Party>;

/** F6a1a: the player's Tavern: each of their characters, in every world, with the run it's taking part in, if any. */
export const TavernEntry = z.object({
  id: z.string(), name: z.string(), worldId: z.string(), worldName: z.string(),
  run: z.object({ id: z.string(), name: z.string(), campaignId: z.string() }).nullable(),
  campaigns: z.array(z.object({ id: z.string(), name: z.string() })),
});
export type TavernEntry = z.infer<typeof TavernEntry>;
export const MyTavern = z.object({ characters: z.array(TavernEntry) });
/**
 * F6P1 (the old app's join prompt): each run a player's character is in whose session is open or under way, earliest
 * opened first: the run, the character, the session's number, whether it has begun, and whether they're present or the
 * GM kept them out.
 */
export const MySession = z.object({
  worldId: z.string(), campaignId: z.string(), runId: z.string(), runName: z.string(), character: z.string(),
  session: z.number(), began: z.boolean(), present: z.boolean(), keptOut: z.boolean(),
});
export type MySession = z.infer<typeof MySession>;
export const MySessions = z.object({ sessions: z.array(MySession) });
export type MySessions = z.infer<typeof MySessions>;
export type MyTavern = z.infer<typeof MyTavern>;

/**
 * F6a1b: the player's Tavern characters in this world they can bring into a campaign (decision 6): its loadout here
 * (back), or what it keeps here (its creature and profession only if this campaign has them; null to choose again).
 */
export const Bringable = z.object({
  characters: z.array(z.object({ id: z.string(), name: z.string(), back: z.boolean(), creature: z.string().nullable(), profession: z.string().nullable() })),
});
export type Bringable = z.infer<typeof Bringable>;
export const BringCharacter = z.object({ character: Id, creature: Id, profession: Id.nullable() });
export type BringCharacter = z.infer<typeof BringCharacter>;

/** F6a1b: an invitation to watch a run, by email (the account is made if it's new). */
export const InviteWatcher = z.object({ email: z.email().max(320), name: z.string().trim().min(1).max(120).optional() });
export type InviteWatcher = z.infer<typeof InviteWatcher>;

/** F6a2: the GM plays for an absent player this session, or keeps them out; null undoes it. */
export const SetAttendance = z.object({ how: z.enum(["played-for", "kept-out"]).nullable() });
export type SetAttendance = z.infer<typeof SetAttendance>;
