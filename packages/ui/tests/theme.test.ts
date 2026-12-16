import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COLORS, TYPE, cssVar, type ColorToken, type TypeStyle } from "../src/tokens.ts";

const css = readFileSync(new URL("../src/theme.css", import.meta.url), "utf8");
const declared = (name: string) => [...css.matchAll(new RegExp(`${name}:\\s*([^;]+);`, "g"))].map((m) => m[1]!.trim());

test("every Figma colour is a --wl-* variable with its Figma value, and there are no others", () => {
  assert.equal(Object.keys(COLORS).length, 22);
  for (const [token, hex] of Object.entries(COLORS)) assert.deepEqual(declared(cssVar(token as ColorToken)), [hex], token);
  const all = new Set([...css.matchAll(/(--wl-[a-z0-9-]+):\s*#/g)].map((m) => m[1]));
  assert.equal(all.size, 22);
});

test("the ember-brass daisyUI theme and the Tailwind colours use only the Figma variables", () => {
  const theme = css.slice(css.indexOf('[data-theme="ember-brass"]'), css.indexOf("@theme"));
  assert.match(theme, /color-scheme: dark/);
  const known = new Set(Object.keys(COLORS).map((t) => cssVar(t as ColorToken)));
  for (const m of css.matchAll(/var\((--wl-[a-z0-9-]+)\)/g)) assert.ok(known.has(m[1]!), m[1]);
  for (const [v, want] of [["--color-base-100", "bg-canvas"], ["--color-primary", "brand-amber"], ["--color-primary-content", "brand-on-amber"], ["--color-error", "status-danger"]] as const)
    assert.match(theme, new RegExp(`${v}: var\\(--wl-${want}\\);`), v);
});

test("the type ramp's desktop values are Figma's, and its mobile values sit below 768 px", () => {
  const [desktop, mobile] = [css.slice(css.indexOf("@theme"), css.indexOf("@layer theme")), css.slice(css.indexOf("@media (width < 48rem)"))];
  for (const [name, t] of Object.entries(TYPE) as [TypeStyle, (typeof TYPE)[TypeStyle]][]) {
    assert.match(desktop, new RegExp(`--text-${name}: ${t.size}px;\\s*--text-${name}--line-height: ${t.line}px;\\s*--text-${name}--font-weight: ${t.weight};`), name);
    if ("mobile" in t) assert.match(mobile, new RegExp(`--text-${name}: ${t.mobile.size}px;\\s*--text-${name}--line-height: ${t.mobile.line}px;`), `${name} mobile`);
    else assert.doesNotMatch(mobile, new RegExp(`--text-${name}:`), `${name} has no mobile size`);
  }
});
