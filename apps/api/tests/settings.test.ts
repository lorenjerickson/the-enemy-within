import assert from "node:assert/strict";
import { test } from "node:test";
import { checkSettings, missingSettings } from "../src/settings.ts";

const local = { AUTH0_DOMAIN: "dev-x.us.auth0.com", AUTH0_AUDIENCE: "https://api.example", APP_BASE_URL: "http://localhost:3100" };
const tigris = { AWS_ENDPOINT_URL_S3: "https://fly.storage.tigris.dev", AWS_ACCESS_KEY_ID: "k", AWS_SECRET_ACCESS_KEY: "s", BUCKET_NAME: "b" };
const deployed = { ...local, ...tigris, NODE_ENV: "production", DATABASE_URL: "postgres://x", RESEND_API_KEY: "re_x", MAIL_FROM: "a@b.c" };

test("locally, the Auth0 settings and the app's address are enough", () => {
  assert.deepEqual(missingSettings(local), []);
});

test("every missing setting is named together", () => {
  assert.deepEqual(missingSettings({}), ["AUTH0_DOMAIN", "AUTH0_AUDIENCE", "APP_BASE_URL"]);
  assert.throws(() => checkSettings({ ...local, APP_BASE_URL: " " }), /APP_BASE_URL is not set/);
});

test("a Resend key locally needs its sender", () => {
  assert.deepEqual(missingSettings({ ...local, RESEND_API_KEY: "re_x" }), ["MAIL_FROM"]);
});

test("deployed, the database, mail and storage are needed too", () => {
  assert.deepEqual(missingSettings(deployed), []);
  assert.deepEqual(missingSettings({ ...local, NODE_ENV: "production" }), [
    "DATABASE_URL", "RESEND_API_KEY", "MAIL_FROM",
    "AWS_ENDPOINT_URL_S3 or S3_ENDPOINT", "AWS_ACCESS_KEY_ID or S3_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY or S3_SECRET_ACCESS_KEY", "BUCKET_NAME or S3_BUCKET",
  ]);
});

test("storage named as S3_* works too, and a partial one names what's left", () => {
  const rest: Record<string, string> = { ...deployed };
  for (const k of Object.keys(tigris)) delete rest[k];
  assert.deepEqual(missingSettings({ ...rest, S3_ENDPOINT: "e", S3_ACCESS_KEY_ID: "k", S3_SECRET_ACCESS_KEY: "s", S3_BUCKET: "b" }), []);
  assert.deepEqual(missingSettings({ ...rest, S3_ENDPOINT: "e" }), ["AWS_ACCESS_KEY_ID or S3_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY or S3_SECRET_ACCESS_KEY", "BUCKET_NAME or S3_BUCKET"]);
});
