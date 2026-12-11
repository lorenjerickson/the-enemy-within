import { Auth0Client } from "@auth0/nextjs-auth0/server";

/**
 * Sign-in (G2; G0e API-6): Auth0's Universal Login with its passwordless email code, branded in Auth0 (Loren,
 * 2026-12-11). The session asks for an access token for our API, so the API can check it on every call.
 */
export const auth0 = new Auth0Client({
  appBaseUrl: process.env.APP_BASE_URL,
  authorizationParameters: {
    audience: process.env.AUTH0_AUDIENCE,
    scope: "openid profile email offline_access",
  },
});
