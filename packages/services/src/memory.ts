/**
 * In-memory accounts, scopes and authoring (G1 task 11): the same contracts as PostgreSQL's, for the services' own
 * tests (g0-proofs section 2). It keeps the same rules the database enforces (append-only revisions, tombstones,
 * unique names, the world in every lookup), so a test that passes here means the same there.
 */
import { closes, DEFAULT_START, EMPTY, fold as foldRun, gmOnly, RULES_VERSION, snapshotAfter, type RunEvent, type RunState } from "@wanderlust/engine/run";
import type { MediaRepository, MediaState } from "./media.ts";
import { today, type UsageDay, type UsageRepository } from "./usage.ts";
import type { StoredSystem, SystemsRepository } from "./systems.ts";
import { digest, runStatusOf, type Appended, type AppendRequest, type Recorded, type RunsRepository, type Snapshot } from "./runs.ts";
import {
  ArtifactFields,
  NOT_OVERLAID,
  fieldProblems,
  type AccountRole,
  type ArtifactId,
  type ArtifactKind,
  type AuthorRole,
  type CampaignId,
  type InvitationId,
  type Json,
  type LayerId,
  type LayerKind,
  type LinkId,
  type RunId,
  type RunStatus,
  type UserId,
  type VersionId,
  type WorldId,
  TURN_OF_THE_CENTURY,
} from "@wanderlust/domain";
import { actingRefusal } from "./access.ts";
import type { Account, AccountsRepository, Invitation } from "./accounts.ts";
import { typedByKind, type FoldedArtifact, type FoldedLink, type LayerEntry, type LinkInput, type PublishedVersion, type UntypedAuthoring } from "./authoring.ts";
import { conflict, forbidden, invalid, notFound, refused } from "./errors.ts";
import { newId } from "./ids.ts";
import { stampProved, type Acting, type Address, type AuthoringScope, type CampaignScope, type ReadScope, type RunScope, type Scope, type WorldScope } from "./scope.ts";
import type { CampaignPlayerRow, CampaignSummary, InvitedCampaign, OpenedLast, PlayerPlace, RunInvitation, RunSummary, ScopesRepository, WorldSummary } from "./scopes.ts";

type User = { id: UserId; email: string; name: string | null; roles: Set<AccountRole>; auth0Subject: string | null; removedAt: Date | null };
type Layer = { worldId: WorldId; id: LayerId; kind: LayerKind; scopeId: string; parent: LayerId | null };
type World = { id: WorldId; name: string; namingTheme: string | null; systemId: string; gmUserId: UserId; layer: LayerId };
type Campaign = { worldId: WorldId; id: CampaignId; name: string; pin: VersionId | null; layer: LayerId };
type Run = { worldId: WorldId; id: RunId; campaignId: CampaignId; name: string; status: RunStatus; pin: VersionId | null; layer: LayerId };
type Artifact = { worldId: WorldId; id: ArtifactId; kind: ArtifactKind; origin: LayerId; author: UserId; authorRole: AuthorRole };
type Revision = { worldId: WorldId; artifactId: ArtifactId; layer: LayerId; number: number; fields: ArtifactFields; gmFields: ArtifactFields | null; tombstone: boolean };
type Link = { worldId: WorldId; layer: LayerId; id: LinkId; from: ArtifactId; kind: string; to: ArtifactId; attrs: Json | null; gmOnly: boolean; tombstone: boolean; number: number };
type Version = { worldId: WorldId; id: VersionId; layer: LayerId; number: number; publishedAt: Date; base: VersionId | null; note: string | null; revisions: Map<ArtifactId, Revision>; links: Link[] };

const sortedRoles = (roles: Iterable<AccountRole>) => [...new Set(roles)].sort();
const nameOf = (f: ArtifactFields | undefined) => (typeof f?.name === "string" ? f.name : "");
const linkKey = (l: { from: ArtifactId; kind: string; to: ArtifactId }) => `${l.from}|${l.kind}|${l.to}`;

export function inMemoryRepositories() {
  const users = new Map<UserId, User>();
  const invitations = new Map<InvitationId, Invitation>();
  const worlds = new Map<WorldId, World>();
  const starterClaimed = new Set<WorldId>(); // F2a: worlds given the starter library
  const campaigns = new Map<CampaignId, Campaign>();
  const runs = new Map<RunId, Run>();
  const watchers = new Map<RunId, Set<UserId>>(); // run_spectator
  const layers = new Map<LayerId, Layer>();
  const artifacts = new Map<ArtifactId, Artifact>();
  const revisions: Revision[] = [];
  const links: Link[] = [];
  const versions = new Map<VersionId, Version>();

  // ── accounts ──
  const clean = (name: string | null | undefined) => name?.trim() || null;
  const account = (u: User): Account => ({ id: u.id, email: u.email, roles: sortedRoles(u.roles), name: u.name, auth0Subject: u.auth0Subject, removedAt: u.removedAt });
  const byEmail = (email: string) => [...users.values()].find((u) => u.email.toLowerCase() === email.toLowerCase());
  const user = (id: UserId) => {
    const u = users.get(id);
    if (!u) throw notFound("No such account.");
    return u;
  };
  const adminsLeft = () => [...users.values()].filter((u) => u.roles.has("admin") && !u.removedAt).length;
  const makeUser = (email: string, roles: AccountRole[], name: string | null = null) => {
    if (byEmail(email)) throw conflict("That email already has an account.");
    const u: User = { id: newId<UserId>(), email, roles: new Set(roles), name: clean(name), auth0Subject: null, removedAt: null };
    users.set(u.id, u);
    return u;
  };

  const accounts: AccountsRepository = {
    async create(email, roles, name) {
      return account(makeUser(email, roles, name));
    },
    async rename(id, name) {
      const u = user(id);
      u.name = clean(name);
      return account(u);
    },
    async byId(id) {
      const u = users.get(id);
      return u && account(u);
    },
    async byEmail(email) {
      const u = byEmail(email);
      return u && account(u);
    },
    async list() {
      return [...users.values()].map(account).sort((a, b) => a.email.localeCompare(b.email));
    },
    async grant(id, role) {
      user(id).roles.add(role);
    },
    async revoke(id, role) {
      const u = user(id);
      if (role === "admin" && u.roles.has("admin") && !u.removedAt && adminsLeft() <= 1) throw refused("last-admin", "There must always be an admin.");
      u.roles.delete(role);
    },
    async remove(id) {
      const u = user(id);
      if (u.roles.has("admin") && !u.removedAt && adminsLeft() <= 1) throw refused("last-admin", "There must always be an admin.");
      u.removedAt ??= new Date();
    },
    async invite(invitedBy, email, roles, name) {
      user(invitedBy);
      const u = makeUser(email, roles, name);
      const inv: Invitation = { id: newId<InvitationId>(), email, roles: sortedRoles(roles), invitedBy, userId: u.id, createdAt: new Date(), sentAt: null, acceptedAt: null };
      invitations.set(inv.id, inv);
      return { ...inv };
    },
    async invitations() {
      return [...invitations.values()].map((i) => ({ ...i }));
    },
    async markSent(id) {
      const i = invitations.get(id);
      if (!i) throw notFound();
      i.sentAt ??= new Date();
    },
    async markAccepted(id) {
      const i = invitations.get(id);
      if (!i) throw notFound();
      i.acceptedAt ??= new Date();
    },
    async revokeInvitation(id) {
      const i = invitations.get(id);
      if (!i) throw notFound();
      const u = users.get(i.userId);
      if (i.acceptedAt || u?.auth0Subject) throw refused("accepted", "That invitation has been accepted; remove the account instead.");
      invitations.delete(id);
      if (u) for (const all of players.values()) all.delete(u.id); // its campaign places go with it (F3c)
      if (u && ![...watchers.values()].some((s) => s.has(u.id))) users.delete(u.id);
      else if (u) u.removedAt ??= new Date();
    },
    async bySubject(subject) {
      const u = [...users.values()].find((x) => x.auth0Subject === subject);
      return u && account(u);
    },
    async linkSubject(id, subject) {
      const u = user(id);
      if (u.auth0Subject === subject) return account(u);
      if (u.auth0Subject) throw conflict("That account is linked to another sign-in.");
      if ([...users.values()].some((x) => x.auth0Subject === subject)) throw conflict("That sign-in is linked to another account.");
      u.auth0Subject = subject;
      return account(u);
    },
    async firstAdmin(email) {
      if (adminsLeft() > 0) return undefined;
      const u = byEmail(email) ?? makeUser(email.toLowerCase(), []);
      u.roles.add("admin").add("gm");
      return account(u);
    },
  };

  // ── scopes ──
  const makeLayer = (worldId: WorldId, kind: LayerKind, scopeId: string, parent: LayerId | null) => {
    const l: Layer = { worldId, id: newId<LayerId>(), kind, scopeId, parent };
    layers.set(l.id, l);
    return l.id;
  };
  const worldOf = (worldId: WorldId) => {
    const w = worlds.get(worldId);
    if (!w) throw notFound();
    return w;
  };
  const latestVersion = (layer: LayerId) =>
    [...versions.values()].filter((v) => v.layer === layer).sort((a, b) => b.number - a.number)[0] ?? null;
  /** F3d: a run's layer is written only by its events (decision 11); authoring there is refused. */
  const notInRun = (scope: Scope) => {
    if (scope.level === "run") throw refused("run-events", "A run's changes are made in the run, not by authoring.");
  };
  const asGm = (scope: Scope) => {
    if (scope.as !== "gm" || worldOf(scope.worldId).gmUserId !== scope.userId) throw forbidden("Only the world's GM can do that.");
  };
  const campaignOf = (scope: { worldId: WorldId; campaignId: CampaignId }) => {
    const c = campaigns.get(scope.campaignId);
    if (!c || c.worldId !== scope.worldId) throw notFound();
    return c;
  };

  const runOf = (scope: { worldId: WorldId; campaignId: CampaignId; runId: RunId }) => {
    const r = runs.get(scope.runId);
    if (!r || r.worldId !== scope.worldId || r.campaignId !== scope.campaignId) throw notFound();
    return r;
  };
  const opened = new Map<UserId, OpenedLast>();
  const players = new Map<CampaignId, Map<UserId, CampaignPlayerRow>>(); // F3c
  const rolls = new Map<string, { dice: string; rolls: number[]; at: Date }>(); // F3c2: campaign:user → their health roll
  const made = new Map<string, Date>(); // F3c2b: campaign:user → when they made their character
  /** F6a1a: the Tavern's characters (player_character, character_loadout). */
  type Tavern = { worldId: WorldId; userId: UserId; madeAt: Date; stash: Record<string, number>; health: { dice: string; rolls: number[]; at: Date }; campaignId: CampaignId | null; runId: RunId | null; runJoinedAt: Date | null; loadouts: { campaignId: CampaignId; artifactId: ArtifactId }[] };
  const tavern = new Map<ArtifactId, Tavern>();
  /** The Tavern character whose loadout in this campaign is the player's character there (F3c's). */
  const tavernOf = (p: CampaignPlayerRow) => (p.characterId ? [...tavern.values()].find((t) => t.loadouts.some((l) => l.artifactId === p.characterId)) : undefined);
  const stashes = new Map<string, Record<string, number>>(); // Tavern stash: campaign:user → item → count
  const placeOf = (scope: CampaignScope, p: CampaignPlayerRow): PlayerPlace => {
    const key = `${scope.campaignId}:${scope.userId}`, r = rolls.get(key);
    return {
      characterId: p.characterId ?? null, healthDice: r?.dice ?? null, healthRolls: r ? [...r.rolls] : null,
      invitedAt: p.invitedAt, joinedAt: p.joinedAt, healthRolledAt: r?.at ?? null, characterMadeAt: made.get(key) ?? null, characterApprovedAt: p.characterApprovedAt ?? null,
      stash: { ...(tavernOf(p)?.stash ?? stashes.get(key) ?? {}) }, runId: tavernOf(p)?.runId ?? null, runJoinedAt: tavernOf(p)?.runJoinedAt ?? null, invitedTo: p.invitedTo ? { ...p.invitedTo } : null,
    };
  };
  /** F3c2: the scope's own joined place in its campaign (the proof already checked they've joined). */
  const myRow = (scope: CampaignScope) => {
    const p = players.get(scope.campaignId)?.get(scope.userId);
    if (scope.as !== "player" || !p?.joinedAt || p.withdrawnAt) throw forbidden("You haven't joined this campaign.");
    return p;
  };

  const scopes: ScopesRepository = {
    async createWorld(gm, name, namingTheme = null, systemId = TURN_OF_THE_CENTURY) {
      user(gm);
      const id = newId<WorldId>();
      worlds.set(id, { id, name, namingTheme, systemId, gmUserId: gm, layer: makeLayer(id, "world", id, null) });
      return stampProved<WorldScope>({ level: "world", worldId: id, userId: gm, as: "gm" });
    },
    async watching(user) {
      return [...runs.values()].filter((r) => watchers.get(r.id)?.has(user))
        .map((r) => ({ worldId: r.worldId, campaignId: r.campaignId, runId: r.id, runName: r.name, worldName: worlds.get(r.worldId)!.name, status: streams.get(r.id)?.state.status ?? "not-started", session: streams.get(r.id)?.state.session ?? 0 }))
        .sort((a, b) => a.runName.localeCompare(b.runName));
    },
    async worldsOf(gm) {
      return [...worlds.values()].filter((w) => w.gmUserId === gm).map(summary).sort((a, b) => a.name.localeCompare(b.name));
    },
    async world(scope) {
      return summary(worldOf(scope.worldId));
    },
    async createCampaign(scope, name) {
      asGm(scope);
      const w = worldOf(scope.worldId);
      const id = newId<CampaignId>();
      campaigns.set(id, { worldId: w.id, id, name, pin: latestVersion(w.layer)?.id ?? null, layer: makeLayer(w.id, "campaign", id, w.layer) });
      return stampProved<CampaignScope>({ level: "campaign", worldId: w.id, campaignId: id, userId: scope.userId, as: scope.as });
    },
    async campaigns(scope) {
      return [...campaigns.values()].filter((c) => c.worldId === scope.worldId).map(campaignSummary).sort((a, b) => a.name.localeCompare(b.name));
    },
    async campaign(scope) {
      return campaignSummary(campaignOf(scope));
    },
    async createRun(scope, name) {
      asGm(scope);
      const c = campaignOf(scope);
      const id = newId<RunId>();
      runs.set(id, { worldId: c.worldId, id, campaignId: c.id, name, status: "set-up", pin: latestVersion(c.layer)?.id ?? null, layer: makeLayer(c.worldId, "run", id, c.layer) });
      return stampProved<RunScope>({ level: "run", worldId: c.worldId, campaignId: c.id, runId: id, userId: scope.userId, as: scope.as });
    },
    async rename(scope, name) {
      asGm(scope);
      if (scope.level === "run") runOf(scope).name = name;
      else if (scope.level === "campaign") campaignOf(scope).name = name;
      else worldOf(scope.worldId).name = name;
    },
    async repin(scope, version) {
      asGm(scope);
      const r = runOf(scope);
      const v = versions.get(version);
      if (!v || v.layer !== campaignOf(scope).layer) throw notFound();
      r.pin = v.id;
    },
    async open(user, o) {
      const was = opened.get(user) ?? { worldId: null, campaignId: null, runId: null };
      opened.set(user, { worldId: o.worldId, campaignId: o.campaignId ?? was.campaignId, runId: o.runId ?? was.runId });
    },
    async openedLast(user) {
      return opened.get(user) ?? { worldId: null, campaignId: null, runId: null };
    },
    async claimStarterEffects(scope) {
      asGm(scope);
      if (starterClaimed.has(scope.worldId)) return false;
      starterClaimed.add(scope.worldId);
      return true;
    },
    async runs(scope) {
      return [...runs.values()].filter((r) => r.worldId === scope.worldId && r.campaignId === scope.campaignId).map(runSummary).sort((a, b) => a.name.localeCompare(b.name));
    },
    async invitePlayer(scope: CampaignScope, userId: UserId, toRun?: RunInvitation) {
      asGm(scope);
      campaignOf(scope);
      if (!users.get(userId)) throw notFound("No such account.");
      const all = players.get(scope.campaignId) ?? new Map<UserId, CampaignPlayerRow>();
      const was = all.get(userId);
      if (toRun) { const r = runs.get(toRun.runId); if (!r || r.campaignId !== scope.campaignId || r.worldId !== scope.worldId) throw notFound(); }
      if (!was || was.withdrawnAt) all.set(userId, { userId, invitedBy: scope.userId, invitedAt: new Date(), joinedAt: null, withdrawnAt: null, characterId: null });
      if (toRun) all.get(userId)!.invitedTo = { ...toRun, at: new Date() };
      players.set(scope.campaignId, all);
    },
    async withdrawPlayer(scope: CampaignScope, userId: UserId) {
      asGm(scope);
      campaignOf(scope);
      const p = players.get(scope.campaignId)?.get(userId);
      if (!p || p.withdrawnAt) return;
      if (p.joinedAt) throw refused("joined", "They've already joined.");
      p.withdrawnAt = new Date();
    },
    async approveCharacter(scope: CampaignScope, userId: UserId) {
      asGm(scope);
      campaignOf(scope);
      const p = players.get(scope.campaignId)?.get(userId);
      if (!p || p.withdrawnAt || !p.characterId) throw refused("no-character", "They haven't made a character in this campaign yet.");
      p.characterApprovedAt = new Date();
    },
    async campaignPlayers(scope: CampaignScope) {
      asGm(scope);
      campaignOf(scope);
      return [...(players.get(scope.campaignId)?.values() ?? [])].map((p) => ({ ...p })).sort((a, b) => +a.invitedAt - +b.invitedAt);
    },
    async invitedTo(userId: UserId) {
      const out: InvitedCampaign[] = [];
      for (const [cid, all] of players) {
        const p = all.get(userId);
        const c = campaigns.get(cid);
        if (!p || p.withdrawnAt || !c) continue;
        const w = worldOf(c.worldId);
        out.push({ worldId: w.id, worldName: w.name, campaignId: c.id, campaignName: c.name, gmUserId: w.gmUserId, invitedAt: p.invitedAt, joinedAt: p.joinedAt });
      }
      return out.sort((a, b) => a.campaignName.localeCompare(b.campaignName));
    },
    async myPlace(scope: CampaignScope) {
      const p = myRow(scope);
      return placeOf(scope, p);
    },
    async recordHealthRoll(scope: CampaignScope, dice: string, got: number[]) {
      myRow(scope);
      const key = `${scope.campaignId}:${scope.userId}`;
      if (rolls.has(key)) throw refused("rolled", "You've rolled your health already.");
      rolls.set(key, { dice, rolls: [...got], at: new Date() });
      return placeOf(scope, myRow(scope));
    },
    async createPlayerCharacter(scope: CampaignScope, input: { fields: ArtifactFields; links?: LinkInput[]; unrolled?: boolean }) {
      const p = myRow(scope);
      if (p.characterId) throw refused("made", "You've made your character in this campaign already.");
      if (!input.unrolled && !rolls.has(`${scope.campaignId}:${scope.userId}`)) throw refused("not-rolled", "Roll your health first.");
      checkFields("character", input.fields);
      checkLinks(scope, input.links);
      const layer = layerOf(scope);
      const a: Artifact = { worldId: scope.worldId, id: newId<ArtifactId>(), kind: "character", origin: layer.id, author: scope.userId, authorRole: "player" };
      checkName(a, nameOf(input.fields));
      artifacts.set(a.id, a);
      revisions.push({ worldId: a.worldId, artifactId: a.id, layer: layer.id, number: 1, fields: { ...input.fields }, gmFields: null, tombstone: false });
      writeLinks(a.worldId, layer.id, a.id, input.links ?? [], []);
      p.characterId = a.id;
      made.set(`${scope.campaignId}:${scope.userId}`, new Date());
      tavern.set(a.id, { worldId: scope.worldId, userId: scope.userId, madeAt: new Date(), stash: {}, health: { ...(rolls.get(`${scope.campaignId}:${scope.userId}`) ?? { dice: "", rolls: [], at: new Date() }) }, campaignId: null, runId: null, runJoinedAt: null, loadouts: [{ campaignId: scope.campaignId, artifactId: a.id }] });
      return fold(scope, a)!;
    },
    async bringCharacter(scope: CampaignScope, id: ArtifactId, input: { fields: ArtifactFields; links?: LinkInput[] } | null) {
      const p = myRow(scope);
      if (p.characterId) throw refused("made", "You've made your character in this campaign already.");
      const t = tavern.get(id);
      if (!t || t.userId !== scope.userId || t.worldId !== scope.worldId) throw notFound();
      if (t.runId) throw refused("in-a-run", "That character is in another run: leave it first.");
      const key = `${scope.campaignId}:${scope.userId}`;
      const back = t.loadouts.find((l) => l.campaignId === scope.campaignId);
      let a: Artifact;
      if (back) a = artifacts.get(back.artifactId)!;
      else {
        if (!input) throw refused("choose", "Choose what your character is in this campaign.");
        checkFields("character", input.fields);
        checkLinks(scope, input.links);
        const layer = layerOf(scope);
        a = { worldId: scope.worldId, id: newId<ArtifactId>(), kind: "character", origin: layer.id, author: scope.userId, authorRole: "player" };
        checkName(a, nameOf(input.fields));
        artifacts.set(a.id, a);
        revisions.push({ worldId: a.worldId, artifactId: a.id, layer: layer.id, number: 1, fields: { ...input.fields }, gmFields: null, tombstone: false });
        writeLinks(a.worldId, layer.id, a.id, input.links ?? [], []);
        t.loadouts.push({ campaignId: scope.campaignId, artifactId: a.id });
      }
      p.characterApprovedAt = null;
      p.characterId = a.id;
      rolls.set(key, { ...t.health, rolls: [...t.health.rolls] });
      made.set(key, t.madeAt);
      return fold(scope, a)!;
    },
    async tavernHealth(scope: CampaignScope, id: ArtifactId) {
      const t = tavern.get(id);
      return t && t.userId === scope.userId && t.worldId === scope.worldId ? { dice: t.health.dice, rolls: [...t.health.rolls] } : null;
    },
    async changePlayerCharacter(scope: CampaignScope, id: ArtifactId, base: number, change: { fields?: ArtifactFields; links?: LinkInput[]; stash?: Record<string, number> }) {
      const p = myRow(scope);
      if (!p.characterId || p.characterId !== id) throw forbidden("That isn't your character.");
      const a = artifacts.get(id)!;
      const f = fold(scope, a)!;
      if (base !== f.base) throw conflict();
      checkFields("character", change.fields, true);
      checkLinks(scope, change.links);
      if (change.fields && "name" in change.fields) checkName(a, nameOf(change.fields));
      const layer = layerOf(scope);
      const prev = latestIn(layer.id, a.id);
      revisions.push({ worldId: a.worldId, artifactId: a.id, layer: layer.id, number: base + 1, fields: { ...(prev?.fields ?? {}), ...(change.fields ?? {}) }, gmFields: prev?.gmFields ?? null, tombstone: false });
      if (change.links) writeLinks(a.worldId, layer.id, a.id, [...change.links, ...f.links.filter((l) => l.gmOnly)], f.links);
      p.characterApprovedAt = null; // C1c: a player's change waits for the GM again
      if (change.stash) { const t = tavernOf(p); if (t) t.stash = Object.fromEntries(Object.entries(change.stash).filter(([, n]) => n > 0)); }
      return forPlayer(scope, fold(scope, a)!);
    },
    async joinCampaign(userId: UserId, campaignId: CampaignId) {
      const p = players.get(campaignId)?.get(userId);
      if (!p || p.withdrawnAt) throw notFound();
      p.joinedAt ??= new Date();
    },
    async admitSpectator(scope: RunScope, userId: UserId) {
      asGm(scope);
      const u = users.get(userId);
      if (!u) throw notFound("No such account.");
      if (!u.roles.has("spectator") || u.removedAt) throw refused("not-a-spectator", "That account doesn't have the spectator role.");
      watchers.set(scope.runId, (watchers.get(scope.runId) ?? new Set()).add(userId));
    },
    async joinRun(scope: CampaignScope, runId: RunId) {
      const p = myRow(scope);
      const r = runs.get(runId);
      if (!r || r.worldId !== scope.worldId || r.campaignId !== scope.campaignId) throw notFound();
      const t = tavernOf(p);
      if (!t) throw refused("no-character", "Make your character first.");
      if (t.runId === runId) return placeOf(scope, p);
      if (r.status === "ended") throw refused("ended", "That run has ended.");
      if (t.runId) throw refused("in-a-run", "Your character is in another run: leave it first.");
      if (p.invitedTo?.runId !== runId) throw refused("not-invited", "You haven't been invited to play in that run.");
      if (!p.characterApprovedAt) throw refused("not-approved", "Your character is waiting for the GM to approve it.");
      Object.assign(t, { campaignId: scope.campaignId, runId, runJoinedAt: new Date() });
      p.invitedTo = null;
      return placeOf(scope, p);
    },
    async leaveRun(scope: CampaignScope) {
      const t = tavernOf(myRow(scope));
      const was = t?.runId ?? null;
      if (!t || !was) return null;
      if (streams.get(was)?.state.status === "in-session") throw refused("in-session", "You can't leave while a session is being played.");
      Object.assign(t, { campaignId: null, runId: null, runJoinedAt: null });
      return was;
    },
    async removeFromRun(scope: RunScope, userId: UserId) {
      asGm(scope);
      const p = players.get(scope.campaignId)?.get(userId);
      const t = p ? tavernOf(p) : undefined;
      if (!t || t.runId !== scope.runId) return null;
      Object.assign(t, { campaignId: null, runId: null, runJoinedAt: null });
      return p!.characterId ?? null;
    },
    async runPlayers(scope: RunScope) {
      return [...tavern.entries()]
        .filter(([, t]) => t.worldId === scope.worldId && t.runId === scope.runId)
        .map(([id, t]) => ({ userId: t.userId, characterId: t.loadouts.find((l) => l.campaignId === scope.campaignId)?.artifactId ?? id, joinedAt: t.runJoinedAt! }))
        .sort((a, b) => +a.joinedAt - +b.joinedAt);
    },
    async myTavern(userId: UserId) {
      return [...tavern.entries()].filter(([, t]) => t.userId === userId).map(([id, t]) => ({
        worldId: t.worldId, worldName: worlds.get(t.worldId)!.name, id, userId, madeAt: t.madeAt, campaignId: t.campaignId, runId: t.runId,
        runName: t.runId ? runs.get(t.runId)?.name ?? null : null, runJoinedAt: t.runJoinedAt, loadouts: t.loadouts.map((l) => ({ ...l })),
      })).sort((a, b) => +b.madeAt - +a.madeAt);
    },
    async removeSpectator(scope: RunScope, userId: UserId) {
      asGm(scope);
      watchers.get(scope.runId)?.delete(userId);
    },
    async spectators(scope: RunScope) {
      asGm(scope);
      return [...(watchers.get(scope.runId) ?? [])].sort();
    },
    async prove(userId: UserId, address: Address, as: Acting) {
      const w = worlds.get(address.worldId);
      if (!w) throw notFound();
      const c = address.campaignId === undefined ? undefined : campaigns.get(address.campaignId);
      if (address.campaignId !== undefined && (!c || c.worldId !== w.id)) throw notFound();
      const r = address.runId === undefined ? undefined : runs.get(address.runId);
      if (address.runId !== undefined && (!r || r.worldId !== w.id || r.campaignId !== c?.id)) throw notFound();
      const u = users.get(userId);
      if (!u) throw forbidden("No such account.");
      const level = r ? "run" : c ? "campaign" : "world";
      const p = c && !r ? players.get(c.id)?.get(userId) : undefined;
      const joined = !!p?.joinedAt && !p.withdrawnAt;
      // F6a1: a player stands at a run while their character is in it.
      const playsHere = !!r && [...tavern.values()].some((t) => t.userId === userId && t.runId === r.id);
      const why = actingRefusal(as, { account: account(u), level, worldGm: w.gmUserId, admitted: !!r && !!watchers.get(r.id)?.has(userId), playsHere, joined });
      if (why) {
        // No standing anywhere in this world: it's as if it didn't exist (API-3: existence isn't leaked).
        const standing = w.gmUserId === userId || [...runs.values()].some((x) => x.worldId === w.id && watchers.get(x.id)?.has(userId)) || joined || playsHere
          || [...campaigns.values()].some((x) => x.worldId === w.id && !!players.get(x.id)?.get(userId)?.joinedAt);
        throw standing ? forbidden(why.message) : notFound();
      }
      const base = { worldId: w.id, userId, as };
      if (r && c) return stampProved<RunScope>({ ...base, level: "run", campaignId: c.id, runId: r.id });
      if (c) return stampProved<CampaignScope>({ ...base, level: "campaign", campaignId: c.id });
      return stampProved<WorldScope>({ ...base, level: "world" });
    },
  } as ScopesRepository;

  function summary(w: World): WorldSummary {
    return { id: w.id, name: w.name, namingTheme: w.namingTheme, systemId: w.systemId, gmUserId: w.gmUserId };
  }
  function campaignSummary(c: Campaign): CampaignSummary {
    return { id: c.id, name: c.name, pinnedWorldVersionId: c.pin, pinnedWorldVersionNumber: c.pin ? versions.get(c.pin)!.number : null };
  }
  function runSummary(r: Run): RunSummary {
    return { id: r.id, campaignId: r.campaignId, name: r.name, status: r.status, pinnedCampaignVersionId: r.pin };
  }

  // ── authoring ──

  /** What the scope folds, lowest first: for each layer, how to find its revision of an artifact and its links. */
  type Source = { layer: Layer; revision(a: ArtifactId): Revision | undefined; links(a: ArtifactId): Link[] };
  const latestIn = (layer: LayerId, a: ArtifactId) =>
    revisions.filter((r) => r.layer === layer && r.artifactId === a).reduce<Revision | undefined>((m, r) => (!m || r.number > m.number ? r : m), undefined);
  /** A revert's row: the layer stops changing that link, and what's below shows again (F2d). */
  const isUndo = (l: Link) => l.tombstone && !!l.attrs && typeof l.attrs === "object" && !Array.isArray(l.attrs) && l.attrs.undo === true;
  /** The latest row per link identity in a set of rows. */
  const latestLinks = (rows: Link[]) => {
    const byKey = new Map<string, Link>();
    for (const l of rows) byKey.set(linkKey(l), l); // rows are in insertion order: later wins
    return [...byKey.values()];
  };
  const draft = (layer: Layer): Source => ({
    layer,
    revision: (a) => latestIn(layer.id, a),
    links: (a) => latestLinks(links.filter((l) => l.layer === layer.id && l.from === a)),
  });
  const published = (v: Version): Source => ({
    layer: layers.get(v.layer)!,
    revision: (a) => v.revisions.get(a),
    links: (a) => v.links.filter((l) => l.from === a),
  });
  const versionView = (v: Version): PublishedVersion =>
    ({ id: v.id, number: v.number, publishedAt: v.publishedAt, note: v.note, base: v.base ? versions.get(v.base)!.number : null });
  const layerOf = (scope: ReadScope) =>
    scope.level === "world" ? layers.get(worldOf(scope.worldId).layer)! : scope.level === "run" ? layers.get(runOf(scope).layer)! : layers.get(campaignOf(scope).layer)!;
  const sources = (scope: ReadScope): Source[] => {
    if (scope.level === "world") return [draft(layerOf(scope))];
    if (scope.level === "run") {
      // F3d (D12): the world version the campaign version was built on, that campaign version, then the run's layer.
      const cv = runOf(scope).pin ? versions.get(runOf(scope).pin!) : undefined;
      const wv = cv?.base ? versions.get(cv.base) : undefined;
      return [...(wv ? [published(wv)] : []), ...(cv ? [published(cv)] : []), draft(layerOf(scope))];
    }
    const c = campaignOf(scope);
    const pin = c.pin ? versions.get(c.pin) : undefined;
    return [...(pin ? [published(pin)] : []), draft(layers.get(c.layer)!)];
  };

  /** F3c: a joined player reads as the GM does, less every GM-only part (D24's views, in memory). */
  const forPlayer = (scope: ReadScope, f: FoldedArtifact): FoldedArtifact =>
    scope.as === "player" ? { ...f, gmFields: null, links: f.links.filter((l) => !l.gmOnly) } : f;
  const fold = (scope: ReadScope, a: Artifact): FoldedArtifact | undefined => {
    if (a.worldId !== scope.worldId) return undefined;
    const stack = sources(scope);
    const originAt = stack.findIndex((s) => s.layer.id === a.origin);
    if (originAt < 0) return undefined;
    let fields: ArtifactFields = {};
    let gmFields: ArtifactFields | null = null;
    let seen = false;
    const folded = new Map<string, FoldedLink & { number: number }>();
    for (const s of stack.slice(originAt)) {
      const r = s.revision(a.id);
      if (r) {
        if (r.tombstone) return undefined;
        if (s.layer.id === a.origin) seen = true;
        fields = { ...fields, ...r.fields };
        if (r.gmFields) gmFields = { ...(gmFields ?? {}), ...r.gmFields };
      }
      for (const l of s.links(a.id)) {
        if (isUndo(l)) continue;
        if (l.tombstone) folded.delete(linkKey(l));
        else folded.set(linkKey(l), { id: l.id, kind: l.kind, to: l.to, attrs: l.attrs, gmOnly: l.gmOnly, layer: s.layer.kind, number: l.number });
      }
    }
    if (!seen) return undefined;
    const own = latestIn(layerOf(scope).id, a.id);
    const origin = layers.get(a.origin)!.kind;
    const ordered = [...folded.values()].sort((x, y) => x.number - y.number).map(({ number: _n, ...l }) => l);
    const ownLinks = draft(layerOf(scope)).links(a.id).filter((l) => !isUndo(l));
    const overlaid = a.origin !== layerOf(scope).id && !!own && !own.tombstone && (Object.keys(own.fields).length > 0 || own.gmFields !== null || ownLinks.length > 0);
    return { id: a.id, kind: a.kind, origin, fields, gmFields, links: ordered, base: own?.number ?? 0, overlaid };
  };

  const visible = (scope: AuthoringScope, id: ArtifactId, kind?: ArtifactKind) => {
    const a = artifacts.get(id);
    const f = a && (kind === undefined || a.kind === kind) ? fold(scope, a) : undefined;
    if (!a || !f) throw notFound();
    return { a, f };
  };
  const checkFields = (kind: ArtifactKind, f: unknown, partial = false) => {
    if (f === undefined) return;
    const problems = fieldProblems(kind, f, partial);
    if (problems) throw invalid(problems);
  };
  const checkGmFields = (f: unknown) => {
    if (f === undefined) return;
    const parsed = ArtifactFields.safeParse(f);
    if (!parsed.success) throw invalid(parsed.error.issues.map((i) => i.message).join("; "));
  };
  const checkLinks = (scope: AuthoringScope, ls: LinkInput[] | undefined) => {
    for (const l of ls ?? []) {
      // The world's media is the same in all of its campaigns, whatever version they're on.
      const a = artifacts.get(l.to);
      if (scope.level === "campaign" && a?.kind === "media" && a.worldId === scope.worldId && a.origin === worldOf(scope.worldId).layer && !latestIn(a.origin, a.id)?.tombstone) continue;
      visible(scope, l.to);
    }
  };
  /** D14: scripts unique case aside within the world; discoveries within their origin layer. */
  const checkName = (a: Pick<Artifact, "id" | "kind" | "worldId" | "origin">, name: string) => {
    if (a.kind !== "script" && a.kind !== "discovery") return;
    const key = name.toLowerCase();
    for (const other of artifacts.values()) {
      if (other.id === a.id || other.kind !== a.kind || other.worldId !== a.worldId) continue;
      if (a.kind === "discovery" && other.origin !== a.origin) continue;
      const r = latestIn(other.origin, other.id);
      if (r && !r.tombstone && nameOf(r.fields).toLowerCase() === key) throw refused("name-taken", `There's already a ${a.kind} called ${name}.`);
    }
  };
  const writeLinks = (worldId: WorldId, layer: LayerId, from: ArtifactId, want: LinkInput[], current: FoldedLink[]) => {
    const wanted = new Set(want.map((l) => linkKey({ from, kind: l.kind, to: l.to })));
    for (const l of current)
      if (!wanted.has(linkKey({ from, kind: l.kind, to: l.to })))
        links.push({ worldId, layer, id: newId<LinkId>(), from, kind: l.kind, to: l.to, attrs: null, gmOnly: l.gmOnly, tombstone: true, number: 0 });
    want.forEach((l, i) =>
      links.push({ worldId, layer, id: newId<LinkId>(), from, kind: l.kind, to: l.to, attrs: l.attrs ?? null, gmOnly: l.gmOnly ?? false, tombstone: false, number: i + 1 }));
  };

  const authoring: UntypedAuthoring = {
    async create(scope, input) {
      asGm(scope);
      notInRun(scope);
      checkFields(input.kind, input.fields);
      checkGmFields(input.gmFields);
      checkLinks(scope, input.links);
      const layer = layerOf(scope);
      const a: Artifact = { worldId: scope.worldId, id: newId<ArtifactId>(), kind: input.kind, origin: layer.id, author: scope.userId, authorRole: "gm" };
      checkName(a, nameOf(input.fields));
      artifacts.set(a.id, a);
      revisions.push({ worldId: a.worldId, artifactId: a.id, layer: layer.id, number: 1, fields: { ...input.fields }, gmFields: input.gmFields ? { ...input.gmFields } : null, tombstone: false });
      writeLinks(a.worldId, layer.id, a.id, input.links ?? [], []);
      return fold(scope, a)!;
    },
    async revise(scope, kind, id, base, change) {
      asGm(scope);
      notInRun(scope);
      const { a, f } = visible(scope, id, kind);
      const layer = layerOf(scope);
      if (layer.id !== a.origin && NOT_OVERLAID.includes(a.kind)) throw refused("not-overlaid", `A ${a.kind} can't be changed outside the layer that made it.`);
      if (base !== f.base) throw conflict();
      checkFields(a.kind, change.fields, true);
      checkGmFields(change.gmFields);
      checkLinks(scope, change.links);
      if (layer.id === a.origin && change.fields && "name" in change.fields) checkName(a, nameOf(change.fields));
      // A revision holds the layer's whole contribution: the change over that layer's previous revision.
      const prev = latestIn(layer.id, a.id);
      const gm = change.gmFields || prev?.gmFields ? { ...(prev?.gmFields ?? {}), ...(change.gmFields ?? {}) } : null;
      revisions.push({ worldId: a.worldId, artifactId: a.id, layer: layer.id, number: base + 1, fields: { ...(prev?.fields ?? {}), ...(change.fields ?? {}) }, gmFields: gm, tombstone: false });
      if (change.links) writeLinks(a.worldId, layer.id, a.id, change.links, f.links);
      return fold(scope, a)!;
    },
    async remove(scope, kind, id, base) {
      asGm(scope);
      notInRun(scope);
      const { a, f } = visible(scope, id, kind);
      if (base !== f.base) throw conflict();
      revisions.push({ worldId: a.worldId, artifactId: a.id, layer: layerOf(scope).id, number: base + 1, fields: {}, gmFields: null, tombstone: true });
    },
    async get(scope, kind, id) {
      const a = artifacts.get(id);
      const f = a && a.kind === kind ? fold(scope, a) : undefined;
      return f && forPlayer(scope, f);
    },
    async list(scope, kind) {
      return [...artifacts.values()]
        .filter((a) => a.kind === kind && a.worldId === scope.worldId)
        .flatMap((a) => { const f = fold(scope, a); return f ? [forPlayer(scope, f)] : []; })
        .sort((x, y) => nameOf(x.fields).localeCompare(nameOf(y.fields)) || x.id.localeCompare(y.id));
    },
    async publish(scope, note = null) {
      asGm(scope);
      notInRun(scope);
      const layer = layerOf(scope);
      const v: Version = {
        worldId: scope.worldId,
        id: newId<VersionId>(),
        layer: layer.id,
        number: (latestVersion(layer.id)?.number ?? 0) + 1,
        publishedAt: new Date(),
        base: scope.level === "campaign" ? campaignOf(scope).pin : null,
        note: note || null,
        revisions: new Map(),
        links: latestLinks(links.filter((l) => l.layer === layer.id)),
      };
      for (const r of revisions) if (r.layer === layer.id && (v.revisions.get(r.artifactId)?.number ?? 0) < r.number) v.revisions.set(r.artifactId, r);
      versions.set(v.id, v);
      return versionView(v);
    },
    async contents(scope, version) {
      asGm(scope);
      const entry = (r: Revision): LayerEntry => ({ kind: artifacts.get(r.artifactId)!.kind, fields: r.fields, gmFields: r.gmFields, removed: r.tombstone });
      const out = new Map<ArtifactId, LayerEntry>();
      if (version === null) {
        const layer = layerOf(scope).id;
        for (const r of revisions) if (r.layer === layer && (latestIn(layer, r.artifactId) === r)) out.set(r.artifactId, entry(r));
        return out;
      }
      const v = versions.get(version);
      if (!v || v.worldId !== scope.worldId) throw notFound();
      for (const [a, r] of v.revisions) out.set(a, entry(r));
      return out;
    },
    async pin(scope, worldVersion) {
      asGm(scope);
      const c = campaignOf(scope);
      const v = versions.get(worldVersion);
      if (!v || v.worldId !== scope.worldId || v.layer !== worldOf(scope.worldId).layer) throw notFound();
      c.pin = v.id;
    },
    async versions(scope) {
      const layer = layerOf(scope).id;
      return [...versions.values()].filter((v) => v.layer === layer).sort((x, y) => y.number - x.number).map(versionView);
    },
    async revert(scope, kind, id, base) {
      asGm(scope);
      notInRun(scope);
      const { a, f } = visible(scope, id, kind);
      if (a.origin === layerOf(scope).id) throw refused("not-overlaid", "It was made in this campaign; there's no world's version to go back to.");
      if (base !== f.base) throw conflict();
      revisions.push({ worldId: a.worldId, artifactId: a.id, layer: layerOf(scope).id, number: base + 1, fields: {}, gmFields: null, tombstone: false });
      for (const l of draft(layerOf(scope)).links(a.id).filter((l) => !isUndo(l)))
        links.push({ ...l, id: newId<LinkId>(), attrs: { undo: true }, tombstone: true, number: 0 });
      return fold(scope, a)!;
    },
  };

  // ── runs: each run's stream, projection and snapshots (G4) ──
  type Stream = { events: Recorded[]; state: RunState; snapshots: Snapshot[]; closed: boolean };
  const streams = new Map<RunId, Stream>();
  const streamOf = (scope: RunScope) => {
    const r = runs.get(scope.runId);
    const st = streams.get(scope.runId);
    if (!r || r.worldId !== scope.worldId || r.campaignId !== scope.campaignId || !st) throw notFound();
    return { r, st };
  };
  /** F3d (D22), F5a: what a run's character and discovery events write in the run's layer, the projection a rebuild repeats. */
  const project = (scope: RunScope, e: RunEvent) => {
    const written = e.type === "RunCharacterWritten" || e.type === "RunDiscoveryWritten" || e.type === "RunObjectiveWritten";
    const removed = e.type === "RunDiscoveryRemoved" || e.type === "RunObjectiveRemoved";
    if (!written && !removed && e.type !== "RunCharacterGivenBack") return;
    const kind = e.type.startsWith("RunDiscovery") ? "discovery" : e.type.startsWith("RunObjective") ? "objective" : "character";
    const layer = layerOf(scope);
    const id = e.id as ArtifactId;
    if (written && e.made && !artifacts.has(id))
      artifacts.set(id, { worldId: scope.worldId, id, kind, origin: layer.id, author: scope.userId, authorRole: "gm" });
    const a = artifacts.get(id);
    if (!a) return;
    const before = fold(scope, a)?.links ?? [];
    const number = (latestIn(layer.id, id)?.number ?? 0) + 1;
    if (written) {
      const prev = latestIn(layer.id, id);
      const gmFields = e.type !== "RunCharacterWritten" ? { ...(prev?.gmFields ?? {}), ...e.gmFields } as ArtifactFields : null;
      revisions.push({ worldId: a.worldId, artifactId: id, layer: layer.id, number, fields: { ...(prev?.fields ?? {}), ...e.fields } as ArtifactFields, gmFields, tombstone: false });
      writeLinks(a.worldId, layer.id, id, e.links.map((l) => ({ kind: l.kind, to: l.to as ArtifactId, gmOnly: l.gmOnly ?? false })), before);
    } else if (removed) {
      revisions.push({ worldId: a.worldId, artifactId: id, layer: layer.id, number, fields: {}, gmFields: null, tombstone: true });
    } else {
      revisions.push({ worldId: a.worldId, artifactId: id, layer: layer.id, number, fields: {}, gmFields: null, tombstone: false });
      for (const l of draft(layer).links(id).filter((l) => !isUndo(l))) links.push({ ...l, id: newId<LinkId>(), attrs: { undo: true }, tombstone: true, number: 0 });
    }
  };
  const appendTo = (scope: RunScope, req: AppendRequest): Appended => {
    const { r, st } = streamOf(scope);
    const position = () => st.events.length;
    const seen = st.events.filter((e) => e.idempotencyKey === req.idempotencyKey);
    if (seen.length) return { position: seen.at(-1)!.position, events: seen, repeated: true, state: st.state };
    if (st.closed) throw refused("run-ended", "This run has ended.");
    if (req.expectedPosition !== undefined && req.expectedPosition !== position()) throw refused("stale", "The run has moved on since you looked; look again.");
    const d = req.decide(st.state);
    if (!d.ok) throw refused(d.reason, d.message);
    const added: Recorded[] = [];
    for (const event of d.events) {
      const before = st.state;
      st.state = foldRun(st.state, event);
      const rec: Recorded = {
        position: position() + 1, recordedAt: new Date(), gameTime: st.state.gameTime,
        session: before.status === "in-session" || st.state.status === "in-session" ? st.state.session : 0,
        givenBy: scope.userId, idempotencyKey: req.idempotencyKey, gmOnly: gmOnly(event), event,
      };
      st.events.push(rec);
      added.push(rec);
      project(scope, event);
      if (snapshotAfter(event)) st.snapshots.push({ position: rec.position, rulesVersion: RULES_VERSION, state: st.state, digest: digest(st.state), createdAt: rec.recordedAt });
      if (closes(event)) st.closed = true;
    }
    r.status = runStatusOf(st.state);
    return { position: position(), events: added, repeated: false, state: st.state };
  };
  const runsRepo: RunsRepository = {
    async create(scope, name, startsAt = DEFAULT_START) {
      const runScope = await scopes.createRun(scope, name);
      streams.set(runScope.runId, { events: [], state: EMPTY, snapshots: [], closed: false });
      const appended = appendTo(runScope, { idempotencyKey: `create:${runScope.runId}`, decide: () => ({ ok: true, events: [{ type: "RunCreated", name, startsAt }] }) });
      return { scope: runScope, appended };
    },
    async list(scope) {
      asGm(scope);
      campaignOf(scope);
      return [...runs.values()].filter((r) => r.worldId === scope.worldId && r.campaignId === scope.campaignId && streams.has(r.id))
        .map((r) => ({ id: r.id, name: r.name, state: streams.get(r.id)!.state, position: streams.get(r.id)!.events.length }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    async append(scope, req) {
      // F6a1: a player in the run appends what the API decided for them (joining, leaving; their moves later).
      if (scope.as !== "player") asGm(scope);
      return appendTo(scope, req);
    },
    async current(scope) {
      const { st } = streamOf(scope);
      return { state: st.state, position: st.events.length };
    },
    async read(scope, after = 0, upTo = Infinity) {
      const { st } = streamOf(scope);
      return st.events.filter((e) => e.position > after && e.position <= upTo && (scope.as === "gm" || !e.gmOnly));
    },
    async snapshot(scope, upTo = Infinity) {
      asGm(scope);
      return streamOf(scope).st.snapshots.filter((s) => s.position <= upTo).at(-1) ?? null;
    },
  };

  // G6: each media asset's upload state, beside its artifact.
  const uploads = new Map<string, MediaState & { worldId: WorldId }>();
  const media: MediaRepository = {
    async pending(s, id, originalName) {
      asGm(s);
      const st = { id, status: "pending" as const, createdBy: s.userId, createdByName: users.get(s.userId)?.name ?? users.get(s.userId)?.email ?? null, createdAt: new Date().toISOString(), originalName, worldId: s.worldId };
      uploads.set(id, st);
      const { worldId: _, ...out } = st;
      return out;
    },
    async ready(s, id) {
      asGm(s);
      const st = uploads.get(id);
      if (!st || st.worldId !== s.worldId) throw notFound();
      st.status = "ready";
      const { worldId: _, ...out } = st;
      return out;
    },
    async states(s) {
      worldOf(s.worldId);
      return new Map([...uploads.values()].filter((u) => u.worldId === s.worldId).map(({ worldId: _, ...u }) => [u.id, u]));
    },
    async forget(s, id) {
      asGm(s);
      const st = uploads.get(id);
      if (st?.worldId === s.worldId) uploads.delete(id);
    },
  };

  // D22a: usage per world per day.
  const spent = new Map<string, UsageDay & { worldId: WorldId }>();
  const usage: UsageRepository = {
    async record(s, kind, count, bytes) {
      const day = today(), key = `${s.worldId}|${day}|${kind}`;
      const u = spent.get(key) ?? { worldId: s.worldId, day, kind, count: 0, bytes: 0 };
      u.count += count;
      u.bytes += bytes;
      spent.set(key, u);
    },
    async days(s) {
      return [...spent.values()].filter((u) => u.worldId === s.worldId).map(({ worldId: _, ...u }) => u).sort((a, b) => a.day.localeCompare(b.day) || a.kind.localeCompare(b.kind));
    },
  };

  // V1: system designers' own systems.
  const sysRows = new Map<string, StoredSystem>();
  const systems: SystemsRepository = {
    async mine(ownerId) { return [...sysRows.values()].filter((x) => x.ownerId === ownerId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).map((x) => structuredClone(x)); },
    async byId(ownerId, id) { const x = sysRows.get(id); return x && x.ownerId === ownerId ? structuredClone(x) : undefined; },
    async create(s) {
      const now = new Date(), row = { ...structuredClone(s), revision: 1, createdAt: now, updatedAt: now };
      sysRows.set(s.id, row);
      return structuredClone(row);
    },
    async change(ownerId, id, revision, to) {
      const x = sysRows.get(id);
      if (!x || x.ownerId !== ownerId) throw notFound("There's no such system.");
      if (x.revision !== revision) throw conflict("This system was changed since you opened it. Reload to see the change.");
      const row = { ...x, ...(to.name !== undefined ? { name: to.name } : {}), ...(to.bundle ? { bundle: structuredClone(to.bundle) } : {}), revision: x.revision + 1, updatedAt: new Date() };
      sysRows.set(id, row);
      return structuredClone(row);
    },
  };

  return { accounts, scopes, authoring: typedByKind(authoring), runs: runsRepo, media, usage, systems };
}
