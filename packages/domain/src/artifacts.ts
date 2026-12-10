import { z } from "zod";

/**
 * What an artifact can be (G0d D9, D14: the database keeps the kind as an enum). Every authored thing is an artifact
 * of one of these kinds, with its fields in revisions and its references in links (D14a). Map parts are G0b M38's.
 * A new kind is a decision recorded in the spec, then a migration that adds it to the enum.
 */
export const ARTIFACT_KINDS = [
  // the catalogue (G0b M18–M26)
  "item",
  "creature",
  "effect",
  "action",
  "profession",
  "rank",
  "script",
  "media",
  // characters and relationships (M27, M32)
  "character",
  "faction",
  // maps (M36–M38)
  "location",
  "level",
  "structure",
  "tile",
  "light",
  "map_effect",
  "sound",
  "note",
  "control",
  "placement",
  "trigger",
  "hazard",
  "terrain",
  "party_start",
  "discovery_placement",
  // the story (M42–M48)
  "story",
  "discovery",
  "assertion",
  "objective",
] as const;

export const ArtifactKind = z.enum(ARTIFACT_KINDS);
export type ArtifactKind = z.infer<typeof ArtifactKind>;

/** Kinds that can't be overlaid in a layer above the one that made them (G0b M42, G0d D9). */
export const NOT_OVERLAID: readonly ArtifactKind[] = ["discovery"];

/** Who wrote an artifact or a revision (G0b M3). */
export const AuthorRole = z.enum(["gm", "player"]);
export type AuthorRole = z.infer<typeof AuthorRole>;

/** The three layers an artifact or link can live in (G0b M13). */
export const LayerKind = z.enum(["world", "campaign", "run"]);
export type LayerKind = z.infer<typeof LayerKind>;

/** An account's roles (G0b M1). */
export const AccountRole = z.enum(["player", "gm", "admin", "spectator"]);
export type AccountRole = z.infer<typeof AccountRole>;

/** A run's status (G0b M9, M11). */
export const RunStatus = z.enum(["set-up", "playing", "ended"]);
export type RunStatus = z.infer<typeof RunStatus>;
