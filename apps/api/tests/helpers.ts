/** A test API with in-memory stores, an outbox, and tokens signed by a key made here (Auth0's checks, no network). */
import type { Type } from "@nestjs/common";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import { inMemoryRepositories, type ObjectStore } from "@wanderlust/services";
import { createApi } from "../src/api.ts";
import { EMAIL_CLAIM, auth0Verifier } from "../src/auth/tokens.ts";
import { Outbox, type Mailer } from "../src/mail/mailer.ts";
import type { Drafts, MakePicture, Values } from "../src/deps.ts";
import type { QueueSettings } from "../src/runs.queue.ts";

const DOMAIN = "tenant.example.test", AUDIENCE = "https://api.example.test";

export async function setUp(controllers: Type[] = [], mailer: Mailer = new Outbox(), stores?: ReturnType<typeof inMemoryRepositories>, drafts?: Drafts, queue?: Partial<QueueSettings>, objects?: ObjectStore | null, values?: Values, second?: number | null, pictures?: MakePicture | null) {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const other = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" };
  const repos = stores ?? inMemoryRepositories();
  const app = await createApi({
    repos,
    verify: auth0Verifier({ domain: DOMAIN, audience: AUDIENCE, keys: createLocalJWKSet({ keys: [jwk] }) }),
    settings: { firstAdminEmail: "loren@example.test", appBaseUrl: "http://localhost:3100" },
    mailer,
    drafts,
    queue,
    objects,
    values,
    second,
    pictures,
  }, controllers);
  await app.listen(0);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const token = (sub: string, email: string | null, o: { key?: Parameters<SignJWT["sign"]>[0]; iss?: string; aud?: string; exp?: string } = {}) => {
    const jwt = new SignJWT(email ? { [EMAIL_CLAIM]: email } : {}).setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setSubject(sub).setIssuer(o.iss ?? `https://${DOMAIN}/`).setAudience(o.aud ?? AUDIENCE).setIssuedAt().setExpirationTime(o.exp ?? "5m");
    return jwt.sign(o.key ?? privateKey);
  };
  const call = async (path: string, t?: string, init: RequestInit & { actingAs?: string; json?: unknown; ifMatch?: number | string } = {}) => {
    const headers: Record<string, string> = {};
    if (init.json !== undefined) { headers["content-type"] = "application/json"; init = { ...init, body: JSON.stringify(init.json) }; }
    if (t) headers.authorization = `Bearer ${t}`;
    if (init.actingAs) headers["acting-as"] = init.actingAs;
    if (init.ifMatch !== undefined) headers["if-match"] = String(init.ifMatch);
    const res = await fetch(base + path, { ...init, headers });
    return { status: res.status, body: (await res.json().catch(() => null)) as any };
  };
  return { app, repos, token, call, mailer, otherKey: other.privateKey };
}

