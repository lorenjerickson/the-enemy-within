import { z } from "zod";

/**
 * Every identity is a UUIDv7 made by the server (G0d D2, check 6 S7): globally unique, never reused, time-ordered.
 * Order is never read from an id: where order matters it's a field of its own.
 */
export const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** Any identity (an artifact's, a version's, a link's…), before it's branded as a particular kind. */
export const Uuid = z.string().regex(UUID_V7, "a UUIDv7");
export type Uuid = z.infer<typeof Uuid>;
const rowId = Uuid;

/**
 * Ids, branded so one kind can't be passed where another is meant (a level id where a token id goes). Grouped by who
 * owns the thing (docs/domain-ownership.md).
 */
// Platform
export const UserId = rowId.brand<"UserId">();
export type UserId = z.infer<typeof UserId>;

// Ownership
export const WorldId = rowId.brand<"WorldId">();
export type WorldId = z.infer<typeof WorldId>;
export const CampaignId = rowId.brand<"CampaignId">();
export type CampaignId = z.infer<typeof CampaignId>;
export const RunId = rowId.brand<"RunId">();
export type RunId = z.infer<typeof RunId>;
export const StoryId = rowId.brand<"StoryId">();
export type StoryId = z.infer<typeof StoryId>;

// World: the catalogue
export const ItemId = rowId.brand<"ItemId">();
export type ItemId = z.infer<typeof ItemId>;
export const CreatureId = rowId.brand<"CreatureId">(); // a creature in the bestiary ("Rat")
export type CreatureId = z.infer<typeof CreatureId>;
export const ActionId = rowId.brand<"ActionId">();
export type ActionId = z.infer<typeof ActionId>;
export const EffectId = rowId.brand<"EffectId">();
export type EffectId = z.infer<typeof EffectId>;
export const ProfessionId = rowId.brand<"ProfessionId">(); // a profession (Law Enforcement)
export type ProfessionId = z.infer<typeof ProfessionId>;
export const RankId = rowId.brand<"RankId">(); // a rank in one (Detective)
export type RankId = z.infer<typeof RankId>;
export const AssetId = rowId.brand<"AssetId">();
export type AssetId = z.infer<typeof AssetId>;
export const ScriptId = rowId.brand<"ScriptId">();
export type ScriptId = z.infer<typeof ScriptId>;

// World: places and maps
export const LocationId = rowId.brand<"LocationId">();
export type LocationId = z.infer<typeof LocationId>;
export const LevelId = rowId.brand<"LevelId">();
export type LevelId = z.infer<typeof LevelId>;
export const StructureId = rowId.brand<"StructureId">(); // a wall, door, window or level link
export type StructureId = z.infer<typeof StructureId>;
export const LightId = rowId.brand<"LightId">();
export type LightId = z.infer<typeof LightId>;
export const MapVfxId = rowId.brand<"MapVfxId">(); // rain, fog, fire on a map
export type MapVfxId = z.infer<typeof MapVfxId>;
export const SecretId = rowId.brand<"SecretId">();
export type SecretId = z.infer<typeof SecretId>;
export const TriggerId = rowId.brand<"TriggerId">(); // a map trigger
export type TriggerId = z.infer<typeof TriggerId>;
export const HazardId = rowId.brand<"HazardId">();
export type HazardId = z.infer<typeof HazardId>;
export const PlacedCreatureId = rowId.brand<"PlacedCreatureId">(); // one creature the GM placed in the world (the rat in the cellar)
export type PlacedCreatureId = z.infer<typeof PlacedCreatureId>;
export const TokenId = rowId.brand<"TokenId">();
export type TokenId = z.infer<typeof TokenId>;

// A player's
export const CharacterId = rowId.brand<"CharacterId">();
export type CharacterId = z.infer<typeof CharacterId>;

// Campaign
export const SessionId = rowId.brand<"SessionId">(); // a game night
export type SessionId = z.infer<typeof SessionId>;

// Story
export const ObjectiveId = rowId.brand<"ObjectiveId">();
export type ObjectiveId = z.infer<typeof ObjectiveId>;
export const DiscoveryId = rowId.brand<"DiscoveryId">();
export type DiscoveryId = z.infer<typeof DiscoveryId>;

// The authoring model (G0d D7–D15)
export const ArtifactId = rowId.brand<"ArtifactId">();
export type ArtifactId = z.infer<typeof ArtifactId>;
export const LayerId = rowId.brand<"LayerId">();
export type LayerId = z.infer<typeof LayerId>;
export const VersionId = rowId.brand<"VersionId">();
export type VersionId = z.infer<typeof VersionId>;
export const LinkId = rowId.brand<"LinkId">();
export type LinkId = z.infer<typeof LinkId>;
export const InvitationId = rowId.brand<"InvitationId">();
export type InvitationId = z.infer<typeof InvitationId>;
