import { makePool, postgresRepositories } from "@wanderlust/db";
import { createApi } from "./api.ts";
import { auth0Verifier } from "./auth/tokens.ts";
import { Outbox, ResendMailer } from "./mail/mailer.ts";
import { openAiPictures } from "./media/openai.ts";
import { s3Objects, s3SettingsFromEnv } from "./media/s3.ts";
import { checkSettings } from "./settings.ts";

/** The new API (G2): PostgreSQL, Auth0 sign-in, on API_PORT (3001). Settings come from .env.local. */
async function main() {
  checkSettings(process.env);
  const need = (k: string) => {
    const v = process.env[k]?.trim();
    if (!v) throw new Error(`${k} is not set (see .env.example and docs/auth-and-mail.md).`);
    return v;
  };
  const storage = s3SettingsFromEnv();
  if (!storage) console.warn("Media storage isn't set up (S3_* in .env.example): the media library is off.");
  const objects = storage ? await s3Objects(storage, [need("APP_BASE_URL")]) : null;
  const app = await createApi({
    objects,
    pictures: openAiPictures(process.env),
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
main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
