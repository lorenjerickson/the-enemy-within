// A server component may render what a "use client" module exports, but never call it: Next.js refuses at run time
// ("Attempted to call sessionHref() from the server"), and neither typecheck nor the build catches it. This finds,
// across the app, a server file (no "use client") importing a plain function (a lowercase export) from a client module.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
  d.name === "node_modules" || d.name.startsWith(".") || d.name === "tests" ? [] : d.isDirectory() ? files(join(dir, d.name)) : /\.tsx?$/.test(d.name) && !d.name.endsWith(".d.ts") ? [join(dir, d.name)] : []);
const isClient = (src: string) => /^\s*(\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*["']use client["']/.test(src);
const at = (from: string, spec: string) => {
  if (!spec.startsWith(".")) return null;
  const base = resolve(dirname(from), spec);
  return [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find((p) => existsSync(p) && /\.tsx?$/.test(p)) ?? null;
};

test("no server component calls a plain function a client module exports", () => {
  const all = [...files(join(ROOT, "app")), ...files(join(ROOT, "components")), ...files(join(ROOT, "lib"))];
  const bad: string[] = [];
  for (const f of all) {
    const src = readFileSync(f, "utf8");
    if (isClient(src) || /^\s*["']use server["']/.test(src)) continue;
    for (const m of src.matchAll(/import\s+(?!type\b)\{([^}]*)\}\s+from\s+["']([^"']+)["']/g)) {
      const target = at(f, m[2]!);
      if (!target || !isClient(readFileSync(target, "utf8"))) continue;
      const plain = m[1]!.split(",").map((x) => x.trim()).filter((x) => x && !x.startsWith("type ")).map((x) => x.split(/\s+as\s+/)[0]!).filter((x) => /^[a-z]/.test(x));
      for (const name of plain) bad.push(`${f.slice(ROOT.length + 1)}: ${name} from ${target.slice(ROOT.length + 1)}`);
    }
  }
  assert.deepEqual(bad, []);
});
