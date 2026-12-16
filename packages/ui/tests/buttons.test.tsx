import { test } from "node:test";
import assert from "node:assert/strict";
import { Button, BUTTON_KINDS, IconButton, buttonClasses } from "../src/Button.tsx";
import { Chip, CHIP_TONES } from "../src/Chip.tsx";
import { classes, html } from "./render.ts";

test("each button kind has its Figma fill and label colour", () => {
  const want = { primary: ["bg-amber", "text-on-amber", "hover:bg-amber-hover"], secondary: ["bg-surface-3", "text-fg"], ghost: ["bg-transparent", "border-line", "text-fg"], danger: ["bg-danger-tint", "text-danger"] };
  for (const kind of BUTTON_KINDS) {
    const c = classes(html(<Button kind={kind}>Save</Button>));
    for (const cls of want[kind]) assert.ok(c.has(cls), `${kind}: ${cls}`);
  }
});

test("a button is 44 px tall on mobile and 32 px from the breakpoint up, with no size prop", () => {
  const c = classes(html(<Button>Save</Button>));
  for (const cls of ["h-11", "md:h-8", "px-[18px]", "md:px-3.5", "rounded-[6px]", "text-label"]) assert.ok(c.has(cls), cls);
  // @ts-expect-error: there is no size prop
  html(<Button size="sm">Save</Button>);
});

test("a button is a plain button unless told to submit; it can carry an icon and be disabled", () => {
  assert.match(html(<Button>Go</Button>), /type="button"/);
  assert.match(html(<Button type="submit">Go</Button>), /type="submit"/);
  const m = html(<Button kind="primary" icon="plus" disabled>Add item</Button>);
  assert.match(m, /disabled=""/);
  assert.match(m, /data-icon="plus"[^>]*>.*<\/svg>Add item<\/button>/);
  assert.ok(classes(m).has("disabled:opacity-50"));
});

test("a link can look like a button of any kind", () => {
  assert.ok(buttonClasses("primary").split(" ").includes("bg-amber"));
  assert.ok(buttonClasses().split(" ").includes("bg-surface-3"));
});

test("an icon button is named by its label, 44 px on mobile and 32 px up", () => {
  const m = html(<IconButton icon="trash" label="Remove" />);
  assert.match(m, /aria-label="Remove"/);
  assert.match(m, /title="Remove"/);
  assert.match(m, /aria-hidden="true"/); // the icon itself is decorative
  for (const cls of ["size-11", "md:size-8", "text-fg-secondary", "hover:bg-surface-2"]) assert.ok(classes(m).has(cls), cls);
});

test("a chip has one of Figma's six tones, neutral by default", () => {
  const want = { neutral: "bg-surface-3", amber: "bg-amber-tint", teal: "bg-teal-tint", danger: "bg-danger-tint", success: "bg-success-tint", muted: "bg-surface-2" };
  assert.equal(CHIP_TONES.length, 6);
  for (const tone of CHIP_TONES) assert.ok(classes(html(<Chip tone={tone}>Draft</Chip>)).has(want[tone]), tone);
  assert.match(html(<Chip>Draft</Chip>), /data-tone="neutral"/);
  // @ts-expect-error: only the six tones
  html(<Chip tone="purple">x</Chip>);
});
