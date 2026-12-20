/**
 * SYS4: nothing in the apps hard-codes a rule the system owns. The rules moved into the bundle (SYS1-SYS3) are asked of
 * the loaded system (apps/api/src/system.ts, the web's useSystem): importing them from the engine again fails here.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("../../", import.meta.url).pathname;
const DIRS = ["api/src", "web/app", "web/components", "web/lib"];
/** Each engine module, and the rules from it that are the system's now. */
const MOVED: Record<string, string[]> = {
  attributes: ["ATTRIBUTES", "SKILLS_BY_ATTRIBUTE", "modifier"],
  health: ["changeHealth", "isDown"],
  dice: ["rollEach", "totalOf"],
  gear: ["whyNot"],
};

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? (n === "node_modules" || n === ".next" ? [] : files(p)) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

test("the apps ask the system for its rules, never import them from the engine", () => {
  const found: string[] = [];
  for (const f of DIRS.flatMap((d) => files(join(ROOT, d)))) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+"@wanderlust\/engine\/(\w+)"/g)) {
      const names = m[1]!.split(",").map((x) => x.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0]!);
      for (const n of names) if (MOVED[m[2]!]?.includes(n)) found.push(`${f.slice(ROOT.length)}: ${n} from @wanderlust/engine/${m[2]}`);
    }
    // gearProblems checks with the rules it's given: the system's, never its own default.
    for (const call of src.matchAll(/gearProblems\(((?:[^()]|\([^()]*\))*)\)/g)) if (call[1]!.split(",").length < 4) found.push(`${f.slice(ROOT.length)}: gearProblems without the system's rules`);
  }
  assert.deepEqual(found, []);
});
