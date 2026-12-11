import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import type { Claims } from "@wanderlust/services";

/** Checks an access token and answers its claims; throws for anything not valid (G0e API-6). */
export type Verify = (token: string) => Promise<Claims>;

/** The claim the tenant's login Action adds with the verified email (docs/auth-and-mail.md, step 6). */
export const EMAIL_CLAIM = "https://wanderlust-vtt.com/email";

/**
 * Auth0's access tokens: RS256, signed by a key from the tenant's published set (fetched once, cached, refetched when
 * a new key id appears), from the tenant's issuer, for our audience, not expired. Tests pass their own `keys`.
 */
export function auth0Verifier(o: { domain: string; audience: string; keys?: JWTVerifyGetKey }): Verify {
  const issuer = `https://${o.domain.replace(/^https?:\/\//, "").replace(/\/$/, "")}/`;
  const keys = o.keys ?? createRemoteJWKSet(new URL(".well-known/jwks.json", issuer));
  return async (token) => {
    const { payload } = await jwtVerify(token, keys, { issuer, audience: o.audience, algorithms: ["RS256"] });
    if (!payload.sub) throw new Error("No subject.");
    const email = payload[EMAIL_CLAIM] ?? payload.email;
    return { subject: payload.sub, email: typeof email === "string" ? email : null };
  };
}
