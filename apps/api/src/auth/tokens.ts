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
export function auth0Verifier(o: { domain: string; audience: string; keys?: JWTVerifyGetKey; fetcher?: typeof fetch }): Verify {
  const issuer = `https://${o.domain.replace(/^https?:\/\//, "").replace(/\/$/, "")}/`;
  const keys = o.keys ?? createRemoteJWKSet(new URL(".well-known/jwks.json", issuer));
  return async (token) => {
    const { payload } = await jwtVerify(token, keys, { issuer, audience: o.audience, algorithms: ["RS256"] });
    if (!payload.sub) throw new Error("No subject.");
    const email = payload[EMAIL_CLAIM] ?? payload.email;
    if (typeof email === "string") return { subject: payload.sub, email };
    // No email in the token (the tenant has no login Action for it): on a first sign-in, ask Auth0's userinfo with the
    // same token, and take the email only if Auth0 has verified it (the code was sent there).
    const loadEmail = async () => {
      const res = await (o.fetcher ?? fetch)(new URL("userinfo", issuer), { headers: { authorization: `Bearer ${token}` } });
      if (!res.ok) return null;
      const info = (await res.json()) as { email?: unknown; email_verified?: unknown };
      return typeof info.email === "string" && info.email_verified === true ? info.email : null;
    };
    return { subject: payload.sub, email: null, loadEmail };
  };
}
