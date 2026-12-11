/** Without the login Action, the first sign-in finds the verified email through Auth0's userinfo (G2, 2026-12-11). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import { inMemoryRepositories, signIn } from "@wanderlust/services";
import { auth0Verifier } from "../src/auth/tokens.ts";

test("no email claim: userinfo's verified email is used on first sign-in, an unverified one is not", async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: "k", alg: "RS256" }] });
  const tok = (sub: string) => new SignJWT({}).setProtectedHeader({ alg: "RS256", kid: "k" }).setSubject(sub)
    .setIssuer("https://t.example.test/").setAudience("https://api").setExpirationTime("5m").sign(privateKey);
  let verified = true, asked = 0;
  const fetcher = (async (url: string | URL) => {
    asked++;
    assert.equal(String(url), "https://t.example.test/userinfo");
    return new Response(JSON.stringify({ email: "loren@example.test", email_verified: verified }));
  }) as typeof fetch;
  const verify = auth0Verifier({ domain: "t.example.test", audience: "https://api", keys, fetcher });
  const { accounts } = inMemoryRepositories();
  const me = await signIn(accounts, await verify(await tok("email|1")), "loren@example.test");
  assert.deepEqual(me.roles, ["admin", "gm"]);
  assert.equal(asked, 1);
  await signIn(accounts, await verify(await tok("email|1")), "loren@example.test");
  assert.equal(asked, 1, "linked: userinfo isn't asked again");
  verified = false;
  await assert.rejects(signIn(accounts, await verify(await tok("email|2")), null), /didn't include an email/);
});
