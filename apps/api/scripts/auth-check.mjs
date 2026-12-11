// `pnpm auth:check` (G2 task 1): confirms the sign-in and mail settings in .env.local are filled in and accepted by
// Auth0 and Resend, without printing a value and without sending anything. See docs/auth-and-mail.md.
const NEED = ["AUTH0_DOMAIN", "AUTH0_CLIENT_ID", "AUTH0_CLIENT_SECRET", "AUTH0_AUDIENCE", "AUTH0_SECRET", "APP_BASE_URL",
  "API_URL", "FIRST_ADMIN_EMAIL", "RESEND_API_KEY", "MAIL_FROM"];
let ok = true;
const line = (good, what, detail = "") => {
  if (!good) ok = false;
  console.log(`${good ? "✓" : "✗"} ${what}${detail ? `: ${detail}` : ""}`);
};
const env = (k) => process.env[k]?.trim() ?? "";

for (const k of NEED) line(!!env(k), k, env(k) ? "set" : "missing from .env.local");

const domain = env("AUTH0_DOMAIN");
line(!/^https?:\/\//.test(domain) && !domain.endsWith("/"), "AUTH0_DOMAIN is a bare domain", domain ? "" : "missing");
try {
  const keys = await (await fetch(`https://${domain}/.well-known/jwks.json`)).json();
  line((keys.keys ?? []).length > 0, "Auth0 signing keys load", `${(keys.keys ?? []).length} key(s)`);
} catch (e) {
  line(false, "Auth0 signing keys load", e.message);
}
// A server-to-server token request proves the client, its secret and the audience: "access_denied" means all three
// are real (the web app simply isn't allowed machine-to-machine access, which it doesn't need).
try {
  const res = await fetch(`https://${domain}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ grant_type: "client_credentials", client_id: env("AUTH0_CLIENT_ID"),
      client_secret: env("AUTH0_CLIENT_SECRET"), audience: env("AUTH0_AUDIENCE") }),
  });
  const body = await res.json().catch(() => ({}));
  const real = res.ok || body.error === "access_denied";
  line(real, "Auth0 client, secret and audience", real ? "accepted" : `${body.error}: ${body.error_description ?? ""}`);
} catch (e) {
  line(false, "Auth0 client, secret and audience", e.message);
}
try {
  const res = await fetch("https://api.resend.com/domains", { headers: { authorization: `Bearer ${env("RESEND_API_KEY")}` } });
  const body = await res.json().catch(() => ({}));
  line(res.ok, "Resend key", res.ok ? "accepted" : body.message ?? res.status);
  const from = env("MAIL_FROM").match(/@([^>\s]+)/)?.[1];
  const verified = (body.data ?? []).some((d) => d.name === from && d.status === "verified");
  line(verified, "MAIL_FROM's domain is verified in Resend", from ?? "no address in MAIL_FROM");
} catch (e) {
  line(false, "Resend key", e.message);
}
line(/^[^@\s]+@[^@\s]+$/.test(env("FIRST_ADMIN_EMAIL")), "FIRST_ADMIN_EMAIL is an email address");
line(env("AUTH0_SECRET").length >= 32, "AUTH0_SECRET is long enough", "at least 32 characters");

console.log(ok ? "\nAll good. Still to prove by signing in: the login Action and Auth0's mail through Resend." : "\nFix the ✗ lines (docs/auth-and-mail.md).");
process.exit(ok ? 0 : 1);
