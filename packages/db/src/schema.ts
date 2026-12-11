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
  foreignKey,
  index,
  integer,
  jsonb,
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

// ── Worlds, campaigns, runs, layers (D7, D8) ─────────────────────────────────────────────────────────────────────

export const world = pgTable("world", {
  id: uuid("id").primaryKey(), // world_id = id for its own row
  gmUserId: uuid("gm_user_id").notNull().references(() => appUser.id),
  name: text("name").notNull(),
  namingTheme: text("naming_theme"),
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
] as const;
