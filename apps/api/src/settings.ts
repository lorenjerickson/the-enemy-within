/**
 * The API's settings, checked once at start (G7-1): every missing one is named together, so a deploy with a setting
 * left out stops at once with the whole list, instead of failing on the first or later on a request. Locally they come
 * from .env.local; on Fly from the app's secrets (docs/deploying.md).
 */
export type Env = Record<string, string | undefined>;

/** Always needed. */
const ALWAYS = ["AUTH0_DOMAIN", "AUTH0_AUDIENCE", "APP_BASE_URL"] as const;
/** Needed when deployed (NODE_ENV=production): locally these have development defaults or can be off. */
const DEPLOYED = ["DATABASE_URL", "RESEND_API_KEY", "MAIL_FROM"] as const;
/** Object storage: each setting by its Tigris name (as `fly storage create` sets it) or its S3_* name (s3.ts). */
const STORAGE = [["AWS_ENDPOINT_URL_S3", "S3_ENDPOINT"], ["AWS_ACCESS_KEY_ID", "S3_ACCESS_KEY_ID"], ["AWS_SECRET_ACCESS_KEY", "S3_SECRET_ACCESS_KEY"], ["BUCKET_NAME", "S3_BUCKET"]] as const;

const set = (env: Env, k: string) => Boolean(env[k]?.trim());

/** The settings that are missing, in the order a reader would fix them. Empty when the API can start. */
export function missingSettings(env: Env): string[] {
  const missing: string[] = ALWAYS.filter((k) => !set(env, k));
  const deployed = env.NODE_ENV === "production";
  if (deployed) missing.push(...DEPLOYED.filter((k) => !set(env, k)));
  else if (set(env, "RESEND_API_KEY") && !set(env, "MAIL_FROM")) missing.push("MAIL_FROM");
  if (deployed) for (const names of STORAGE) if (!names.some((k) => set(env, k))) missing.push(names.join(" or "));
  return missing;
}

/** Throws one error naming every missing setting. */
export function checkSettings(env: Env): void {
  const missing = missingSettings(env);
  if (missing.length)
    throw new Error(`The API can't start: ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} not set (see .env.example and docs/deploying.md).`);
}
