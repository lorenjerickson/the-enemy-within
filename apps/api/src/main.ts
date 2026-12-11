import { makePool, postgresRepositories } from "@wanderlust/db";
import { createApi } from "./api.ts";
import { auth0Verifier } from "./auth/tokens.ts";
import { Outbox, ResendMailer } from "./mail/mailer.ts";

/** The new API (G2): PostgreSQL, Auth0 sign-in, on API_PORT (3001). Settings come from .env.local. */
async function main() {
  const need = (k: string) => {
    const v = process.env[k]?.trim();
    if (!v) throw new Error(`${k} is not set (see .env.example and docs/auth-and-mail.md).`);
    return v;
  };
  const app = await createApi({
    repos: postgresRepositories(makePool()),
    verify: auth0Verifier({ domain: need("AUTH0_DOMAIN"), audience: need("AUTH0_AUDIENCE") }),
    mailer: process.env.RESEND_API_KEY?.trim() ? new ResendMailer(process.env.RESEND_API_KEY.trim(), need("MAIL_FROM")) : new Outbox(true),
    settings: { firstAdminEmail: process.env.FIRST_ADMIN_EMAIL?.trim() || null, appBaseUrl: need("APP_BASE_URL") },
  });
  app.enableCors({ origin: need("APP_BASE_URL"), allowedHeaders: ["authorization", "content-type", "acting-as"] });
  const port = Number(process.env.API_PORT ?? 3001);
  await app.listen(port);
  console.log(`API listening on port ${port}`);
}
void main();
