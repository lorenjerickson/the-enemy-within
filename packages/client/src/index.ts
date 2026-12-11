import { z } from "zod";
import { ACTING_AS, ApiError, CampaignSummary, Invitation, Me, Spectators, UserRow, Users, WorldSummary,
  type CreateInvitation, type CreateWorld, type Role } from "@wanderlust/contracts";

/**
 * The UI's only way to the API (G0e API-23), in the UI's own terms: each call answers a result, never throws for an
 * error the API answered (API-3's errors arrive typed). G2's calls; later slices add theirs.
 */
export type Failure = ApiError | { error: "unauthenticated"; message: string } | { error: "server"; message: string };
export type Result<T> = { ok: true; value: T } | { ok: false; error: Failure };

export type ClientOptions = {
  baseUrl: string;
  /** The current Auth0 access token (the web app's session holds it). */
  token: () => Promise<string | null | undefined> | string | null | undefined;
  /** The character the GM or player is playing, if any (API-8). */
  actingAs?: () => string | null | undefined;
  fetch?: typeof fetch;
};

export function wanderlustClient(o: ClientOptions) {
  const doFetch = o.fetch ?? fetch;
  async function call<T>(method: string, path: string, answer: z.ZodType<T> | null, body?: unknown): Promise<Result<T>> {
    const headers: Record<string, string> = {};
    const token = await o.token();
    if (token) headers.authorization = `Bearer ${token}`;
    const acting = o.actingAs?.();
    if (acting) headers[ACTING_AS] = acting;
    if (body !== undefined) headers["content-type"] = "application/json";
    let res: Response;
    try {
      res = await doFetch(o.baseUrl.replace(/\/$/, "") + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
    } catch {
      return { ok: false, error: { error: "server", message: "The server couldn't be reached." } };
    }
    if (res.status === 401) return { ok: false, error: { error: "unauthenticated", message: "Sign in again." } };
    const json = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) {
      const e = ApiError.safeParse(json);
      return { ok: false, error: e.success ? e.data : { error: "server", message: "Something went wrong on the server." } };
    }
    if (answer === null) return { ok: true, value: undefined as T };
    const v = answer.safeParse(json);
    return v.success ? { ok: true, value: v.data } : { ok: false, error: { error: "server", message: "The server's answer didn't match the contract." } };
  }
  const id = encodeURIComponent;
  const run = (w: string, c: string, r: string) => `/worlds/${id(w)}/campaigns/${id(c)}/runs/${id(r)}`;
  return {
    me: () => call("GET", "/me", Me),
    setMyName: (name: string) => call("PUT", "/me/name", Me, { name }),
    createWorld: (world: CreateWorld) => call("POST", "/worlds", WorldSummary, world),
    campaigns: (worldId: string) => call("GET", `/worlds/${id(worldId)}/campaigns`, z.array(CampaignSummary)),
    invite: (invitation: CreateInvitation) => call("POST", "/invitations", Invitation, invitation),
    invitations: () => call("GET", "/invitations", z.array(Invitation)),
    revokeInvitation: (invitationId: string) => call("DELETE", `/invitations/${id(invitationId)}`, null),
    users: () => call("GET", "/admin/users", Users),
    grant: (userId: string, role: Role) => call("PUT", `/admin/users/${id(userId)}/roles/${role}`, UserRow),
    revoke: (userId: string, role: Role) => call("DELETE", `/admin/users/${id(userId)}/roles/${role}`, UserRow),
    spectators: (w: string, c: string, r: string) => call("GET", `${run(w, c, r)}/spectators`, Spectators),
    admitSpectator: (w: string, c: string, r: string, userId: string) => call("PUT", `${run(w, c, r)}/spectators/${id(userId)}`, null),
    dismissSpectator: (w: string, c: string, r: string, userId: string) => call("DELETE", `${run(w, c, r)}/spectators/${id(userId)}`, null),
  };
}
export type WanderlustClient = ReturnType<typeof wanderlustClient>;
