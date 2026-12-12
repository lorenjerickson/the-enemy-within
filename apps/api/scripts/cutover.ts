/**
 * `pnpm cutover --target staging|production [--world <id>] [--dry-run]` (G7-6): the cut-over's steps (src/cutover.ts).
 * --dry-run checks every step and changes nothing. A real run backs up the frozen app (data/cutover/<target>-<time>),
 * copies its media into the target's storage, and, until the importer (F8), stops there, switching nothing.
 *
 * The target's settings (its database and bucket) come only from this shell's environment, never from .env.local, so
 * a production run can't pick up local values: docs/deploying.md says how to bring them in (`fly proxy`, its secrets).
 */
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import pg from "pg";
import { APPS, cutover, type Exec, type Target } from "../src/cutover.ts";

const args = process.argv.slice(2);
const arg = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const target = arg("target") as Target | undefined;
if (target !== "staging" && target !== "production") {
  console.log("Name the target: pnpm cutover --target staging|production [--world <id>] [--dry-run]");
  process.exit(1);
}
const dryRun = args.includes("--dry-run");
const apiDir = resolve(import.meta.dirname, "..");
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const backupDir = resolve(apiDir, "../../data/cutover", `${target}-${stamp}`);

/** Checks run quietly; everything else shows its output. Every command runs from apps/api. */
const exec: Exec = (cmd) =>
  new Promise((done) => {
    const quiet = cmd[0] === "flyctl" && (cmd[1] === "auth" || cmd[1] === "status");
    const child = spawn(cmd[0], cmd.slice(1), { cwd: apiDir, stdio: quiet ? "ignore" : "inherit" });
    child.on("error", () => done({ code: 127, out: "" }));
    child.on("close", (code) => done({ code: code ?? 1, out: "" }));
  });

/** Asks the target's database (as its owner, from this shell's DATABASE_OWNER_URL) whether the world is there. */
const worldExists = async (id: string) => {
  const client = new pg.Client({ connectionString: process.env.DATABASE_OWNER_URL });
  await client.connect();
  try {
    return (await client.query("SELECT 1 FROM world WHERE id = $1", [id])).rowCount === 1;
  } finally {
    await client.end();
  }
};

const report = await cutover({ target, apps: APPS[target], backupDir, worldId: arg("world"), env: process.env, exec, worldExists }, { dryRun });
const mark = { ready: "✓", done: "✓", blocked: "✗", failed: "✗" } as const;
console.log(`\nCut-over to ${target}${dryRun ? " (dry run: nothing changed)" : ""}:`);
for (const r of report) console.log(`  ${mark[r.status]} ${r.step}${r.status === "ready" ? "" : `: ${r.status}`}${r.detail ? `. ${r.detail}` : ""}`);
if (!dryRun && report.some((r) => r.step.startsWith("Back up") && r.status === "done")) console.log(`\nBackup: ${backupDir}`);
process.exitCode = report.some((r) => r.status === "failed") ? 1 : 0;
