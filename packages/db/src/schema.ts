/**
 * The new solution's schema (G0d), in Drizzle (D5). Tables, keys and indexes are here; what Drizzle can't express
 * (constraint triggers, row-level security, grants, player-facing views) is plain SQL in the migrations (D5, D23).
 *
 * Conventions (D2–D4): identities are UUIDv7 made by the server, never by the database; snake_case, singular names;
 * times are timestamptz; game time is bigint seconds; every table holding a world's data has world_id first in its
 * primary key, and every reference between such tables includes world_id, so a row can't point into another world.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  foreignKey,
  index,
  integer,
  json,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { ARTIFACT_KINDS, AccountRole, AuthorRole, LayerKind, RunStatus } from "@wanderlust/domain";

const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const accountRole = pgEnum("account_role", AccountRole.options as [string, ...string[]]);
export const authorRole = pgEnum("author_role", AuthorRole.options as [string, ...string[]]);
export const layerKind = pgEnum("layer_kind", LayerKind.options as [string, ...string[]]);
export const runStatus = pgEnum("run_status", RunStatus.options as [string, ...string[]]);
export const artifactKind = pgEnum("artifact_kind", ARTIFACT_KINDS);

// ── People (D7): not in a world ──────────────────────────────────────────────────────────────────────────────────

export const appUser = pgTable(
  "app_user",
  {
    id: uuid("id").primaryKey(),
    email: text("email").notNull(),
    name: text("name"), // a display name (G2); the email stands in while it is null
    auth0Subject: text("auth0_subject").unique(),
    createdAt: created(),
    removedAt: timestamp("removed_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("app_user_email_key").on(sql`lower(${t.email})`)],
);

export const userRole = pgTable(
  "user_role",
  {
    userId: uuid("user_id").notNull().references(() => appUser.id),
    role: accountRole("role").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.role] })],
);

export const invitation = pgTable("invitation", {
  id: uuid("id").primaryKey(),
  email: text("email").notNull(),
  roles: accountRole("roles").array().notNull(),
  invitedBy: uuid("invited_by").notNull().references(() => appUser.id),
  userId: uuid("user_id").notNull().references(() => appUser.id), // made in the same transaction (D7)
  createdAt: created(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
});

// ── V1: system designers' own systems ──────────────────────────────────────────

/** V1: a system a designer made, as its whole bundle; only its owner sees it until sharing (V8). */
export const designedSystem = pgTable("designed_system", {
  id: text("id").primaryKey(),
  ownerUserId: uuid("owner_user_id").notNull().references(() => appUser.id),
  name: text("name").notNull(),
  /** json, not jsonb: a bundle's key order is meaningful (a rule's `let` steps run in order). */
  bundle: json("bundle").notNull(),
  /** The system it was started from (id and name), shown only. */
  startedFrom: jsonb("started_from"),
  revision: integer("revision").notNull(),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Worlds, campaigns, runs, layers (D7, D8) ─────────────────────────────────────────────────────────────────────

export const world = pgTable("world", {
  id: uuid("id").primaryKey(), // world_id = id for its own row
  gmUserId: uuid("gm_user_id").notNull().references(() => appUser.id),
  name: text("name").notNull(),
  namingTheme: text("naming_theme"),
  /** W1 (GP1): the system the world is played on (a shared system's id). Worlds made before W1 are on Turn of the Century. */
  systemId: text("system_id").notNull(),
  /** F2a: when the world was given the starter library of effects (null: not yet). */
  starterEffectsAt: timestamp("starter_effects_at", { withTimezone: true }),
  createdAt: created(),
});

export const layer = pgTable(
  "layer",
  {
    worldId: uuid("world_id").notNull().references(() => world.id),
    id: uuid("id").notNull(),
    kind: layerKind("kind").notNull(),
    scopeId: uuid("scope_id").notNull(), // the world's, campaign's or run's id
    parentLayerId: uuid("parent_layer_id"),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.id] }),
    unique("layer_scope_key").on(t.worldId, t.kind, t.scopeId),
    foreignKey({ columns: [t.worldId, t.parentLayerId], foreignColumns: [t.worldId, t.id] }),
  ],
);

export const version = pgTable(
  "version",
  {
    worldId: uuid("world_id").notNull().references(() => world.id),
    id: uuid("id").notNull(),
    layerId: uuid("layer_id").notNull(),
    number: integer("number").notNull(),
    baseVersionId: uuid("base_version_id"), // a campaign version's world pin
    publishedBy: uuid("published_by").notNull().references(() => appUser.id),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    note: text("note"), // F1: the publisher's note, optional
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.id] }),
    unique("version_number_key").on(t.worldId, t.layerId, t.number),
    foreignKey({ columns: [t.worldId, t.layerId], foreignColumns: [layer.worldId, layer.id] }),
    foreignKey({ columns: [t.worldId, t.baseVersionId], foreignColumns: [t.worldId, t.id] }),
  ],
);

export const campaign = pgTable(
  "campaign",
  {
    worldId: uuid("world_id").notNull().references(() => world.id),
    id: uuid("id").notNull(),
    name: text("name").notNull(),
    pinnedWorldVersionId: uuid("pinned_world_version_id"), // a version of the world's layer (trigger, D10)
    createdAt: created(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.id] }),
    foreignKey({ columns: [t.worldId, t.pinnedWorldVersionId], foreignColumns: [version.worldId, version.id] }),
  ],
);

export const run = pgTable(
  "run",
  {
    worldId: uuid("world_id").notNull().references(() => world.id),
    id: uuid("id").notNull(),
    campaignId: uuid("campaign_id").notNull(),
    name: text("name").notNull(),
    status: runStatus("status").notNull().default("set-up"),
    endedHow: text("ended_how"),
    pinnedCampaignVersionId: uuid("pinned_campaign_version_id"), // a projection (RunRebased, EV37)
    gameTime: bigint("game_time", { mode: "number" }).notNull().default(0), // seconds; a projection (ClockAdvanced)
    createdAt: created(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.id] }),
    foreignKey({ columns: [t.worldId, t.campaignId], foreignColumns: [campaign.worldId, campaign.id] }),
    foreignKey({ columns: [t.worldId, t.pinnedCampaignVersionId], foreignColumns: [version.worldId, version.id] }),
  ],
);

export const runSpectator = pgTable(
  "run_spectator",
  {
    worldId: uuid("world_id").notNull(),
    runId: uuid("run_id").notNull(),
    userId: uuid("user_id").notNull().references(() => appUser.id),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.runId, t.userId] }),
    foreignKey({ columns: [t.worldId, t.runId], foreignColumns: [run.worldId, run.id] }),
  ],
);

// ── Artifacts, revisions, versions (D9–D11, D14) ─────────────────────────────────────────────────────────────────

export const artifact = pgTable(
  "artifact",
  {
    worldId: uuid("world_id").notNull().references(() => world.id),
    id: uuid("id").notNull(),
    kind: artifactKind("kind").notNull(),
    originLayerId: uuid("origin_layer_id").notNull(),
    authorUserId: uuid("author_user_id").notNull().references(() => appUser.id),
    authorRole: authorRole("author_role").notNull(),
    createdAt: created(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.id] }),
    foreignKey({ columns: [t.worldId, t.originLayerId], foreignColumns: [layer.worldId, layer.id] }),
  ],
);

export const revision = pgTable(
  "revision",
  {
    worldId: uuid("world_id").notNull(),
    artifactId: uuid("artifact_id").notNull(),
    layerId: uuid("layer_id").notNull(),
    number: integer("number").notNull(), // 1, 2, … within the artifact and layer
    fields: jsonb("fields").notNull(), // whole in the origin layer, sparse elsewhere (D9)
    gmFields: jsonb("gm_fields"), // the GM-only facet (M16); never in a player's view (D24)
    shapeVersion: integer("shape_version").notNull(), // D6
    tombstone: boolean("tombstone").notNull().default(false), // D11
    name: text("name").generatedAlwaysAs(sql`fields->>'name'`),
    authorUserId: uuid("author_user_id").notNull().references(() => appUser.id),
    createdAt: created(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.artifactId, t.layerId, t.number] }),
    foreignKey({ columns: [t.worldId, t.artifactId], foreignColumns: [artifact.worldId, artifact.id] }),
    foreignKey({ columns: [t.worldId, t.layerId], foreignColumns: [layer.worldId, layer.id] }),
  ],
);

/**
 * Names that must be unique (D14): kept by a trigger on revision from each artifact's latest revision in its origin
 * layer, so the unique index sees one row per artifact. Scripts are unique case aside within their world (B7);
 * discoveries within their scope, the origin layer (Q15). Renames in an upper layer are checked by the service.
 */
export const artifactName = pgTable(
  "artifact_name",
  {
    worldId: uuid("world_id").notNull(),
    artifactId: uuid("artifact_id").notNull(),
    kind: artifactKind("kind").notNull(),
    scopeId: uuid("scope_id").notNull(), // the world for scripts, the origin layer for discoveries
    nameKey: text("name_key").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.artifactId] }),
    foreignKey({ columns: [t.worldId, t.artifactId], foreignColumns: [artifact.worldId, artifact.id] }),
    uniqueIndex("artifact_name_key").on(t.worldId, t.kind, t.scopeId, t.nameKey),
  ],
);

export const manifestEntry = pgTable(
  "manifest_entry",
  {
    worldId: uuid("world_id").notNull(),
    versionId: uuid("version_id").notNull(),
    artifactId: uuid("artifact_id").notNull(),
    revisionLayerId: uuid("revision_layer_id").notNull(),
    revisionNumber: integer("revision_number").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.versionId, t.artifactId] }),
    foreignKey({ columns: [t.worldId, t.versionId], foreignColumns: [version.worldId, version.id] }),
    foreignKey({
      columns: [t.worldId, t.artifactId, t.revisionLayerId, t.revisionNumber],
      foreignColumns: [revision.worldId, revision.artifactId, revision.layerId, revision.number],
    }),
  ],
);

// ── Links (D15) ──────────────────────────────────────────────────────────────────────────────────────────────────

export const link = pgTable(
  "link",
  {
    worldId: uuid("world_id").notNull(),
    layerId: uuid("layer_id").notNull(),
    id: uuid("id").notNull(),
    fromArtifactId: uuid("from_artifact_id").notNull(),
    kind: text("kind").notNull(),
    toArtifactId: uuid("to_artifact_id").notNull(),
    attrs: jsonb("attrs"),
    gmOnly: boolean("gm_only").notNull().default(false),
    tombstone: boolean("tombstone").notNull().default(false),
    number: integer("number").notNull(), // order among the from artifact's links of this kind (S7: order is a field)
    createdByEvent: jsonb("created_by_event"),
    createdAt: created(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.layerId, t.id] }),
    unique("link_id_key").on(t.worldId, t.id),
    foreignKey({ columns: [t.worldId, t.layerId], foreignColumns: [layer.worldId, layer.id] }),
    foreignKey({ columns: [t.worldId, t.fromArtifactId], foreignColumns: [artifact.worldId, artifact.id] }),
    foreignKey({ columns: [t.worldId, t.toArtifactId], foreignColumns: [artifact.worldId, artifact.id] }),
    index("link_from_idx").on(t.worldId, t.fromArtifactId, t.kind),
    index("link_to_idx").on(t.worldId, t.toArtifactId, t.kind),
  ],
);

export const manifestLink = pgTable(
  "manifest_link",
  {
    worldId: uuid("world_id").notNull(),
    versionId: uuid("version_id").notNull(),
    linkId: uuid("link_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.versionId, t.linkId] }),
    foreignKey({ columns: [t.worldId, t.versionId], foreignColumns: [version.worldId, version.id] }),
    foreignKey({ columns: [t.worldId, t.linkId], foreignColumns: [link.worldId, link.id] }),
  ],
);

// ── The event store (D19–D21) and the run's projection (D22) ─────────────────────────────────────────────────────

/** A run's stream, or (from F3) a character's: positions 1, 2, 3… with no gaps, its last one kept here (EV1–EV3). */
export const stream = pgTable(
  "stream",
  {
    worldId: uuid("world_id").notNull().references(() => world.id),
    id: uuid("id").notNull(),
    kind: text("kind").notNull(), // run | character
    runId: uuid("run_id"),
    characterId: uuid("character_id"),
    lastPosition: integer("last_position").notNull().default(0),
    closed: boolean("closed").notNull().default(false),
    createdAt: created(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.id] }),
    uniqueIndex("stream_run_key").on(t.worldId, t.runId),
    foreignKey({ columns: [t.worldId, t.runId], foreignColumns: [run.worldId, run.id] }),
  ],
);

/** The record (EV11): append-only for the application (D23). */
export const event = pgTable(
  "event",
  {
    worldId: uuid("world_id").notNull(),
    streamId: uuid("stream_id").notNull(),
    position: integer("position").notNull(),
    type: text("type").notNull(),
    typeVersion: integer("type_version").notNull().default(1),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
    gameTime: bigint("game_time", { mode: "number" }).notNull(),
    session: integer("session").notNull().default(0),
    actorId: uuid("actor_id"),
    givenByUserId: uuid("given_by_user_id").references(() => appUser.id),
    idempotencyKey: text("idempotency_key").notNull(),
    /** Which of its decision's events this is (0 for the first): the key is unique on the first (EV9). */
    decisionIndex: integer("decision_index").notNull().default(0),
    correlationId: uuid("correlation_id").notNull(),
    causePosition: integer("cause_position"),
    layerId: uuid("layer_id"),
    payload: jsonb("payload").notNull(),
    gmPayload: jsonb("gm_payload"),
    /** Seen by the GM only (EV12): never in a player's or spectator's reads (D24). */
    gmOnly: boolean("gm_only").notNull().default(false),
    look: jsonb("look"),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.streamId, t.position] }),
    foreignKey({ columns: [t.worldId, t.streamId], foreignColumns: [stream.worldId, stream.id] }),
    uniqueIndex("event_idempotency_key").on(t.worldId, t.streamId, t.idempotencyKey).where(sql`decision_index = 0`),
  ],
);

/** What each event touches (EV4), for a character's history and the GM's log by actor. Filled from F3. */
export const eventTouch = pgTable(
  "event_touch",
  {
    worldId: uuid("world_id").notNull(),
    streamId: uuid("stream_id").notNull(),
    position: integer("position").notNull(),
    artifactId: uuid("artifact_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.streamId, t.position, t.artifactId] }),
    foreignKey({ columns: [t.worldId, t.streamId, t.position], foreignColumns: [event.worldId, event.streamId, event.position] }),
    index("event_touch_artifact").on(t.worldId, t.artifactId, t.streamId, t.position),
  ],
);

/** Who witnessed each event, per character (EV13). Filled from F3/F6, when there are characters and sight. */
export const eventWitness = pgTable(
  "event_witness",
  {
    worldId: uuid("world_id").notNull(),
    streamId: uuid("stream_id").notNull(),
    position: integer("position").notNull(),
    characterId: uuid("character_id").notNull(),
    how: text("how").notNull(), // saw | heard | result
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.streamId, t.position, t.characterId] }),
    foreignKey({ columns: [t.worldId, t.streamId, t.position], foreignColumns: [event.worldId, event.streamId, event.position] }),
    index("event_witness_character").on(t.worldId, t.characterId, t.streamId, t.position),
  ],
);

/** A stream's state at a position, to rebuild from (EV24–EV27). */
export const snapshot = pgTable(
  "snapshot",
  {
    worldId: uuid("world_id").notNull(),
    streamId: uuid("stream_id").notNull(),
    position: integer("position").notNull(),
    rulesVersion: integer("rules_version").notNull(),
    pins: jsonb("pins"),
    state: jsonb("state").notNull(),
    digest: text("digest").notNull(),
    digestVersion: integer("digest_version").notNull().default(1),
    bytes: integer("bytes").notNull(),
    tookMs: integer("took_ms").notNull(),
    createdAt: created(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.streamId, t.position] }),
    foreignKey({ columns: [t.worldId, t.streamId, t.position], foreignColumns: [event.worldId, event.streamId, event.position] }),
  ],
);

/** The run's state as projected (D22), updated in each append's transaction (EV20). G4's slice keeps it in one row;
 * Tier 2's slices add their tables (tokens, fog, encounters…) beside it. */
export const runState = pgTable(
  "run_state",
  {
    worldId: uuid("world_id").notNull(),
    runId: uuid("run_id").notNull(),
    position: integer("position").notNull(),
    rulesVersion: integer("rules_version").notNull(),
    state: jsonb("state").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.runId] }),
    foreignKey({ columns: [t.worldId, t.runId], foreignColumns: [run.worldId, run.id] }),
  ],
);

/** A media asset's upload (G6, D22b): the asset is an artifact of kind media; this is whether its bytes have
 * arrived (pending until checked, then ready) and who began it. Its bytes are at worlds/{world}/{artifact}. */
export const mediaUpload = pgTable(
  "media_upload",
  {
    worldId: uuid("world_id").notNull(),
    artifactId: uuid("artifact_id").notNull(),
    ready: boolean("ready").notNull().default(false),
    originalName: text("original_name"), // the file's exact name when it came in (G6 decision 7)
    createdBy: uuid("created_by").notNull().references(() => appUser.id),
    createdAt: created(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.artifactId] }),
    foreignKey({ columns: [t.worldId, t.artifactId], foreignColumns: [artifact.worldId, artifact.id] }),
  ],
);

/** What a world spends, per day (D22a, EV52): media bytes stored and viewed (G6); OpenAI calls and runs later. */
export const usage = pgTable(
  "usage",
  {
    worldId: uuid("world_id").notNull().references(() => world.id),
    day: date("day").notNull(),
    kind: text("kind").notNull(),
    count: integer("count").notNull().default(0),
    bytes: bigint("bytes", { mode: "number" }).notNull().default(0),
    cost: numeric("cost"),
  },
  (t) => [primaryKey({ columns: [t.worldId, t.day, t.kind] })],
);

/** Every table holding a world's data (D4): each gets the world policy (D23). */
export const WORLD_TABLES = [
  "layer",
  "campaign",
  "run",
  "run_spectator",
  "artifact",
  "revision",
  "artifact_name",
  "version",
  "manifest_entry",
  "link",
  "manifest_link",
  "stream",
  "event",
  "event_touch",
  "event_witness",
  "snapshot",
  "run_state",
  "media_upload",
  "usage",
] as const;

/**
 * F3c: a campaign's players. The GM invites an account; it's joined once they accept, withdrawn if the GM takes it back.
 * World data (row security by world), and each player reads their own rows across worlds through an owner-run function.
 */
export const campaignPlayer = pgTable(
  "campaign_player",
  {
    worldId: uuid("world_id").notNull(),
    campaignId: uuid("campaign_id").notNull(),
    userId: uuid("user_id").notNull().references(() => appUser.id, { onDelete: "cascade" }),
    invitedBy: uuid("invited_by").notNull().references(() => appUser.id),
    invitedAt: timestamp("invited_at", { withTimezone: true }).notNull().defaultNow(),
    joinedAt: timestamp("joined_at", { withTimezone: true }),
    withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
    /** F3c2: their character in this campaign once made (an artifact in the campaign's layer, authored by them). */
    characterId: uuid("character_id"),
    /**
     * F6a1b: the run they're invited to play in (since F6a1a the run a character is in is on the Tavern character),
     * when, and how their character comes: "existing", "new" or "either". Cleared once their character joins it.
     */
    runId: uuid("run_id"),
    runJoinedAt: timestamp("run_joined_at", { withTimezone: true }),
    characterMode: text("character_mode"),
    /** F3c2: their health roll, made once when they pressed Roll: the dice, and each die as it landed. */
    healthDice: text("health_dice"),
    healthRolls: integer("health_rolls").array(),
    /** F3c2b: when they rolled their health and made their character (their character's short history). */
    healthRolledAt: timestamp("health_rolled_at", { withTimezone: true }),
    characterMadeAt: timestamp("character_made_at", { withTimezone: true }),
    /** C1c: when the GM approved their character here; a player's change clears it. Only an approved character is admitted to a run. */
    characterApprovedAt: timestamp("character_approved_at", { withTimezone: true }),
    /** The Tavern stash: what they've taken out of their character's gear, item id → count, kept to put back. */
    stash: jsonb("stash").$type<Record<string, number>>().notNull().default({}),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.campaignId, t.userId] }),
    foreignKey({ columns: [t.worldId, t.campaignId], foreignColumns: [campaign.worldId, campaign.id] }),
  ],
);

/**
 * F6a1a: a player's character in the Tavern, one of any number per world (Loren, 2026-12-16): its health roll, when it
 * was made, its stash, and the run it's taking part in now (and that run's campaign), if any. Its sheet is an
 * artifact per campaign it has played (its loadouts, below).
 */
export const playerCharacter = pgTable(
  "player_character",
  {
    worldId: uuid("world_id").notNull().references(() => world.id),
    id: uuid("id").notNull(),
    userId: uuid("user_id").notNull().references(() => appUser.id, { onDelete: "cascade" }),
    healthDice: text("health_dice").notNull(),
    healthRolls: integer("health_rolls").array().notNull(),
    healthRolledAt: timestamp("health_rolled_at", { withTimezone: true }).notNull(),
    madeAt: timestamp("made_at", { withTimezone: true }).notNull().defaultNow(),
    stash: jsonb("stash").$type<Record<string, number>>().notNull().default({}),
    campaignId: uuid("campaign_id"),
    runId: uuid("run_id"),
    runJoinedAt: timestamp("run_joined_at", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.worldId, t.id] })],
);

/** F6a1a: a Tavern character's sheet in one campaign: the character artifact in that campaign's layer (decision 6). */
export const characterLoadout = pgTable(
  "character_loadout",
  {
    worldId: uuid("world_id").notNull(),
    characterId: uuid("character_id").notNull(),
    campaignId: uuid("campaign_id").notNull(),
    artifactId: uuid("artifact_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.worldId, t.characterId, t.campaignId] }),
    foreignKey({ columns: [t.worldId, t.characterId], foreignColumns: [playerCharacter.worldId, playerCharacter.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.worldId, t.campaignId], foreignColumns: [campaign.worldId, campaign.id] }),
  ],
);

/**
 * What a user opened last (F1, A6): the world, campaign and run, each kept until another of its level is opened, so the
 * dashboard can mark and list them first. One row per user, only theirs (row security on app_user_id()).
 */
export const userOpened = pgTable("user_opened", {
  userId: uuid("user_id").primaryKey().references(() => appUser.id),
  worldId: uuid("world_id"),
  campaignId: uuid("campaign_id"),
  runId: uuid("run_id"),
  openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
});
