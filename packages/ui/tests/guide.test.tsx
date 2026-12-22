import { test } from "node:test";
import assert from "node:assert/strict";
import { GuideDrawer } from "../src/Guide.tsx";
import { html } from "./render.ts";

const steps = [
  { key: "a", label: "The table is on the platform", status: "done" as const },
  { key: "b", label: "A system to play", status: "current" as const },
  { key: "c", label: "Its items", status: "skipped" as const },
  { key: "d", label: "Build the world", status: "todo" as const },
];

test("W1: the guide drawer counts its done steps and marks the current one", () => {
  const m = html(<GuideDrawer title="From nothing to your first session" steps={steps} action={<button>Start</button>} hide={<button>Hide guide</button>} />);
  assert.match(m, /^<aside aria-label="Guide"/);
  assert.match(m, /1 of 4 done/);
  assert.equal(m.match(/aria-current="step"/g)?.length, 1);
  assert.match(m, /aria-current="step" data-status="current"[^>]*>.*A system to play/);
  assert.match(m, /data-status="skipped"/);
  assert.match(m, /\(Skipped\)/);
  assert.doesNotMatch(m, /text-\[(10|11)px\]|text-caption/, "no text under 12 px");
});
