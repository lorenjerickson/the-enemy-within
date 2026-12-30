/**
 * PostgreSQL accounts, scopes and authoring (G1 task 12): the same contracts as the in-memory ones
 * (packages/services/src/contracts/g1.ts). Every call is one transaction in its proved scope's context (tx.ts), so
 * row-level security keeps it inside its world whatever the query says. The fold (D12) is SQL: a campaign's draft is
 * its pinned world version's manifest with the campaign layer's latest revisions laid over it, field by field (`||`).
 */
import type pg from "pg";
import {
  ArtifactFields,
  NOT_OVERLAID,
  UUID_V7,
  fieldProblems,
  type AccountRole,
  type ArtifactId,
  type ArtifactKind,
  type CampaignId,
  type RunId,
  type InvitationId,
  type LayerId,
  type LinkId,
  type UserId,
  type VersionId,
  type WorldId,
  TURN_OF_THE_CENTURY,
} from "@wanderlust/domain";
import {
  actingRefusal,
  conflict,
  forbidden,
  invalid,
  newId,
  notFound,
  refused,
  stampProved,
  type Account,
  type AccountsRepository,
  type Acting,
  type Address,
  typedByKind,
  type UntypedAuthoring,
  type LayerEntry,
  type PublishedVersion,
  type AuthoringScope,
  type CampaignScope,
  type CampaignPlayerRow,
  type PlayerPlace,
  type RunInvitation,
  type ReadScope,
  type CampaignSummary,
  type InvitedCampaign,
  type FoldedArtifact,
  type FoldedLink,
  type Invitation,
  type LinkInput,
  type RunScope,
  type RunSummary,
  type Scope,
  type ScopesRepository,
  type OpenedLast,
  type WorldScope,
  type WorldSummary,
  digest,
  runStatusOf,
  type Appended,
  type AppendRequest,
  type Recorded,
  type RunsRepository,
  type MediaRepository,
  type MediaState,
  type UsageRepository,
  type StoredSystem,
  type SystemsRepository,
} from "@wanderlust/services";
import { closes, DEFAULT_START, EMPTY, fold as foldRun, gmOnly, RULES_VERSION, snapshotAfter, type RunEvent, type RunState } from "@wanderlust/engine/run";
import { inScope, withContext, type Context } from "./tx.ts";

type Client = pg.PoolClient;

/** Database errors the contracts name: a taken name, a revision someone else just wrote, a broken rule. */
function translate(e: unknown): never {
  const err = e as { code?: string; constraint?: string; message?: string };
  if (err.code === "23505" && err.constraint === "artifact_name_key") throw refused("name-taken", "That name is taken.");
  if (err.code === "23505" && err.constraint === "app_user_email_key") throw conflict("That email already has an account.");
  if (err.code === "23505") throw conflict();
  if (err.code === "23514") throw invalid(err.message ?? "That breaks a rule.");
  throw e;
}
const run = async <T>(p: Promise<T>) => {
  try {
    return await p;
  } catch (e) {
    translate(e);
  }
};
const isId = (v: unknown) => typeof v === "string" && UUID_V7.test(v);
const nameOf = (f: ArtifactFields | undefined) => (typeof f?.name === "string" ? f.name : "");

export function postgresRepositories(pool: pg.Pool) {
  const ctx = <T>(c: Context, fn: (client: Client) => Promise<T>) => run(withContext(pool, c, (_, client) => fn(client)));
  const scoped = <T>(s: Scope, fn: (client: Client) => Promise<T>) => run(inScope(pool, s, (_, client) => fn(client)));

  // ── accounts (not in a world: no row-level security) ──
  const ACCOUNT = `SELECT u.id, u.email, u.name, u.auth0_subject, u.removed_at,
      COALESCE(array_agg(r.role::text ORDER BY r.role::text) FILTER (WHERE r.role IS NOT NULL), '{}') AS roles
    FROM app_user u LEFT JOIN user_role r ON r.user_id = u.id`;
  const account = (r: any): Account => ({ id: r.id, email: r.email, name: r.name, roles: r.roles, auth0Subject: r.auth0_subject, removedAt: r.removed_at });
  const invitationOf = (r: any): Invitation => ({
    id: r.id, email: r.email, roles: [...r.roles].sort(), invitedBy: r.invited_by, userId: r.user_id,
    createdAt: r.created_at, sentAt: r.sent_at, acceptedAt: r.accepted_at,
  });
  const exists = async (c: Client, id: UserId) => {
    if (!isId(id) || !(await c.query("SELECT 1 FROM app_user WHERE id = $1", [id])).rowCount) throw notFound("No such account.");
  };
  const makeUser = async (c: Client, email: string, roles: AccountRole[], name: string | null = null) => {
    const id = newId<UserId>();
    await c.query("INSERT INTO app_user (id, email, name) VALUES ($1, $2, $3)", [id, email, name?.trim() || null]);
    for (const role of new Set(roles)) await c.query("INSERT INTO user_role (user_id, role) VALUES ($1, $2)", [id, role]);
    return id;
  };
  /** There must always be an admin: counted under a lock, so two removals at once can't take the last two. */
  const keepAnAdmin = async (c: Client, id: UserId) => {
    await c.query("LOCK TABLE user_role IN SHARE ROW EXCLUSIVE MODE");
    const { rows } = await c.query(
      `SELECT bool_or(u.id = $1) AS mine, count(*)::int AS n FROM user_role r JOIN app_user u ON u.id = r.user_id
       WHERE r.role = 'admin' AND u.removed_at IS NULL`, [id]);
    if (rows[0].mine && rows[0].n <= 1) throw refused("last-admin", "There must always be an admin.");
  };
  const byIdIn = async (c: Client, id: UserId) =>
    isId(id) ? (await c.query(`${ACCOUNT} WHERE u.id = $1 GROUP BY u.id`, [id])).rows.map(account)[0] : undefined;

  const accounts: AccountsRepository = {
    create: (email, roles, name) => ctx({}, async (c) => (await byIdIn(c, await makeUser(c, email, roles, name)))!),
    rename: (id, name) => ctx({}, async (c) => {
      await exists(c, id);
      await c.query("UPDATE app_user SET name = $2 WHERE id = $1", [id, name?.trim() || null]);
      return (await byIdIn(c, id))!;
    }),
    byId: (id) => ctx({}, (c) => byIdIn(c, id)),
    byEmail: (email) => ctx({}, async (c) => (await c.query(`${ACCOUNT} WHERE lower(u.email) = lower($1) GROUP BY u.id`, [email])).rows.map(account)[0]),
    list: () => ctx({}, async (c) => (await c.query(`${ACCOUNT} GROUP BY u.id`)).rows.map(account).sort((a, b) => a.email.localeCompare(b.email))),
    grant: (id, role) => ctx({}, async (c) => {
      await exists(c, id);
      await c.query("INSERT INTO user_role (user_id, role) VALUES ($1, $2) ON CONFLICT DO NOTHING", [id, role]);
    }),
    revoke: (id, role) => ctx({}, async (c) => {
      await exists(c, id);
      if (role === "admin") await keepAnAdmin(c, id);
      await c.query("DELETE FROM user_role WHERE user_id = $1 AND role = $2", [id, role]);
    }),
    remove: (id) => ctx({}, async (c) => {
      await exists(c, id);
      await keepAnAdmin(c, id);
      await c.query("UPDATE app_user SET removed_at = COALESCE(removed_at, now()) WHERE id = $1", [id]);
    }),
    invite: (invitedBy, email, roles, name) => ctx({}, async (c) => {
      await exists(c, invitedBy);
      const userId = await makeUser(c, email, roles, name);
      const { rows } = await c.query(
        "INSERT INTO invitation (id, email, roles, invited_by, user_id) VALUES ($1, $2, $3, $4, $5) RETURNING *, roles::text[] AS roles",
        [newId<InvitationId>(), email, [...new Set(roles)], invitedBy, userId]);
      return invitationOf(rows[0]);
    }),
    invitations: () => ctx({}, async (c) => (await c.query("SELECT *, roles::text[] AS roles FROM invitation ORDER BY created_at, id")).rows.map(invitationOf)),
    markSent: (id) => ctx({}, async (c) => {
      if (!isId(id) || !(await c.query("UPDATE invitation SET sent_at = COALESCE(sent_at, now()) WHERE id = $1", [id])).rowCount) throw notFound();
    }),
    markAccepted: (id) => ctx({}, async (c) => {
      if (!isId(id) || !(await c.query("UPDATE invitation SET accepted_at = COALESCE(accepted_at, now()) WHERE id = $1", [id])).rowCount) throw notFound();
    }),
    revokeInvitation: (id) => ctx({}, async (c) => {
      const inv = isId(id) ? (await c.query(
        "SELECT i.user_id, i.accepted_at, u.auth0_subject FROM invitation i JOIN app_user u ON u.id = i.user_id WHERE i.id = $1", [id])).rows[0] : undefined;
      if (!inv) throw notFound();
      if (inv.accepted_at || inv.auth0_subject) throw refused("accepted", "That invitation has been accepted; remove the account instead.");
      await c.query("DELETE FROM invitation WHERE id = $1", [id]);
      await c.query("DELETE FROM user_role WHERE user_id = $1", [inv.user_id]);
      await c.query("SAVEPOINT drop_account");
      try {
        await c.query("DELETE FROM app_user WHERE id = $1", [inv.user_id]);
      } catch (e) {
        // Something already names the account (admitted to watch a run): keep it, removed.
        if ((e as { code?: string }).code !== "23503") throw e;
        await c.query("ROLLBACK TO SAVEPOINT drop_account");
        await c.query("UPDATE app_user SET removed_at = COALESCE(removed_at, now()) WHERE id = $1", [inv.user_id]);
      }
    }),
    bySubject: (subject) => ctx({}, async (c) => (await c.query(`${ACCOUNT} WHERE u.auth0_subject = $1 GROUP BY u.id`, [subject])).rows.map(account)[0]),
    linkSubject: (id, subject) => ctx({}, async (c) => {
      await exists(c, id);
      // Only an account with no link, or the same link, is updated; anything else is a conflict (a subject linked
      // elsewhere fails the unique constraint, which translate() turns into a conflict too).
      const { rowCount } = await c.query(
        "UPDATE app_user SET auth0_subject = $2 WHERE id = $1 AND (auth0_subject IS NULL OR auth0_subject = $2)", [id, subject]);
      if (!rowCount) throw conflict("That account is linked to another sign-in.");
      return (await byIdIn(c, id))!;
    }),
    firstAdmin: (email) => ctx({}, async (c) => {
      await c.query("LOCK TABLE user_role IN SHARE ROW EXCLUSIVE MODE");
      const { rows } = await c.query(
        `SELECT count(*)::int AS n FROM user_role r JOIN app_user u ON u.id = r.user_id WHERE r.role = 'admin' AND u.removed_at IS NULL`);
      if (rows[0].n > 0) return undefined;
      const found = (await c.query("SELECT id FROM app_user WHERE lower(email) = lower($1)", [email])).rows[0];
      const id: UserId = found?.id ?? (await makeUser(c, email.toLowerCase(), []));
      await c.query("INSERT INTO user_role (user_id, role) VALUES ($1, 'admin'), ($1, 'gm') ON CONFLICT DO NOTHING", [id]);
      return (await byIdIn(c, id))!;
    }),
  };

  // ── scopes ──
  const summary = (r: any): WorldSummary => ({ id: r.id, name: r.name, namingTheme: r.naming_theme, systemId: r.system_id, gmUserId: r.gm_user_id });
  const campaignSummary = (r: any): CampaignSummary => ({ id: r.id, name: r.name, pinnedWorldVersionId: r.pinned_world_version_id, pinnedWorldVersionNumber: r.pinned_number ?? null });
  const runSummary = (r: any): RunSummary => ({
    id: r.id, campaignId: r.campaign_id, name: r.name, status: r.status, pinnedCampaignVersionId: r.pinned_campaign_version_id,
  });
  const byName = <T extends { name: string }>(xs: T[]) => xs.sort((a, b) => a.name.localeCompare(b.name));
  const layerId = async (c: Client, kind: "world" | "campaign" | "run", scopeId: string): Promise<LayerId> =>
    (await c.query("SELECT id FROM layer WHERE kind = $1 AND scope_id = $2", [kind, scopeId])).rows[0].id;
  const latestVersion = async (c: Client, layer: LayerId): Promise<VersionId | null> =>
    (await c.query("SELECT id FROM version WHERE layer_id = $1 ORDER BY number DESC LIMIT 1", [layer])).rows[0]?.id ?? null;
  /** F3d: a run's layer is written only by its events (decision 11); authoring there is refused. */
  const notInRun = (s: Scope) => {
    if (s.level === "run") throw refused("run-events", "A run's changes are made in the run, not by authoring.");
  };
  const asGm = async (c: Client, s: Scope) => {
    const { rows } = await c.query("SELECT gm_user_id FROM world WHERE id = $1", [s.worldId]);
    if (!rows[0]) throw notFound();
    if (s.as !== "gm" || rows[0].gm_user_id !== s.userId) throw forbidden("Only the world's GM can do that.");
  };
  const VERSIONS = "SELECT v.id, v.number, v.published_at, v.note, b.number AS base_number FROM version v LEFT JOIN version b ON b.id = v.base_version_id";
  const versionView = (r: { id: VersionId; number: number; published_at: Date; note: string | null; base_number: number | null }): PublishedVersion =>
    ({ id: r.id, number: r.number, publishedAt: r.published_at, note: r.note, base: r.base_number });
  const CAMPAIGNS = "SELECT c.*, v.number AS pinned_number FROM campaign c LEFT JOIN version v ON v.id = c.pinned_world_version_id";
  /** Makes a run with its run layer, pinned to the campaign's latest published version (or none), in c's transaction. */
  const makeRun = async (c: Client, s: CampaignScope, name: string) => {
      await asGm(c, s);
      await campaignRow(c, s);
      const campaignLayer = await layerId(c, "campaign", s.campaignId);
      const id = newId<RunScope["runId"]>();
      await c.query("INSERT INTO run (world_id, id, campaign_id, name, pinned_campaign_version_id) VALUES ($1, $2, $3, $4, $5)",
        [s.worldId, id, s.campaignId, name, await latestVersion(c, campaignLayer)]);
      await c.query("INSERT INTO layer (world_id, id, kind, scope_id, parent_layer_id) VALUES ($1, $2, 'run', $3, $4)",
        [s.worldId, newId<LayerId>(), id, campaignLayer]);
      return stampProved<RunScope>({ level: "run", worldId: s.worldId, campaignId: s.campaignId, runId: id, userId: s.userId, as: s.as });
  };
  const campaignRow = async (c: Client, s: { campaignId: CampaignId }) => {
    const row = isId(s.campaignId) ? (await c.query(`${CAMPAIGNS} WHERE c.id = $1`, [s.campaignId])).rows[0] : undefined;
    if (!row) throw notFound();
    return row;
  };

  const scopes = {
    createWorld: (gm: UserId, name: string, namingTheme: string | null = null, systemId: string = TURN_OF_THE_CENTURY) => {
      const id = newId<WorldId>();
      return ctx({ worldId: id, userId: gm, as: "gm" }, async (c) => {
        await exists(c, gm);
        await c.query("INSERT INTO world (id, gm_user_id, name, naming_theme, system_id) VALUES ($1, $2, $3, $4, $5)", [id, gm, name, namingTheme, systemId]);
        await c.query("INSERT INTO layer (world_id, id, kind, scope_id) VALUES ($1, $2, 'world', $1)", [id, newId<LayerId>()]);
        return stampProved<WorldScope>({ level: "world", worldId: id, userId: gm, as: "gm" });
      });
    },
    watching: (user: UserId) => ctx({ userId: user }, async (c) =>
      (await c.query("SELECT * FROM my_watched_runs() ORDER BY run_name")).rows
        .map((r) => ({ worldId: r.world_id, campaignId: r.campaign_id, runId: r.run_id, runName: r.run_name, worldName: r.world_name, status: r.state?.status ?? "not-started", session: r.state?.session ?? 0 }))),
    worldsOf: (gm: UserId) => ctx({ userId: gm }, async (c) =>
      byName((await c.query("SELECT * FROM world WHERE gm_user_id = $1", [gm])).rows.map(summary))),
    world: (s: Scope) => scoped(s, async (c) => {
      const row = (await c.query("SELECT * FROM world WHERE id = $1", [s.worldId])).rows[0];
      if (!row) throw notFound();
      return summary(row);
    }),
    createCampaign: (s: WorldScope, name: string) => scoped(s, async (c) => {
      await asGm(c, s);
      const worldLayer = await layerId(c, "world", s.worldId);
      const id = newId<CampaignId>();
      await c.query("INSERT INTO campaign (world_id, id, name, pinned_world_version_id) VALUES ($1, $2, $3, $4)",
        [s.worldId, id, name, await latestVersion(c, worldLayer)]);
      await c.query("INSERT INTO layer (world_id, id, kind, scope_id, parent_layer_id) VALUES ($1, $2, 'campaign', $3, $4)",
        [s.worldId, newId<LayerId>(), id, worldLayer]);
      return stampProved<CampaignScope>({ level: "campaign", worldId: s.worldId, campaignId: id, userId: s.userId, as: s.as });
    }),
    campaigns: (s: WorldScope) => scoped(s, async (c) => byName((await c.query(CAMPAIGNS)).rows.map(campaignSummary))),
    campaign: (s: CampaignScope | RunScope) => scoped(s, async (c) => campaignSummary(await campaignRow(c, s))),
    createRun: (s: CampaignScope, name: string) => scoped(s, (c) => makeRun(c, s, name)),
    runs: (s: CampaignScope) => scoped(s, async (c) =>
      byName((await c.query("SELECT * FROM run WHERE campaign_id = $1", [s.campaignId])).rows.map(runSummary))),
    rename: (s: WorldScope | CampaignScope | RunScope, name: string) => scoped(s, async (c) => {
      await asGm(c, s);
      const [table, id] = s.level === "run" ? ["run", s.runId] : s.level === "campaign" ? ["campaign", s.campaignId] : ["world", s.worldId];
      if (!isId(id) || !(await c.query(`UPDATE ${table} SET name = $1 WHERE id = $2`, [name, id])).rowCount) throw notFound();
    }),
    repin: (s: RunScope, version: VersionId) => scoped(s, async (c) => {
      await asGm(c, s);
      const campaignLayer = await layerId(c, "campaign", s.campaignId);
      const ok = isId(version) && (await c.query("SELECT 1 FROM version WHERE id = $1 AND layer_id = $2", [version, campaignLayer])).rowCount;
      if (!ok) throw notFound();
      if (!(await c.query("UPDATE run SET pinned_campaign_version_id = $1 WHERE id = $2 AND campaign_id = $3", [version, s.runId, s.campaignId])).rowCount) throw notFound();
    }),
    open: (user: UserId, o: Partial<OpenedLast> & { worldId: WorldId }) => ctx({ userId: user }, async (c) => {
      await c.query(
        `INSERT INTO user_opened (user_id, world_id, campaign_id, run_id) VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id) DO UPDATE SET world_id = EXCLUDED.world_id, campaign_id = COALESCE(EXCLUDED.campaign_id, user_opened.campaign_id),
           run_id = COALESCE(EXCLUDED.run_id, user_opened.run_id), opened_at = now()`,
        [user, o.worldId, o.campaignId ?? null, o.runId ?? null]);
    }),
    openedLast: (user: UserId) => ctx({ userId: user }, async (c) => {
      const r = (await c.query("SELECT world_id, campaign_id, run_id FROM user_opened WHERE user_id = $1", [user])).rows[0];
      return { worldId: r?.world_id ?? null, campaignId: r?.campaign_id ?? null, runId: r?.run_id ?? null };
    }),
    claimStarterEffects: (s: WorldScope) => scoped(s, async (c) => {
      await asGm(c, s);
      return !!(await c.query("UPDATE world SET starter_effects_at = now() WHERE id = $1 AND starter_effects_at IS NULL", [s.worldId])).rowCount;
    }),
    invitePlayer: (s: CampaignScope, userId: UserId, toRun?: RunInvitation) => scoped(s, async (c) => {
      await asGm(c, s);
      if (!isId(userId) || !(await byIdIn(c, userId))) throw notFound("No such account.");
      if (toRun && !(isId(toRun.runId) && (await c.query("SELECT 1 FROM run WHERE id = $1 AND campaign_id = $2", [toRun.runId, s.campaignId])).rowCount)) throw notFound();
      await c.query(`INSERT INTO campaign_player (world_id, campaign_id, user_id, invited_by) VALUES ($1, $2, $3, $4)
        ON CONFLICT (world_id, campaign_id, user_id) DO UPDATE SET invited_by = EXCLUDED.invited_by, invited_at = now(), joined_at = NULL, withdrawn_at = NULL
        WHERE campaign_player.withdrawn_at IS NOT NULL`, [s.worldId, s.campaignId, userId, s.userId]);
      if (toRun) await c.query("UPDATE campaign_player SET run_id = $3, run_joined_at = now(), character_mode = $4 WHERE campaign_id = $1 AND user_id = $2",
        [s.campaignId, userId, toRun.runId, toRun.mode]);
    }),
    withdrawPlayer: (s: CampaignScope, userId: UserId) => scoped(s, async (c) => {
      await asGm(c, s);
      if (!isId(userId)) return;
      const p = (await c.query("SELECT joined_at, withdrawn_at FROM campaign_player WHERE campaign_id = $1 AND user_id = $2", [s.campaignId, userId])).rows[0];
      if (!p || p.withdrawn_at) return;
      if (p.joined_at) throw refused("joined", "They've already joined.");
      await c.query("UPDATE campaign_player SET withdrawn_at = now() WHERE campaign_id = $1 AND user_id = $2", [s.campaignId, userId]);
    }),
    approveCharacter: (s: CampaignScope, userId: UserId) => scoped(s, async (c) => {
      await asGm(c, s);
      const p = isId(userId) ? (await c.query("SELECT character_id FROM campaign_player WHERE campaign_id = $1 AND user_id = $2 AND withdrawn_at IS NULL", [s.campaignId, userId])).rows[0] : undefined;
      if (!p?.character_id) throw refused("no-character", "They haven't made a character in this campaign yet.");
      await c.query("UPDATE campaign_player SET character_approved_at = now() WHERE campaign_id = $1 AND user_id = $2", [s.campaignId, userId]);
    }),
    campaignPlayers: (s: CampaignScope) => scoped(s, async (c) => {
      await asGm(c, s);
      return (await c.query("SELECT * FROM campaign_player WHERE campaign_id = $1 ORDER BY invited_at, user_id", [s.campaignId])).rows
        .map((r): CampaignPlayerRow => ({ userId: r.user_id, invitedBy: r.invited_by, invitedAt: r.invited_at, joinedAt: r.joined_at, withdrawnAt: r.withdrawn_at, characterId: r.character_id, characterApprovedAt: r.character_approved_at ?? null,
          invitedTo: r.run_id ? { runId: r.run_id, mode: r.character_mode ?? "either", at: r.run_joined_at } : null }));
    }),
    invitedTo: (user: UserId) => ctx({ userId: user }, async (c) =>
      (await c.query("SELECT * FROM my_campaigns() ORDER BY campaign_name")).rows
        .map((r): InvitedCampaign => ({ worldId: r.world_id, worldName: r.world_name, campaignId: r.campaign_id, campaignName: r.campaign_name, gmUserId: r.gm_user_id, invitedAt: r.invited_at, joinedAt: r.joined_at }))),
    myPlace: (s: CampaignScope) => ctx({ worldId: s.worldId, userId: s.userId }, async (c) => placeOf(await myRow(c, s))),
    recordHealthRoll: (s: CampaignScope, dice: string, rolls: number[]) => ctx({ worldId: s.worldId, userId: s.userId }, async (c) => {
      const p = await myRow(c, s);
      if (p.health_rolls) throw refused("rolled", "You've rolled your health already.");
      await c.query("UPDATE campaign_player SET health_dice = $3, health_rolls = $4, health_rolled_at = now() WHERE campaign_id = $1 AND user_id = $2", [s.campaignId, s.userId, dice, rolls]);
      return placeOf(await myRow(c, s));
    }),
    createPlayerCharacter: (s: CampaignScope, input: { fields: ArtifactFields; links?: LinkInput[]; unrolled?: boolean }) => ctx({ worldId: s.worldId, userId: s.userId }, async (c) => {
      const p = await myRow(c, s);
      if (p.character_id) throw refused("made", "You've made your character in this campaign already.");
      if (!input.unrolled && !p.health_rolls) throw refused("not-rolled", "Roll your health first.");
      checkFields("character", input.fields);
      await checkLinks(c, s, input.links);
      const { layer } = await stackOf(c, s);
      const id = newId<ArtifactId>();
      await c.query("INSERT INTO artifact (world_id, id, kind, origin_layer_id, author_user_id, author_role) VALUES ($1, $2, 'character', $3, $4, 'player')",
        [s.worldId, id, layer, s.userId]);
      await writeRevision(c, s, id, layer, 1, input.fields, null);
      await writeLinks(c, s, layer, id, input.links ?? [], []);
      await c.query("UPDATE campaign_player SET character_id = $3, character_made_at = now() WHERE campaign_id = $1 AND user_id = $2", [s.campaignId, s.userId, id]);
      // F6a1a: it's the player's Tavern character, with this campaign's sheet as its first loadout (the same id).
      await c.query(`INSERT INTO player_character (world_id, id, user_id, health_dice, health_rolls, health_rolled_at) VALUES ($1, $2, $3, $4, $5, coalesce($6, now()))`,
        [s.worldId, id, s.userId, p.health_dice ?? "", p.health_rolls ?? [], p.health_rolled_at]);
      await c.query("INSERT INTO character_loadout (world_id, character_id, campaign_id, artifact_id) VALUES ($1, $2, $3, $2)", [s.worldId, id, s.campaignId]);
      return forPlayer(s, (await getIn(c, s, id))!);
    }),
    bringCharacter: (s: CampaignScope, tid: ArtifactId, input: { fields: ArtifactFields; links?: LinkInput[] } | null) => ctx({ worldId: s.worldId, userId: s.userId }, async (c) => {
      const p = await myRow(c, s);
      if (p.character_id) throw refused("made", "You've made your character in this campaign already.");
      const t = isId(tid) ? (await c.query("SELECT * FROM player_character WHERE id = $1 AND user_id = $2", [tid, s.userId])).rows[0] : undefined;
      if (!t) throw notFound();
      if (t.run_id) throw refused("in-a-run", "That character is in another run: leave it first.");
      let id = (await c.query("SELECT artifact_id FROM character_loadout WHERE character_id = $1 AND campaign_id = $2", [tid, s.campaignId])).rows[0]?.artifact_id as ArtifactId | undefined;
      if (!id) {
        if (!input) throw refused("choose", "Choose what your character is in this campaign.");
        checkFields("character", input.fields);
        await checkLinks(c, s, input.links);
        const { layer } = await stackOf(c, s);
        id = newId<ArtifactId>();
        await c.query("INSERT INTO artifact (world_id, id, kind, origin_layer_id, author_user_id, author_role) VALUES ($1, $2, 'character', $3, $4, 'player')",
          [s.worldId, id, layer, s.userId]);
        await writeRevision(c, s, id, layer, 1, input.fields, null);
        await writeLinks(c, s, layer, id, input.links ?? [], []);
        await c.query("INSERT INTO character_loadout (world_id, character_id, campaign_id, artifact_id) VALUES ($1, $2, $3, $4)", [s.worldId, tid, s.campaignId, id]);
      }
      await c.query(`UPDATE campaign_player SET character_approved_at = NULL, character_id = $3, character_made_at = $4, health_dice = $5, health_rolls = $6, health_rolled_at = $7
        WHERE campaign_id = $1 AND user_id = $2`, [s.campaignId, s.userId, id, t.made_at, t.health_dice, t.health_rolls, t.health_rolled_at]);
      return forPlayer(s, (await getIn(c, s, id))!);
    }),
    tavernHealth: (s: CampaignScope, tid: ArtifactId) => ctx({ worldId: s.worldId, userId: s.userId }, async (c) => {
      const t = isId(tid) ? (await c.query("SELECT health_dice, health_rolls FROM player_character WHERE id = $1 AND user_id = $2", [tid, s.userId])).rows[0] : undefined;
      return t ? { dice: t.health_dice as string, rolls: t.health_rolls as number[] } : null;
    }),
    changePlayerCharacter: (s: CampaignScope, id: ArtifactId, base: number, change: { fields?: ArtifactFields; links?: LinkInput[]; stash?: Record<string, number> }) => ctx({ worldId: s.worldId, userId: s.userId }, async (c) => {
      const p = await myRow(c, s);
      if (!p.character_id || p.character_id !== id) throw forbidden("That isn't your character.");
      const f = (await getIn(c, s, id, "character"))!;
      if (base !== f.base) throw conflict();
      checkFields("character", change.fields, true);
      await checkLinks(c, s, change.links);
      const { layer } = await stackOf(c, s);
      const prev = (await c.query("SELECT fields, gm_fields FROM revision WHERE layer_id = $1 AND artifact_id = $2 AND number = $3", [layer, id, base])).rows[0];
      await writeRevision(c, s, id, layer, base + 1, { ...(prev?.fields ?? {}), ...(change.fields ?? {}) }, prev?.gm_fields ?? null);
      if (change.links) await writeLinks(c, s, layer, id, [...change.links, ...f.links.filter((l) => l.gmOnly)], f.links);
      // F6a1b: the Tavern stash is the character's, whichever campaign it's in.
      // C1c: a player's change waits for the GM again (Loren: "reapproval required").
      await c.query("UPDATE campaign_player SET character_approved_at = NULL WHERE campaign_id = $1 AND user_id = $2", [s.campaignId, s.userId]);
      if (change.stash) await c.query("UPDATE player_character SET stash = $2 FROM character_loadout l WHERE l.character_id = player_character.id AND l.artifact_id = $1",
        [id, JSON.stringify(Object.fromEntries(Object.entries(change.stash).filter(([, n]) => n > 0)))]);
      return forPlayer(s, (await getIn(c, s, id))!);
    }),
    joinCampaign: (user: UserId, campaign: CampaignId) => ctx({ userId: user }, async (c) => {
      if (!isId(campaign) || !(await c.query("SELECT join_campaign($1) AS ok", [campaign])).rows[0].ok) throw notFound();
    }),
    admitSpectator: (s: RunScope, userId: UserId) => scoped(s, async (c) => {
      await asGm(c, s);
      const who = await byIdIn(c, userId);
      if (!who) throw notFound("No such account.");
      if (!who.roles.includes("spectator") || who.removedAt) throw refused("not-a-spectator", "That account doesn't have the spectator role.");
      await c.query("INSERT INTO run_spectator (world_id, run_id, user_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [s.worldId, s.runId, userId]);
    }),
    joinRun: (s: CampaignScope, run: RunId) => ctx({ worldId: s.worldId, userId: s.userId }, async (c) => {
      const p = await myRow(c, s);
      const r = isId(run) ? (await c.query("SELECT status FROM run WHERE id = $1 AND campaign_id = $2", [run, s.campaignId])).rows[0] : undefined;
      if (!r) throw notFound();
      const t = p.character_id ? (await c.query("SELECT p.id, p.run_id FROM player_character p JOIN character_loadout l ON l.character_id = p.id WHERE l.artifact_id = $1", [p.character_id])).rows[0] : undefined;
      if (!t) throw refused("no-character", "Make your character first.");
      if (t.run_id === run) return placeOf(await myRow(c, s));
      if (r.status === "ended") throw refused("ended", "That run has ended.");
      if (t.run_id) throw refused("in-a-run", "Your character is in another run: leave it first.");
      if (p.run_id !== run) throw refused("not-invited", "You haven't been invited to play in that run.");
      if (!p.character_approved_at) throw refused("not-approved", "Your character is waiting for the GM to approve it.");
      await c.query("UPDATE player_character SET campaign_id = $2, run_id = $3, run_joined_at = now() WHERE id = $1", [t.id, s.campaignId, run]);
      await c.query("UPDATE campaign_player SET run_id = NULL, run_joined_at = NULL, character_mode = NULL WHERE campaign_id = $1 AND user_id = $2", [s.campaignId, s.userId]);
      return placeOf(await myRow(c, s));
    }),
    leaveRun: (s: CampaignScope) => ctx({ worldId: s.worldId, userId: s.userId }, async (c) => {
      const p = await myRow(c, s);
      const t = p.character_id ? (await c.query("SELECT p.id, p.run_id FROM player_character p JOIN character_loadout l ON l.character_id = p.id WHERE l.artifact_id = $1", [p.character_id])).rows[0] : undefined;
      if (!t?.run_id) return null;
      const st = (await c.query("SELECT state FROM run_state WHERE run_id = $1", [t.run_id])).rows[0]?.state;
      if (st?.status === "in-session") throw refused("in-session", "You can't leave while a session is being played.");
      await c.query("UPDATE player_character SET campaign_id = NULL, run_id = NULL, run_joined_at = NULL WHERE id = $1", [t.id]);
      return t.run_id;
    }),
    removeFromRun: (s: RunScope, userId: UserId) => scoped(s, async (c) => {
      await asGm(c, s);
      if (!isId(userId)) return null;
      const r = (await c.query("UPDATE player_character SET campaign_id = NULL, run_id = NULL, run_joined_at = NULL WHERE user_id = $1 AND run_id = $2 RETURNING id",
        [userId, s.runId])).rows[0];
      if (!r) return null;
      return (await c.query("SELECT artifact_id FROM character_loadout WHERE character_id = $1 AND campaign_id = $2", [r.id, s.campaignId])).rows[0]?.artifact_id ?? r.id;
    }),
    runPlayers: (s: RunScope) => ctx({ worldId: s.worldId, userId: s.userId }, async (c) =>
      (await c.query(`SELECT p.user_id, coalesce(l.artifact_id, p.id) AS character_id, p.run_joined_at FROM player_character p
        LEFT JOIN character_loadout l ON l.character_id = p.id AND l.campaign_id = $1
        WHERE p.run_id = $2 ORDER BY p.run_joined_at, p.user_id`, [s.campaignId, s.runId])).rows
        .map((r) => ({ userId: r.user_id, characterId: r.character_id, joinedAt: r.run_joined_at }))),
    myTavern: (user: UserId) => ctx({ userId: user }, async (c) => {
      const rows = (await c.query("SELECT * FROM my_tavern() ORDER BY made_at DESC, id")).rows;
      return Promise.all(rows.map(async (r) => {
        const loadouts = (await withContext(pool, { worldId: r.world_id, userId: user }, async (_, k) =>
          (await k.query("SELECT campaign_id, artifact_id FROM character_loadout WHERE character_id = $1 ORDER BY campaign_id", [r.id])).rows));
        return { worldId: r.world_id, worldName: r.world_name, id: r.id, userId: user, madeAt: r.made_at, campaignId: r.campaign_id, runId: r.run_id, runName: r.run_name,
          runJoinedAt: null, loadouts: loadouts.map((l: any) => ({ campaignId: l.campaign_id, artifactId: l.artifact_id })) };
      }));
    }),
    removeSpectator: (s: RunScope, userId: UserId) => scoped(s, async (c) => {
      await asGm(c, s);
      if (isId(userId)) await c.query("DELETE FROM run_spectator WHERE run_id = $1 AND user_id = $2", [s.runId, userId]);
    }),
    spectators: (s: RunScope) => scoped(s, async (c) => {
      await asGm(c, s);
      return (await c.query("SELECT user_id FROM run_spectator WHERE run_id = $1 ORDER BY user_id", [s.runId])).rows.map((r) => r.user_id);
    }),
    prove: (userId: UserId, address: Address, as: Acting) => {
      const ids = [address.worldId, address.campaignId, address.runId].filter((x) => x !== undefined);
      if (!ids.every(isId)) return Promise.reject(notFound());
      // The proof is read as the application, not the player's role: it only reads the chain and the world's GM.
      return ctx({ worldId: address.worldId, userId }, async (c) => {
        const w = (await c.query("SELECT gm_user_id FROM world WHERE id = $1", [address.worldId])).rows[0];
        if (!w) throw notFound();
        if (address.campaignId !== undefined && !(await c.query("SELECT 1 FROM campaign WHERE id = $1", [address.campaignId])).rowCount) throw notFound();
        if (address.runId !== undefined
          && !(await c.query("SELECT 1 FROM run WHERE id = $1 AND campaign_id = $2", [address.runId, address.campaignId])).rowCount) throw notFound();
        const me = await byIdIn(c, userId);
        if (!me) throw forbidden("No such account.");
        const level = address.runId !== undefined ? "run" : address.campaignId !== undefined ? "campaign" : "world";
        const admitted = address.runId !== undefined && !!(await c.query(
          "SELECT 1 FROM run_spectator WHERE run_id = $1 AND user_id = $2", [address.runId, userId])).rowCount;
        const joined = level === "campaign" && !!(await c.query(
          "SELECT 1 FROM campaign_player WHERE campaign_id = $1 AND user_id = $2 AND joined_at IS NOT NULL AND withdrawn_at IS NULL", [address.campaignId, userId])).rowCount;
        // F6a1: a player stands at a run while their character is in it.
        const playsHere = level === "run" && !!(await c.query(
          "SELECT 1 FROM player_character WHERE user_id = $1 AND run_id = $2", [userId, address.runId])).rowCount;
        const why = actingRefusal(as, { account: me, level, worldGm: w.gm_user_id, admitted, playsHere, joined });
        if (why) {
          // No standing anywhere in this world: it's as if it didn't exist (API-3: existence isn't leaked).
          const standing = w.gm_user_id === userId || joined || playsHere
            || !!(await c.query("SELECT 1 FROM campaign_player WHERE user_id = $1 AND joined_at IS NOT NULL AND withdrawn_at IS NULL LIMIT 1", [userId])).rowCount
            || !!(await c.query("SELECT 1 FROM run_spectator WHERE user_id = $1 LIMIT 1", [userId])).rowCount;
          throw standing ? forbidden(why.message) : notFound();
        }
        const base = { worldId: address.worldId, userId, as };
        if (address.runId !== undefined) return stampProved<RunScope>({ ...base, level: "run", campaignId: address.campaignId!, runId: address.runId });
        if (address.campaignId !== undefined) return stampProved<CampaignScope>({ ...base, level: "campaign", campaignId: address.campaignId });
        return stampProved<WorldScope>({ ...base, level: "world" });
      });
    },
  } as unknown as ScopesRepository;

  // ── authoring ──

  /** The scope's own layer, and the version folded beneath it (a campaign's pinned world version). */
  const stackOf = async (c: Client, s: AuthoringScope): Promise<{ layer: LayerId; pin: VersionId | null }> => {
    if (s.level === "world") return { layer: await layerId(c, "world", s.worldId), pin: null };
    const row = await campaignRow(c, s);
    return { layer: await layerId(c, "campaign", s.campaignId), pin: row.pinned_world_version_id };
  };
  /**
   * F3d: the versions folded beneath a scope's layer, lowest first: none for a world, its pinned world version for a
   * campaign, and for a run the world version its campaign version was built on, then that campaign version (D12).
   */
  const lowerOf = async (c: Client, s: ReadScope): Promise<{ layer: LayerId; lower: (VersionId | null)[] }> => {
    if (s.level !== "run") { const { layer, pin } = await stackOf(c, s); return { layer, lower: [pin, null] }; }
    const r = (await c.query("SELECT pinned_campaign_version_id AS cv FROM run WHERE id = $1 AND campaign_id = $2", [s.runId, s.campaignId])).rows[0];
    if (!r) throw notFound();
    const wv = r.cv ? (await c.query("SELECT base_version_id FROM version WHERE id = $1", [r.cv])).rows[0]?.base_version_id ?? null : null;
    return { layer: await layerId(c, "run", s.runId), lower: [wv, r.cv ?? null] };
  };

  /**
   * The fold (D12), for one artifact or every artifact of a kind: the pinned version's revision (lower) with the
   * layer's latest revision (upper) laid over it, top-level field by field. A tombstone in either hides it, and it's
   * seen only if its origin layer is in the stack.
   */
  const FOLD = `
    WITH l1 AS (
      SELECT r.* FROM manifest_entry m
      JOIN revision r ON r.world_id = m.world_id AND r.artifact_id = m.artifact_id AND r.layer_id = m.revision_layer_id AND r.number = m.revision_number
      WHERE m.version_id = ($2::uuid[])[1]
    ), l2 AS (
      SELECT r.* FROM manifest_entry m
      JOIN revision r ON r.world_id = m.world_id AND r.artifact_id = m.artifact_id AND r.layer_id = m.revision_layer_id AND r.number = m.revision_number
      WHERE m.version_id = ($2::uuid[])[2]
    ), lower AS (
      SELECT COALESCE(l2.artifact_id, l1.artifact_id) AS artifact_id,
        COALESCE(l1.fields, '{}') || COALESCE(l2.fields, '{}') AS fields,
        CASE WHEN l1.gm_fields IS NULL AND l2.gm_fields IS NULL THEN NULL ELSE COALESCE(l1.gm_fields, '{}') || COALESCE(l2.gm_fields, '{}') END AS gm_fields,
        COALESCE(l1.tombstone, false) OR COALESCE(l2.tombstone, false) AS tombstone, l1.layer_id AS layer1, l2.layer_id AS layer2
      FROM l1 FULL JOIN l2 ON l2.artifact_id = l1.artifact_id
    ), upper AS (
      SELECT DISTINCT ON (artifact_id) * FROM revision WHERE layer_id = $1 ORDER BY artifact_id, number DESC
    )
    SELECT a.id, a.kind, ol.kind AS origin,
      COALESCE(lo.fields, '{}') || COALESCE(up.fields, '{}') AS fields,
      CASE WHEN lo.gm_fields IS NULL AND up.gm_fields IS NULL THEN NULL
           ELSE COALESCE(lo.gm_fields, '{}') || COALESCE(up.gm_fields, '{}') END AS gm_fields,
      COALESCE(up.number, 0) AS base,
      (a.origin_layer_id <> $1 AND up.artifact_id IS NOT NULL AND NOT up.tombstone
        AND (up.fields <> '{}'::jsonb OR up.gm_fields IS NOT NULL OR EXISTS (
          SELECT 1 FROM (SELECT DISTINCT ON (kind, to_artifact_id) tombstone, attrs FROM link WHERE layer_id = $1 AND from_artifact_id = a.id
            ORDER BY kind, to_artifact_id, created_at DESC, number DESC) own WHERE NOT (tombstone AND COALESCE(attrs @> '{"undo":true}'::jsonb, false))))) AS overlaid
    FROM artifact a
    JOIN layer ol ON ol.world_id = a.world_id AND ol.id = a.origin_layer_id
    LEFT JOIN lower lo ON lo.artifact_id = a.id
    LEFT JOIN upper up ON up.artifact_id = a.id
    WHERE NOT COALESCE(lo.tombstone, false) AND NOT COALESCE(up.tombstone, false)
      AND ((a.origin_layer_id = $1 AND up.artifact_id IS NOT NULL) OR lo.layer1 = a.origin_layer_id OR lo.layer2 = a.origin_layer_id)`;

  /** Links folded the same way: per (from, kind, to), the layer's latest row over the pinned version's; order by number. */
  const LINKS = `
    WITH lower AS (
      SELECT DISTINCT ON (l.from_artifact_id, l.kind, l.to_artifact_id) l.* FROM manifest_link ml JOIN link l ON l.world_id = ml.world_id AND l.id = ml.link_id
      WHERE ml.version_id = ANY($2::uuid[]) AND l.from_artifact_id = ANY($3) AND NOT (l.tombstone AND COALESCE(l.attrs @> '{"undo":true}'::jsonb, false))
      ORDER BY l.from_artifact_id, l.kind, l.to_artifact_id, array_position($2::uuid[], ml.version_id) DESC, l.created_at DESC, l.number DESC
    ), upper AS (
      SELECT * FROM (SELECT DISTINCT ON (from_artifact_id, kind, to_artifact_id) * FROM link
        WHERE layer_id = $1 AND from_artifact_id = ANY($3)
        ORDER BY from_artifact_id, kind, to_artifact_id, created_at DESC, number DESC) latest
      WHERE NOT (tombstone AND COALESCE(attrs @> '{"undo":true}'::jsonb, false))
    ), folded AS (
      SELECT COALESCE(u.id, lo.id) AS id, COALESCE(u.from_artifact_id, lo.from_artifact_id) AS from_id,
        COALESCE(u.kind, lo.kind) AS kind, COALESCE(u.to_artifact_id, lo.to_artifact_id) AS to_id,
        CASE WHEN u.id IS NULL THEN lo.attrs ELSE u.attrs END AS attrs, COALESCE(u.gm_only, lo.gm_only) AS gm_only,
        COALESCE(u.tombstone, lo.tombstone) AS tombstone, COALESCE(u.number, lo.number) AS number,
        COALESCE(u.layer_id, lo.layer_id) AS layer_id
      FROM lower lo FULL JOIN upper u
        ON u.from_artifact_id = lo.from_artifact_id AND u.kind = lo.kind AND u.to_artifact_id = lo.to_artifact_id
    )
    SELECT f.*, l.kind AS layer_kind FROM folded f JOIN layer l ON l.id = f.layer_id
    WHERE NOT f.tombstone ORDER BY f.from_id, f.number`;

  const folded = async (c: Client, s: ReadScope, where: string, params: unknown[]): Promise<FoldedArtifact[]> => {
    const { layer, lower } = await lowerOf(c, s);
    const { rows } = await c.query(`${FOLD} ${where}`, [layer, lower, ...params]);
    if (!rows.length) return [];
    const links = new Map<string, FoldedLink[]>();
    for (const l of (await c.query(LINKS, [layer, lower.filter(Boolean), rows.map((r) => r.id)])).rows) {
      const list = links.get(l.from_id) ?? [];
      list.push({ id: l.id, kind: l.kind, to: l.to_id, attrs: l.attrs, gmOnly: l.gm_only, layer: l.layer_kind });
      links.set(l.from_id, list);
    }
    return rows.map((r) => ({
      id: r.id, kind: r.kind, origin: r.origin, fields: r.fields, gmFields: r.gm_fields, links: links.get(r.id) ?? [], base: r.base,
      overlaid: r.overlaid,
    }));
  };
  const getIn = async (c: Client, s: ReadScope, id: ArtifactId, kind?: ArtifactKind) =>
    isId(id) ? (await folded(c, s, "AND a.id = $3 AND ($4::artifact_kind IS NULL OR a.kind = $4)", [id, kind ?? null]))[0] : undefined;
  const visible = async (c: Client, s: AuthoringScope, id: ArtifactId, kind?: ArtifactKind) => {
    const f = await getIn(c, s, id, kind);
    if (!f) throw notFound();
    return f;
  };
  const checkFields = (kind: ArtifactKind, f: unknown, partial = false) => {
    if (f === undefined) return;
    const problems = fieldProblems(kind, f, partial);
    if (problems) throw invalid(problems);
  };
  const checkGmFields = (f: ArtifactFields | undefined) => {
    if (f === undefined) return;
    const parsed = ArtifactFields.safeParse(f);
    if (!parsed.success) throw invalid(parsed.error.issues.map((i) => i.message).join("; "));
  };
  const checkLinks = async (c: Client, s: AuthoringScope, ls: LinkInput[] | undefined) => {
    for (const l of ls ?? []) {
      // The world's media is the same in all of its campaigns, whatever version they're on.
      if (s.level === "campaign" && isId(l.to) && (await c.query(
        `SELECT 1 FROM artifact a JOIN layer l ON l.world_id = a.world_id AND l.id = a.origin_layer_id AND l.kind = 'world'
         WHERE a.world_id = $1 AND a.id = $2 AND a.kind = 'media'
           AND NOT (SELECT r.tombstone FROM revision r WHERE r.world_id = a.world_id AND r.artifact_id = a.id AND r.layer_id = a.origin_layer_id ORDER BY r.number DESC LIMIT 1)`,
        [s.worldId, l.to])).rows.length) continue;
      await visible(c, s, l.to);
    }
  };
  /** A row per link the layer changed on the artifact, saying it no longer does (giving back, F2d and F3d). */
  const undoLinks = async (c: Client, s: Scope, layer: LayerId, id: ArtifactId) => {
    const own = (await c.query(
      `SELECT kind, to_artifact_id, gm_only FROM (SELECT DISTINCT ON (kind, to_artifact_id) * FROM link WHERE layer_id = $1 AND from_artifact_id = $2
         ORDER BY kind, to_artifact_id, created_at DESC, number DESC) own WHERE NOT (tombstone AND COALESCE(attrs @> '{"undo":true}'::jsonb, false))`, [layer, id])).rows;
    for (const l of own)
      await c.query(
        `INSERT INTO link (world_id, layer_id, id, from_artifact_id, kind, to_artifact_id, attrs, gm_only, tombstone, number)
         VALUES ($1, $2, $3, $4, $5, $6, '{"undo":true}'::jsonb, $7, true, 0)`,
        [s.worldId, layer, newId<LinkId>(), id, l.kind, l.to_artifact_id, l.gm_only]);
  };
  const writeRevision = (c: Client, s: Scope, a: ArtifactId, layer: LayerId, n: number, fields: object, gm: object | null, tombstone = false) =>
    c.query(
      `INSERT INTO revision (world_id, artifact_id, layer_id, number, fields, gm_fields, shape_version, tombstone, author_user_id)
       VALUES ($1, $2, $3, $4, $5, $6, 1, $7, $8)`,
      [s.worldId, a, layer, n, fields, gm, tombstone, s.userId]);
  const writeLinks = async (c: Client, s: Scope, layer: LayerId, from: ArtifactId, want: LinkInput[], current: FoldedLink[]) => {
    const key = (kind: string, to: string) => `${kind}|${to}`;
    const wanted = new Set(want.map((l) => key(l.kind, l.to)));
    const insert = (kind: string, to: string, attrs: unknown, gmOnly: boolean, tombstone: boolean, n: number) =>
      c.query(
        `INSERT INTO link (world_id, layer_id, id, from_artifact_id, kind, to_artifact_id, attrs, gm_only, tombstone, number)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [s.worldId, layer, newId<LinkId>(), from, kind, to, attrs === undefined ? null : JSON.stringify(attrs), gmOnly, tombstone, n]);
    for (const l of current) if (!wanted.has(key(l.kind, l.to))) await insert(l.kind, l.to, null, l.gmOnly, true, 0);
    for (const [i, l] of want.entries()) await insert(l.kind, l.to, l.attrs, l.gmOnly ?? false, false, i + 1);
  };

  /**
   * F3c: a joined player's reads (making their character). The authoring queries read the tables, which their database
   * role can't; so they run as the application in the world in scope, and every GM-only part is dropped before the
   * answer leaves the store.
   */
  const readAs = <T>(s: ReadScope, fn: (c: Client) => Promise<T>) =>
    s.as === "player" ? ctx({ worldId: s.worldId, userId: s.userId }, fn) : scoped(s, fn);
  const forPlayer = (s: ReadScope, f: FoldedArtifact): FoldedArtifact =>
    s.as === "player" ? { ...f, gmFields: null, links: f.links.filter((l) => !l.gmOnly) } : f;
  /** F3c2: the scope's own joined row in its campaign (run as the application; the proof checked they've joined). */
  const myRow = async (c: Client, s: CampaignScope) => {
    const p = (await c.query(`SELECT cp.*, pc.run_id AS tavern_run_id, pc.run_joined_at AS tavern_run_joined_at, pc.stash AS tavern_stash FROM campaign_player cp
      LEFT JOIN character_loadout cl ON cl.artifact_id = cp.character_id LEFT JOIN player_character pc ON pc.id = cl.character_id WHERE cp.campaign_id = $1 AND cp.user_id = $2`, [s.campaignId, s.userId])).rows[0];
    if (s.as !== "player" || !p?.joined_at || p.withdrawn_at) throw forbidden("You haven't joined this campaign.");
    return p;
  };
  const placeOf = (p: Record<string, any>): PlayerPlace => ({
    characterId: p.character_id ?? null, healthDice: p.health_dice ?? null, healthRolls: p.health_rolls ?? null,
    invitedAt: p.invited_at, joinedAt: p.joined_at ?? null, healthRolledAt: p.health_rolled_at ?? null, characterMadeAt: p.character_made_at ?? null, characterApprovedAt: p.character_approved_at ?? null,
    stash: { ...(p.tavern_stash ?? p.stash ?? {}) }, runId: p.tavern_run_id ?? null, runJoinedAt: p.tavern_run_joined_at ?? null,
    invitedTo: p.run_id ? { runId: p.run_id, mode: p.character_mode ?? "either", at: p.run_joined_at } : null,
  });
  const authoring: UntypedAuthoring = {
    create: (s, input) => scoped(s, async (c) => {
      await asGm(c, s);
      notInRun(s);
      checkFields(input.kind, input.fields);
      checkGmFields(input.gmFields);
      await checkLinks(c, s, input.links);
      const { layer } = await stackOf(c, s);
      const id = newId<ArtifactId>();
      await c.query("INSERT INTO artifact (world_id, id, kind, origin_layer_id, author_user_id, author_role) VALUES ($1, $2, $3, $4, $5, 'gm')",
        [s.worldId, id, input.kind, layer, s.userId]);
      await writeRevision(c, s, id, layer, 1, input.fields, input.gmFields ?? null);
      await writeLinks(c, s, layer, id, input.links ?? [], []);
      return (await getIn(c, s, id))!;
    }),
    revise: (s, kind, id, base, change) => scoped(s, async (c) => {
      await asGm(c, s);
      notInRun(s);
      const f = await visible(c, s, id, kind);
      const { layer } = await stackOf(c, s);
      const origin = (await c.query("SELECT origin_layer_id FROM artifact WHERE id = $1", [id])).rows[0].origin_layer_id;
      if (origin !== layer && NOT_OVERLAID.includes(f.kind)) throw refused("not-overlaid", `A ${f.kind} can't be changed outside the layer that made it.`);
      if (base !== f.base) throw conflict();
      checkFields(f.kind, change.fields, true);
      checkGmFields(change.gmFields);
      await checkLinks(c, s, change.links);
      // A revision holds the layer's whole contribution: the change over that layer's previous revision.
      const prev = (await c.query("SELECT fields, gm_fields FROM revision WHERE layer_id = $1 AND artifact_id = $2 AND number = $3", [layer, id, base])).rows[0];
      const gm = change.gmFields || prev?.gm_fields ? { ...(prev?.gm_fields ?? {}), ...(change.gmFields ?? {}) } : null;
      await writeRevision(c, s, id, layer, base + 1, { ...(prev?.fields ?? {}), ...(change.fields ?? {}) }, gm);
      if (change.links) await writeLinks(c, s, layer, id, change.links, f.links);
      return (await getIn(c, s, id))!;
    }),
    remove: (s, kind, id, base) => scoped(s, async (c) => {
      await asGm(c, s);
      notInRun(s);
      const f = await visible(c, s, id, kind);
      if (base !== f.base) throw conflict();
      await writeRevision(c, s, id, (await stackOf(c, s)).layer, base + 1, {}, null, true);
    }),
    get: (s, kind, id) => readAs(s, async (c) => { const f = await getIn(c, s, id, kind); return f && forPlayer(s, f); }),
    list: (s, kind: ArtifactKind) => readAs(s, async (c) =>
      (await folded(c, s, "AND a.kind = $3", [kind])).map((f) => forPlayer(s, f)).sort((x, y) => nameOf(x.fields).localeCompare(nameOf(y.fields)) || x.id.localeCompare(y.id))),
    publish: (s, note = null) => scoped(s, async (c) => {
      await asGm(c, s);
      notInRun(s);
      const { layer, pin } = await stackOf(c, s);
      const number = (await c.query("SELECT COALESCE(max(number), 0) + 1 AS n FROM version WHERE layer_id = $1", [layer])).rows[0].n;
      const id = newId<VersionId>();
      await c.query("INSERT INTO version (world_id, id, layer_id, number, base_version_id, published_by, note) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [s.worldId, id, layer, number, s.level === "campaign" ? pin : null, s.userId, note || null]);
      await c.query(
        `INSERT INTO manifest_entry (world_id, version_id, artifact_id, revision_layer_id, revision_number)
         SELECT DISTINCT ON (artifact_id) world_id, $1::uuid, artifact_id, layer_id, number FROM revision WHERE layer_id = $2
         ORDER BY artifact_id, number DESC`, [id, layer]);
      await c.query(
        `INSERT INTO manifest_link (world_id, version_id, link_id)
         SELECT world_id, $1::uuid, id FROM (SELECT DISTINCT ON (from_artifact_id, kind, to_artifact_id) * FROM link WHERE layer_id = $2
           ORDER BY from_artifact_id, kind, to_artifact_id, created_at DESC, number DESC) latest`, [id, layer]);
      return versionView((await c.query(`${VERSIONS} WHERE v.id = $1`, [id])).rows[0]);
    }),
    contents: (s, version) => scoped(s, async (c) => {
      await asGm(c, s);
      const out = new Map<ArtifactId, LayerEntry>();
      const add = (rows: { artifact_id: ArtifactId; kind: ArtifactKind; fields: ArtifactFields; gm_fields: ArtifactFields | null; tombstone: boolean }[]) => {
        for (const r of rows) out.set(r.artifact_id, { kind: r.kind, fields: r.fields, gmFields: r.gm_fields, removed: r.tombstone });
        return out;
      };
      if (version === null) {
        const { layer } = await stackOf(c, s);
        return add((await c.query(
          `SELECT DISTINCT ON (r.artifact_id) r.artifact_id, a.kind, r.fields, r.gm_fields, r.tombstone FROM revision r
           JOIN artifact a ON a.id = r.artifact_id WHERE r.layer_id = $1 ORDER BY r.artifact_id, r.number DESC`, [layer])).rows);
      }
      if (!isId(version) || !(await c.query("SELECT 1 FROM version WHERE id = $1", [version])).rowCount) throw notFound();
      return add((await c.query(
        `SELECT m.artifact_id, a.kind, r.fields, r.gm_fields, r.tombstone FROM manifest_entry m
         JOIN artifact a ON a.id = m.artifact_id
         JOIN revision r ON r.artifact_id = m.artifact_id AND r.layer_id = m.revision_layer_id AND r.number = m.revision_number
         WHERE m.version_id = $1`, [version])).rows);
    }),
    pin: (s, worldVersion) => scoped(s, async (c) => {
      await asGm(c, s);
      await campaignRow(c, s);
      const ok = isId(worldVersion) && (await c.query(
        "SELECT 1 FROM version v JOIN layer l ON l.id = v.layer_id WHERE v.id = $1 AND l.kind = 'world'", [worldVersion])).rowCount;
      if (!ok) throw notFound();
      await c.query("UPDATE campaign SET pinned_world_version_id = $1 WHERE id = $2", [worldVersion, s.campaignId]);
    }),
    versions: (s) => scoped(s, async (c) => {
      const { layer } = await stackOf(c, s);
      return (await c.query(`${VERSIONS} WHERE v.layer_id = $1 ORDER BY v.number DESC`, [layer])).rows.map(versionView);
    }),
    revert: (s, kind, id, base) => scoped(s, async (c) => {
      await asGm(c, s);
      notInRun(s);
      const f = await visible(c, s, id, kind);
      const { layer } = await stackOf(c, s);
      const origin = (await c.query("SELECT origin_layer_id FROM artifact WHERE id = $1", [id])).rows[0].origin_layer_id;
      if (origin === layer) throw refused("not-overlaid", "It was made in this campaign; there's no world's version to go back to.");
      if (base !== f.base) throw conflict();
      await writeRevision(c, s, id, layer, base + 1, {}, null);
      // Its link changes go back too: a row per link the campaign changed says it no longer does (F2d).
      await undoLinks(c, s, layer, id);
      return (await getIn(c, s, id))!;
    }),
  };

  // ── runs: the event store and the run's projection (G4; G0d D19–D22) ──
  const recorded = (r: any): Recorded => ({
    position: r.position, recordedAt: r.recorded_at, gameTime: Number(r.game_time), session: r.session,
    givenBy: r.given_by_user_id ?? null, idempotencyKey: r.idempotency_key, gmOnly: r.gm_only ?? false, event: r.payload,
  });
  const streamFor = async (c: Client, s: RunScope, lock = false) => {
    const { rows } = await c.query(
      `SELECT st.id, st.last_position, st.closed FROM stream st JOIN run r ON r.id = st.run_id
       WHERE st.run_id = $1 AND r.campaign_id = $2${lock ? " FOR UPDATE OF st" : ""}`, [s.runId, s.campaignId]);
    if (!rows[0]) throw notFound();
    return rows[0] as { id: string; last_position: number; closed: boolean };
  };
  const stateOf = async (c: Client, s: RunScope): Promise<RunState> =>
    (await c.query("SELECT state FROM run_state WHERE run_id = $1", [s.runId])).rows[0]?.state ?? EMPTY;
  /** EV7 steps 3–5 in c's transaction, under the stream's row lock (EV8, D20). */
  const appendIn = async (c: Client, s: RunScope, req: AppendRequest): Promise<Appended> => {
    const st = await streamFor(c, s, true);
    const seen = (await c.query("SELECT * FROM event WHERE stream_id = $1 AND idempotency_key = $2 ORDER BY position", [st.id, req.idempotencyKey])).rows;
    if (seen.length) return { position: seen.at(-1).position, events: seen.map(recorded), repeated: true, state: await stateOf(c, s) };
    if (st.closed) throw refused("run-ended", "This run has ended.");
    if (req.expectedPosition !== undefined && req.expectedPosition !== st.last_position) throw refused("stale", "The run has moved on since you looked; look again.");
    let state = await stateOf(c, s);
    const d = req.decide(state);
    if (!d.ok) throw refused(d.reason, d.message);
    const correlation = newId();
    const added: Recorded[] = [];
    let position = st.last_position;
    let closed = false;
    for (const [i, event] of d.events.entries()) {
      const before = state;
      state = foldRun(state, event);
      position += 1;
      const session = before.status === "in-session" || state.status === "in-session" ? state.session : 0;
      const { rows } = await c.query(
        `INSERT INTO event (world_id, stream_id, position, type, game_time, session, given_by_user_id, idempotency_key,
           decision_index, correlation_id, payload, gm_only)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
        [s.worldId, st.id, position, event.type, state.gameTime, session, s.userId, req.idempotencyKey, i, correlation, JSON.stringify(event), gmOnly(event)]);
      added.push(recorded(rows[0]));
      await projectIn(c, s, event);
      if (snapshotAfter(event)) {
        const started = Date.now();
        const json = JSON.stringify(state);
        await c.query(
          `INSERT INTO snapshot (world_id, stream_id, position, rules_version, state, digest, bytes, took_ms)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [s.worldId, st.id, position, RULES_VERSION, json, digest(state), Buffer.byteLength(json), Date.now() - started]);
      }
      closed ||= closes(event);
    }
    await c.query("UPDATE stream SET last_position = $1, closed = $2 WHERE world_id = $3 AND id = $4", [position, closed, s.worldId, st.id]);
    await c.query(
      `INSERT INTO run_state (world_id, run_id, position, rules_version, state) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (world_id, run_id) DO UPDATE SET position = EXCLUDED.position, rules_version = EXCLUDED.rules_version, state = EXCLUDED.state`,
      [s.worldId, s.runId, position, RULES_VERSION, JSON.stringify(state)]);
    await c.query("UPDATE run SET status = $1, game_time = $2 WHERE id = $3", [runStatusOf(state), state.gameTime, s.runId]);
    return { position, events: added, repeated: false, state };
  };
  /** F3d (D22), F5a: what a run's character and discovery events write in the run's layer, in the append's transaction. */
  const projectIn = async (c: Client, s: RunScope, e: RunEvent) => {
    const written = e.type === "RunCharacterWritten" || e.type === "RunDiscoveryWritten" || e.type === "RunObjectiveWritten";
    const removed = e.type === "RunDiscoveryRemoved" || e.type === "RunObjectiveRemoved";
    if (!written && !removed && e.type !== "RunCharacterGivenBack") return;
    const kind = e.type.startsWith("RunDiscovery") ? "discovery" : e.type.startsWith("RunObjective") ? "objective" : "character";
    const layer = await layerId(c, "run", s.runId);
    const id = e.id as ArtifactId;
    if (written && e.made)
      await c.query(`INSERT INTO artifact (world_id, id, kind, origin_layer_id, author_user_id, author_role) VALUES ($1, $2, '${kind}', $3, $4, 'gm') ON CONFLICT DO NOTHING`,
        [s.worldId, id, layer, s.userId]);
    const before = (await getIn(c, s, id))?.links ?? [];
    const number = ((await c.query("SELECT max(number) AS n FROM revision WHERE layer_id = $1 AND artifact_id = $2", [layer, id])).rows[0]?.n ?? 0) + 1;
    if (written) {
      const prev = (await c.query("SELECT fields, gm_fields FROM revision WHERE layer_id = $1 AND artifact_id = $2 AND number = $3", [layer, id, number - 1])).rows[0];
      const gm = e.type !== "RunCharacterWritten" ? { ...(prev?.gm_fields ?? {}), ...e.gmFields } : null;
      await writeRevision(c, s, id, layer, number, { ...(prev?.fields ?? {}), ...e.fields }, gm);
      await writeLinks(c, s, layer, id, e.links.map((l) => ({ kind: l.kind, to: l.to as ArtifactId, gmOnly: l.gmOnly ?? false })), before);
    } else if (removed) {
      await writeRevision(c, s, id, layer, number, {}, null, true);
    } else {
      await writeRevision(c, s, id, layer, number, {}, null);
      await undoLinks(c, s, layer, id);
    }
  };
  const runs: RunsRepository = {
    create: (s, name, startsAt = DEFAULT_START) => scoped(s, async (c) => {
      await asGm(c, s);
      const scope = await makeRun(c, s, name);
      await c.query("INSERT INTO stream (world_id, id, kind, run_id) VALUES ($1, $2, 'run', $3)", [s.worldId, newId(), scope.runId]);
      const appended = await appendIn(c, scope, { idempotencyKey: `create:${scope.runId}`, decide: () => ({ ok: true, events: [{ type: "RunCreated", name, startsAt }] }) });
      return { scope, appended };
    }),
    list: (s) => scoped(s, async (c) => {
      await asGm(c, s);
      await campaignRow(c, s);
      const { rows } = await c.query(
        "SELECT r.id, r.name, rs.state, rs.position FROM run r JOIN run_state rs ON rs.run_id = r.id WHERE r.campaign_id = $1", [s.campaignId]);
      return byName(rows.map((r) => ({ id: r.id, name: r.name, state: r.state, position: r.position })));
    }),
    // F6a1: a player in the run appends what the API decided for them (joining, leaving; their moves later), written as
    // the application (their own role only reads, D24), like their other own writes (joinRun, myRow).
    append: (s, req) => s.as === "player"
      ? ctx({ worldId: s.worldId, userId: s.userId }, (c) => appendIn(c, s, req))
      : scoped(s, async (c) => {
        await asGm(c, s);
        return appendIn(c, s, req);
      }),
    current: (s) => scoped(s, async (c) => {
      const st = await streamFor(c, s);
      return { state: await stateOf(c, s), position: st.last_position };
    }),
    read: (s, after = 0, upTo) => scoped(s, async (c) => {
      const st = await streamFor(c, s);
      const table = s.as === "gm" ? "event" : "player_event";
      const { rows } = await c.query(
        `SELECT * FROM ${table} WHERE stream_id = $1 AND position > $2 AND ($3::int IS NULL OR position <= $3) ORDER BY position`,
        [st.id, after, upTo ?? null]);
      return rows.map(recorded);
    }),
    snapshot: (s, upTo) => scoped(s, async (c) => {
      await asGm(c, s);
      const st = await streamFor(c, s);
      const { rows } = await c.query(
        `SELECT * FROM snapshot WHERE stream_id = $1 AND ($2::int IS NULL OR position <= $2) ORDER BY position DESC LIMIT 1`, [st.id, upTo ?? null]);
      const r = rows[0];
      return r ? { position: r.position, rulesVersion: r.rules_version, state: r.state, digest: r.digest, createdAt: r.created_at } : null;
    }),
  };

  // G6: each media asset's upload state, beside its artifact (the media_upload table).
  const uploadOf = (r: { artifact_id: string; ready: boolean; created_by: string; created_at: Date; original_name: string | null; who?: string | null }): MediaState => ({
    id: r.artifact_id as ArtifactId, status: r.ready ? "ready" : "pending", createdBy: r.created_by as UserId,
    createdByName: r.who ?? null, createdAt: r.created_at.toISOString(), originalName: r.original_name,
  });
  const UPLOADS_GM = "SELECT m.*, coalesce(u.name, u.email) AS who FROM media_upload m LEFT JOIN app_user u ON u.id = m.created_by";
  const media: MediaRepository = {
    pending: (s, id, originalName) => scoped(s, async (c) => {
      await asGm(c, s);
      await c.query("INSERT INTO media_upload (world_id, artifact_id, created_by, original_name) VALUES ($1, $2, $3, $4)", [s.worldId, id, s.userId, originalName]);
      return uploadOf((await c.query(`${UPLOADS_GM} WHERE m.artifact_id = $1`, [id])).rows[0]);
    }),
    ready: (s, id) => scoped(s, async (c) => {
      await asGm(c, s);
      const { rowCount } = await c.query("UPDATE media_upload SET ready = true WHERE artifact_id = $1", [id]);
      if (!rowCount) throw notFound();
      return uploadOf((await c.query(`${UPLOADS_GM} WHERE m.artifact_id = $1`, [id])).rows[0]);
    }),
    states: (s) => scoped(s, async (c) => {
      const sql = s.as === "gm" ? UPLOADS_GM : "SELECT m.* FROM media_upload m";
      return new Map((await c.query(sql)).rows.map((r) => { const u = uploadOf(r); return [u.id, u] as const; }));
    }),
    forget: (s, id) => scoped(s, async (c) => {
      await asGm(c, s);
      await c.query("DELETE FROM media_upload WHERE artifact_id = $1", [id]);
    }),
  };

  const usage: UsageRepository = {
    record: (s, kind, count, bytes) => scoped(s, async (c) => {
      await c.query(`INSERT INTO usage (world_id, day, kind, count, bytes) VALUES ($1, (now() AT TIME ZONE 'UTC')::date, $2, $3, $4)
        ON CONFLICT (world_id, day, kind) DO UPDATE SET count = usage.count + EXCLUDED.count, bytes = usage.bytes + EXCLUDED.bytes`, [s.worldId, kind, count, bytes]);
    }),
    days: (s) => scoped(s, async (c) =>
      (await c.query("SELECT to_char(day, 'YYYY-MM-DD') AS day, kind, count, bytes::float8 AS bytes FROM usage ORDER BY day, kind")).rows),
  };

  // V1: a designer's own systems; row security keeps each to its owner.
  const sysOf = (r: Record<string, unknown>): StoredSystem => ({
    id: r.id as string, ownerId: r.owner_user_id as UserId, name: r.name as string, bundle: r.bundle as Record<string, unknown>,
    startedFrom: (r.started_from as StoredSystem["startedFrom"]) ?? null, revision: r.revision as number, createdAt: r.created_at as Date, updatedAt: r.updated_at as Date,
  });
  const systems: SystemsRepository = {
    mine: (owner) => ctx({ userId: owner }, async (c) => (await c.query("SELECT * FROM designed_system ORDER BY created_at DESC")).rows.map(sysOf)),
    byId: (owner, id) => ctx({ userId: owner }, async (c) => { const r = (await c.query("SELECT * FROM designed_system WHERE id = $1", [id])).rows[0]; return r && sysOf(r); }),
    create: (s) => ctx({ userId: s.ownerId }, async (c) => sysOf((await c.query(
      "INSERT INTO designed_system (id, owner_user_id, name, bundle, started_from, revision) VALUES ($1, $2, $3, $4, $5, 1) RETURNING *",
      [s.id, s.ownerId, s.name, JSON.stringify(s.bundle), s.startedFrom ? JSON.stringify(s.startedFrom) : null])).rows[0])),
    change: (owner, id, revision, to) => ctx({ userId: owner }, async (c) => {
      const now = (await c.query("SELECT revision FROM designed_system WHERE id = $1 FOR UPDATE", [id])).rows[0];
      if (!now) throw notFound("There's no such system.");
      if (now.revision !== revision) throw conflict("This system was changed since you opened it. Reload to see the change.");
      return sysOf((await c.query(
        "UPDATE designed_system SET name = coalesce($2, name), bundle = coalesce($3, bundle), revision = revision + 1, updated_at = now() WHERE id = $1 RETURNING *",
        [id, to.name ?? null, to.bundle ? JSON.stringify(to.bundle) : null])).rows[0]);
    }),
  };

  return { accounts, scopes, authoring: typedByKind(authoring), runs, media, usage, systems };
}
