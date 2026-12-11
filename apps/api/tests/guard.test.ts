/** The guard (G2 task 6) with tokens signed by a key made here: the same checks as Auth0's, without the network. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { Controller, Get, Post, Req } from "@nestjs/common";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import { inMemoryRepositories } from "@wanderlust/services";
import { createApi } from "../src/api.ts";
import { signed } from "../src/auth/guard.ts";
import { Needs } from "../src/auth/needs.ts";
import { EMAIL_CLAIM, auth0Verifier } from "../src/auth/tokens.ts";

@Controller("probe")
class Probe {
  @Get("me") me(@Req() req: unknown) { return { email: signed(req).account.email, roles: signed(req).account.roles }; }
  @Get("admin") @Needs({ roles: ["admin"] }) admin() { return { ok: true }; }
  @Get("worlds/:w") world(@Req() req: unknown) { return { worldId: signed(req).scope?.worldId, as: signed(req).scope?.as }; }
  @Post("worlds/:w/change") @Needs({ changes: true }) change() { return { ok: true }; }
}

const DOMAIN = "tenant.example.test", AUDIENCE = "https://api.example.test";

async function setUp() {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const other = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" };
  const repos = inMemoryRepositories();
  const app = await createApi({
    repos,
    verify: auth0Verifier({ domain: DOMAIN, audience: AUDIENCE, keys: createLocalJWKSet({ keys: [jwk] }) }),
    settings: { firstAdminEmail: "loren@example.test", appBaseUrl: "http://localhost:3100" },
  }, [Probe]);
  await app.listen(0);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const token = (sub: string, email: string | null, o: { key?: Parameters<SignJWT["sign"]>[0]; iss?: string; aud?: string; exp?: string } = {}) => {
    const jwt = new SignJWT(email ? { [EMAIL_CLAIM]: email } : {}).setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setSubject(sub).setIssuer(o.iss ?? `https://${DOMAIN}/`).setAudience(o.aud ?? AUDIENCE).setIssuedAt().setExpirationTime(o.exp ?? "5m");
    return jwt.sign(o.key ?? privateKey);
  };
  const call = async (path: string, t?: string, init: RequestInit & { actingAs?: string } = {}) => {
    const headers: Record<string, string> = {};
    if (t) headers.authorization = `Bearer ${t}`;
    if (init.actingAs) headers["acting-as"] = init.actingAs;
    const res = await fetch(base + path, { ...init, headers });
    return { status: res.status, body: (await res.json().catch(() => null)) as any };
  };
  return { app, repos, token, call, otherKey: other.privateKey };
}

test("guard: tokens are checked for signature, issuer, audience and expiry; anything else is 401", async () => {
  const { app, token, call, otherKey } = await setUp();
  try {
    assert.equal((await call("/health")).status, 200, "the health check is open");
    assert.equal((await call("/probe/me")).status, 401);
    assert.equal((await call("/probe/me", "not-a-token")).status, 401);
    assert.equal((await call("/probe/me", await token("email|1", "loren@example.test", { key: otherKey }))).status, 401, "unknown key");
    assert.equal((await call("/probe/me", await token("email|1", "loren@example.test", { iss: "https://elsewhere/" }))).status, 401);
    assert.equal((await call("/probe/me", await token("email|1", "loren@example.test", { aud: "https://other-api" }))).status, 401);
    assert.equal((await call("/probe/me", await token("email|1", "loren@example.test", { exp: "-1m" }))).status, 401, "expired");
    const r = await call("/probe/me", await token("email|1", "loren@example.test"));
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { email: "loren@example.test", roles: ["admin", "gm"] }, "first sign-in made the first admin");
  } finally {
    await app.close();
  }
});

test("guard: an email nobody invited is refused (403 no-account); an invitee gets in; roles are checked", async () => {
  const { app, repos, token, call } = await setUp();
  try {
    await call("/probe/me", await token("email|1", "loren@example.test"));
    const stranger = await call("/probe/me", await token("email|9", "stranger@example.test"));
    assert.equal(stranger.status, 403);
    assert.equal(stranger.body.error, "refused");
    assert.equal(stranger.body.reason, "no-account");
    assert.match(stranger.body.message, /Ask your GM for an invitation/);
    const loren = (await repos.accounts.byEmail("loren@example.test"))!;
    await repos.accounts.invite(loren.id, "kim@example.test", ["player"], "Kim");
    const kim = await token("email|kim", "kim@example.test");
    assert.equal((await call("/probe/me", kim)).status, 200);
    assert.equal((await call("/probe/admin", kim)).status, 403, "not an admin");
    assert.equal((await call("/probe/admin", await token("email|1", null))).status, 200, "linked: the email claim isn't needed again");
  } finally {
    await app.close();
  }
});

test("guard: a world address is proved; another GM's world is forbidden, a missing one not found; acting-as refuses changes (P5b-9)", async () => {
  const { app, repos, token, call } = await setUp();
  try {
    const t = await token("email|1", "loren@example.test");
    await call("/probe/me", t);
    const loren = (await repos.accounts.byEmail("loren@example.test"))!;
    const mine = await repos.scopes.createWorld(loren.id, "Valdris");
    const ash = await repos.accounts.create("ash@example.test", ["gm"]);
    const theirs = await repos.scopes.createWorld(ash.id, "Ashfall");
    assert.deepEqual((await call(`/probe/worlds/${mine.worldId}`, t)).body, { worldId: mine.worldId, as: "gm" });
    assert.equal((await call(`/probe/worlds/${theirs.worldId}`, t)).status, 403);
    assert.equal((await call("/probe/worlds/01938a4e-7c1f-7a3b-9d2e-000000000999", t)).status, 404);
    assert.equal((await call(`/probe/worlds/${mine.worldId}/change`, t, { method: "POST" })).status, 201);
    const acting = await call(`/probe/worlds/${mine.worldId}/change`, t, { method: "POST", actingAs: "some-character" });
    assert.equal(acting.status, 422);
    assert.equal(acting.body.reason, "acting-as");
    assert.match(acting.body.message, /Go back to GM/);
  } finally {
    await app.close();
  }
});
