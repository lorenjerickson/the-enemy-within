/**
 * The web app's settings check (G7-1), loaded by instrumentation.ts only in Node (it exits the process, which the Edge
 * runtime has no notion of). Every missing setting is named together. Deployed (NODE_ENV=production) the server exits,
 * since Next.js otherwise keeps a server up that can't serve; locally it only warns, so `pnpm dev` still starts.
 * Settings: .env.example; on Fly, the app's secrets (docs/deploying.md).
 */
const ALWAYS = ["APP_BASE_URL", "AUTH0_DOMAIN", "AUTH0_CLIENT_ID", "AUTH0_CLIENT_SECRET", "AUTH0_SECRET", "AUTH0_AUDIENCE"];
/** Deployed, the API's addresses have no local default to fall back on. */
const DEPLOYED = ["API_URL", "API_PUBLIC_URL"];

export function missingWebSettings(env: Record<string, string | undefined>): string[] {
  const names = env.NODE_ENV === "production" ? [...ALWAYS, ...DEPLOYED] : ALWAYS;
  return names.filter((k) => !env[k]?.trim());
}

export function checkWebSettings() {
  const missing = missingWebSettings(process.env);
  if (!missing.length) return;
  const message = `The web app is missing settings: ${missing.join(", ")} (see .env.example and docs/deploying.md).`;
  if (process.env.NODE_ENV !== "production") return console.warn(message);
  console.error(message);
  process.exit(1);
}
