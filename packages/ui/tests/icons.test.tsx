import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { Icon, ICONS, ICON_NAMES } from "../src/Icon.tsx";
// @ts-expect-error: a plain script, without types
import { inner } from "../scripts/icons.mjs";
import { html } from "./render.ts";

const dir = new URL("../src/icons/", import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith(".svg")).map((f) => f.slice(0, -4)).sort();

test("every icon name has a file and every file a name, with the file's drawing", () => {
  assert.equal(files.length, 82);
  assert.deepEqual([...ICON_NAMES].sort(), files);
  for (const n of ICON_NAMES) assert.equal(ICONS[n], inner(readFileSync(new URL(`${n}.svg`, dir), "utf8")), `${n}: run pnpm icons`);
});

test("every icon file is a 16 px Figma icon in currentColor, with no fixed colours, ids or metadata", () => {
  for (const n of files) {
    const svg = readFileSync(new URL(`${n}.svg`, dir), "utf8");
    assert.match(svg, /viewBox="0 0 16 16"/, n);
    assert.match(svg, /currentColor/, n);
    assert.doesNotMatch(svg, /(fill|stroke)="#|\bid=|<metadata|c2pa/, n);
  }
});

test("an icon is decorative unless labelled", () => {
  const plain = html(<Icon name="check" />);
  assert.match(plain, /aria-hidden="true"/);
  assert.match(plain, /data-icon="check"/);
  assert.match(plain, /<path d="M13\.3334 4L6/);
  const named = html(<Icon name="trash" label="Remove" />);
  assert.match(named, /role="img"/);
  assert.match(named, /aria-label="Remove"/);
  assert.doesNotMatch(named, /aria-hidden/);
  assert.match(plain, /class="[^"]*size-4/, "16 px by default");
  assert.match(html(<Icon name="x" className="size-3" />), /class="inline-block shrink-0 align-middle size-3"/, "or the size it's given, alone");
});
