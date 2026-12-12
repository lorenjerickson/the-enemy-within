import assert from "node:assert/strict";
import { test } from "node:test";
import { APPS, cutover, type Context } from "../src/cutover.ts";

/** A fake command line: records every command; `fails` lists commands (joined by spaces) that exit 1. */
function fake(fails: string[] = []) {
  const ran: string[] = [];
  const exec = async (cmd: string[]) => {
    const line = cmd.join(" ");
    ran.push(line);
    return { code: fails.some((f) => line.startsWith(f)) ? 1 : 0, out: "" };
  };
  return { ran, exec };
}

const settings = { DATABASE_URL: "postgres://a", DATABASE_OWNER_URL: "postgres://o", AWS_ENDPOINT_URL_S3: "e", BUCKET_NAME: "b", AWS_ACCESS_KEY_ID: "k", AWS_SECRET_ACCESS_KEY: "s" };
const ctx = (over: Partial<Context>, exec: Context["exec"]): Context =>
  ({ target: "staging", apps: APPS.staging, backupDir: "data/cutover/staging-x", worldId: "w1", env: settings, exec, ...over });

test("a dry run checks every step and changes nothing", async () => {
  const f = fake();
  const report = await cutover(ctx({}, f.exec), { dryRun: true });
  assert.deepEqual(report.map((r) => r.status), ["ready", "ready", "ready", "ready", "blocked", "ready"]);
  assert.match(report[4].detail!, /importer \(F8\) isn't built yet/);
  assert.ok(f.ran.every((l) => l.startsWith("flyctl auth") || l.startsWith("flyctl status")), "only checks ran");
});

test("a dry run names what's missing: a sign-in, an app, the target's settings", async () => {
  const f = fake(["flyctl auth", "flyctl status -a wanderlust-staging-api"]);
  const report = await cutover(ctx({ env: { DATABASE_URL: "x" }, worldId: undefined }, f.exec), { dryRun: true });
  assert.match(report[0].detail!, /fly auth login/);
  assert.match(report[1].detail!, /Not found on Fly: wanderlust-staging-api \(/);
  assert.match(report[3].detail!, /DATABASE_OWNER_URL, S3_ENDPOINT or AWS_ENDPOINT_URL_S3, .*--world/);
});

test("a real run backs up, copies the media, and stops at the import, switching nothing", async () => {
  const f = fake();
  const report = await cutover(ctx({}, f.exec), { dryRun: false });
  assert.deepEqual(report.map((r) => r.status), ["done", "done", "done", "done", "blocked"]);
  assert.ok(f.ran.includes("flyctl ssh sftp get -a the-enemy-within /data/game.db data/cutover/staging-x/game.db"));
  assert.ok(f.ran.includes("node --import tsx scripts/media-copy.ts --from data/cutover/staging-x --world w1 --report data/cutover/staging-x/media-copy-report.json"));
});

test("a failed command stops the run there, saying which", async () => {
  const f = fake(["flyctl ssh console"]);
  const report = await cutover(ctx({}, f.exec), { dryRun: false });
  assert.equal(report.at(-1)!.status, "failed");
  assert.match(report.at(-1)!.detail!, /flyctl ssh console .* failed \(exit 1\)/);
  assert.ok(!f.ran.some((l) => l.includes("media-copy.ts")), "nothing after the failure ran");
});

test("production can't switch before F8", async () => {
  const f = fake();
  const report = await cutover(ctx({ target: "production", apps: APPS.production }, f.exec), { dryRun: true });
  assert.match(report[5].detail!, /comes with F8/);
});

test("a world that isn't on the target is named before anything runs", async () => {
  const f = fake();
  const report = await cutover({ ...ctx({}, f.exec), worldExists: async () => false }, { dryRun: false });
  assert.equal(report.at(-1)!.status, "blocked");
  assert.match(report.at(-1)!.detail!, /No world w1 on staging/);
  assert.ok(!f.ran.some((l) => l.includes("sftp")), "nothing was backed up");
});
