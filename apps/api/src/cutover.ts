/**
 * The cut-over (G7-6): moving the frozen app's campaign onto the new apps, as steps run in order. Each step has a
 * check (can it run? names what's missing) and a run. A dry run runs every check and changes nothing; a real run
 * checks then runs each step, stopping at the first that can't. Commands go through `exec`, so tests drive it.
 *
 * Until the importer (F8) exists, a real run stops at the import step: the backup and the media copy are done, nothing
 * has been switched, and production keeps running the frozen app.
 */
export type Target = "staging" | "production";
export type Exec = (cmd: string[]) => Promise<{ code: number; out: string }>;

export type Apps = { frozen: string; api: string; web: string };
export const APPS: Record<Target, Apps> = {
  staging: { frozen: "the-enemy-within", api: "wanderlust-staging-api", web: "wanderlust-staging" },
  production: { frozen: "the-enemy-within", api: "wanderlust-api", web: "wanderlust" },
};

export type Context = {
  target: Target;
  apps: Apps;
  /** Where this run's backup goes: data/cutover/<target>-<time>. */
  backupDir: string;
  /** The world the media go into (`--world`). */
  worldId?: string;
  env: Record<string, string | undefined>;
  exec: Exec;
  /** Whether the world is on the target's database (asked once its settings are there). */
  worldExists?: (worldId: string) => Promise<boolean>;
};

export type Step = {
  name: string;
  /** Null when the step can run; else what's missing, in a sentence. */
  check: (c: Context) => Promise<string | null>;
  run: (c: Context) => Promise<void>;
};

const ok = async (c: Context, cmd: string[]) => (await c.exec(cmd)).code === 0;
const must = async (c: Context, cmd: string[]) => {
  const r = await c.exec(cmd);
  if (r.code !== 0) throw new Error(`${cmd.join(" ")} failed (exit ${r.code}).`);
};

/** What the media copy needs from the target: its database (as owner) and its bucket. Checked by name only. */
const DATABASE = ["DATABASE_URL", "DATABASE_OWNER_URL"] as const;
const BUCKET = [["S3_ENDPOINT", "AWS_ENDPOINT_URL_S3"], ["S3_BUCKET", "BUCKET_NAME"], ["S3_ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID"], ["S3_SECRET_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY"]] as const;

export const STEPS: Step[] = [
  {
    name: "Fly's command line, signed in",
    check: async (c) => ((await ok(c, ["flyctl", "auth", "whoami"])) ? null : "flyctl isn't installed or isn't signed in: run `fly auth login`."),
    run: async () => {},
  },
  {
    name: "The apps and the world exist",
    check: async (c) => {
      const missing: string[] = [];
      for (const app of [c.apps.frozen, c.apps.api, c.apps.web]) if (!(await ok(c, ["flyctl", "status", "-a", app]))) missing.push(app);
      if (missing.length) return `Not found on Fly: ${missing.join(", ")} (docs/deploying.md, one-time steps).`;
      // The world, before anything is backed up, once the target's database is reachable.
      if (c.worldId && c.worldExists && c.env.DATABASE_OWNER_URL?.trim() && !(await c.worldExists(c.worldId)))
        return `No world ${c.worldId} on ${c.target}: make it there (in the app, as its GM) and pass its id.`;
      return null;
    },
    run: async () => {},
  },
  {
    name: "Back up the frozen app's database and media",
    check: async () => null,
    run: async (c) => {
      const app = ["-a", c.apps.frozen];
      await must(c, ["mkdir", "-p", c.backupDir]);
      await must(c, ["flyctl", "ssh", "sftp", "get", ...app, "/data/game.db", `${c.backupDir}/game.db`]);
      await must(c, ["flyctl", "ssh", "console", ...app, "-C", "tar -czf /tmp/cutover-images.tgz -C /data images"]);
      await must(c, ["flyctl", "ssh", "sftp", "get", ...app, "/tmp/cutover-images.tgz", `${c.backupDir}/images.tgz`]);
      await must(c, ["tar", "-xzf", `${c.backupDir}/images.tgz`, "-C", c.backupDir]);
    },
  },
  {
    name: "Copy the media into the target's storage",
    check: async (c) => {
      const missing: string[] = DATABASE.filter((k) => !c.env[k]?.trim());
      for (const names of BUCKET) if (!names.some((k) => c.env[k]?.trim())) missing.push(names.join(" or "));
      if (!c.worldId) missing.push("--world");
      return missing.length ? `Needs the target's settings: ${missing.join(", ")} (docs/deploying.md, the cut-over).` : null;
    },
    run: async (c) => {
      // Run directly, not through `pnpm media:copy`, whose --env-file would fill gaps from the Mac's .env.local.
      await must(c, ["node", "--import", "tsx", "scripts/media-copy.ts", "--from", c.backupDir, "--world", c.worldId!, "--report", `${c.backupDir}/media-copy-report.json`]);
    },
  },
  {
    name: "Import the campaign (F8)",
    check: async () => "The importer (F8) isn't built yet: the cut-over stops here, and nothing has been switched.",
    run: async () => {},
  },
  {
    name: "Point the address at the new app",
    check: async (c) => (c.target === "staging" ? null : "Production's switch comes with F8 (its address and certificate)."),
    run: async () => {},
  },
];

export type Report = { step: string; status: "ready" | "done" | "blocked" | "failed"; detail?: string }[];

/** Dry run: every check, nothing changed. Real run: check then run each step, stopping at the first that can't. */
export async function cutover(c: Context, opts: { dryRun: boolean; steps?: Step[] }): Promise<Report> {
  const report: Report = [];
  for (const step of opts.steps ?? STEPS) {
    const problem = await step.check(c);
    if (problem) {
      report.push({ step: step.name, status: "blocked", detail: problem });
      if (opts.dryRun) continue;
      return report;
    }
    if (opts.dryRun) {
      report.push({ step: step.name, status: "ready" });
      continue;
    }
    try {
      await step.run(c);
      report.push({ step: step.name, status: "done" });
    } catch (e) {
      report.push({ step: step.name, status: "failed", detail: e instanceof Error ? e.message : String(e) });
      return report;
    }
  }
  return report;
}
