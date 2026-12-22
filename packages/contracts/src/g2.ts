import { z } from "zod";

/**
 * G2's API contracts (G0e API-1, API-5 to API-8): who you are, worlds, invitations, users and roles, run spectators.
 * Zod only (the contracts import nothing else), so ids are plain UUIDs here; the services brand them.
 */
const Id = z.uuid();
const Email = z.email().max(254);
const When = z.iso.datetime();

export const Role = z.enum(["player", "gm", "admin", "spectator", "designer"]);
export type Role = z.infer<typeof Role>;

/** Headers every call carries: the Auth0 access token, and while a GM or player is playing a character, its id (API-8). */
export const AUTHORIZATION = "authorization";
export const ACTING_AS = "acting-as";

/** W1: with the system it is played on (a shared system's id). */
export const WorldSummary = z.object({ id: Id, name: z.string(), namingTheme: z.string().nullable(), systemId: z.string() });
export type WorldSummary = z.infer<typeof WorldSummary>;
export const CampaignSummary = z.object({ id: Id, name: z.string(), pinnedWorldVersionId: Id.nullable() });
export type CampaignSummary = z.infer<typeof CampaignSummary>;

/** GET /me: the signed-in account, its roles and the worlds it is GM of (characters and runs come with play). */
/** A run the account has been let watch (G4). */
export const WatchedRun = z.object({
  worldId: Id, campaignId: Id, runId: Id, runName: z.string(), worldName: z.string(),
  status: z.enum(["not-started", "in-session", "between-sessions", "ended"]), session: z.number().int().nonnegative(),
});
export type WatchedRun = z.infer<typeof WatchedRun>;
export const Me = z.object({ id: Id, name: z.string().nullable(), email: Email, roles: z.array(Role), worlds: z.array(WorldSummary), watching: z.array(WatchedRun) });
export type Me = z.infer<typeof Me>;

/** PUT /me/name: your own display name ("What should we call you?"). */
export const Rename = z.object({ name: z.string().trim().min(1).max(80) });
export type Rename = z.infer<typeof Rename>;

/** POST /worlds (a GM): a new world, with its world layer, on a shared system (W1; Turn of the Century when none is named). */
export const CreateWorld = z.object({ name: z.string().trim().min(1).max(120), namingTheme: z.string().trim().max(200).nullable().optional(), systemId: z.string().min(1).optional() });
export type CreateWorld = z.infer<typeof CreateWorld>;

/** POST /invitations (a GM or admin): makes the account and emails the link (M2, A3). */
export const CreateInvitation = z.object({
  name: z.string().trim().min(1).max(80),
  email: Email,
  roles: z.array(Role.exclude(["admin", "designer"])).min(1).refine((r) => new Set(r).size === r.length, "each role once"),
});
export type CreateInvitation = z.infer<typeof CreateInvitation>;
export const Invitation = z.object({
  id: Id, email: Email, roles: z.array(Role), invitedBy: Id, createdAt: When, sentAt: When.nullable(), acceptedAt: When.nullable(),
});
export type Invitation = z.infer<typeof Invitation>;

/** GET /admin/users (a GM or admin): everyone and their roles, and whether to suggest a second admin (A4). */
export const UserRow = z.object({ id: Id, name: z.string().nullable(), email: Email, roles: z.array(Role), removed: z.boolean() });
export type UserRow = z.infer<typeof UserRow>;
export const Users = z.object({ users: z.array(UserRow), suggestSecondAdmin: z.boolean() });
export type Users = z.infer<typeof Users>;

/** GET …/runs/:r/spectators (the run's GM). */
export const Spectators = z.object({ userIds: z.array(Id) });
export type Spectators = z.infer<typeof Spectators>;

/**
 * Every G2 call: method, path (":x" are ids), body and answer. A call with no body has `body: null`; an answer of
 * `null` is 204 No Content. The guard proves each `:w/:c/:r` chain and the caller's rights before the handler runs.
 */
export const G2_ROUTES = {
  me: { method: "GET", path: "/me", body: null, answer: Me },
  rename: { method: "PUT", path: "/me/name", body: Rename, answer: Me },
  createWorld: { method: "POST", path: "/worlds", body: CreateWorld, answer: WorldSummary },
  campaigns: { method: "GET", path: "/worlds/:w/campaigns", body: null, answer: z.array(CampaignSummary) },
  invite: { method: "POST", path: "/invitations", body: CreateInvitation, answer: Invitation },
  invitations: { method: "GET", path: "/invitations", body: null, answer: z.array(Invitation) },
  revokeInvitation: { method: "DELETE", path: "/invitations/:id", body: null, answer: null },
  users: { method: "GET", path: "/admin/users", body: null, answer: Users },
  grant: { method: "PUT", path: "/admin/users/:u/roles/:role", body: null, answer: UserRow },
  revoke: { method: "DELETE", path: "/admin/users/:u/roles/:role", body: null, answer: UserRow },
  spectators: { method: "GET", path: "/worlds/:w/campaigns/:c/runs/:r/spectators", body: null, answer: Spectators },
  admit: { method: "PUT", path: "/worlds/:w/campaigns/:c/runs/:r/spectators/:u", body: null, answer: null },
  dismiss: { method: "DELETE", path: "/worlds/:w/campaigns/:c/runs/:r/spectators/:u", body: null, answer: null },
} as const;
