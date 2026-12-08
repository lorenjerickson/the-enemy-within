// Resolve hook: "@/x" → <repo>/x, and extensionless TypeScript imports → .ts / .tsx / index.ts.
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = new URL("../", import.meta.url);
const tries = ["", ".ts", ".tsx", "/index.ts"];

export async function resolve(specifier, context, next) {
  let base = null;
  if (specifier.startsWith("@/")) base = new URL(specifier.slice(2), root);
  else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) base = new URL(specifier, context.parentURL);
  if (base) {
    const p = fileURLToPath(base);
    for (const t of tries) {
      if (fs.existsSync(p + t) && fs.statSync(p + t).isFile()) return next(pathToFileURL(p + t).href, context);
    }
  }
  // Next's own modules ("next/navigation") are CommonJS files without an exports map: Node's ESM loader needs the extension.
  if (/^next\/[\w/-]+$/.test(specifier)) return next(`${specifier}.js`, context);
  return next(specifier, context);
}
