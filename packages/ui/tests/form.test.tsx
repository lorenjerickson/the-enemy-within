import { test } from "node:test";
import assert from "node:assert/strict";
import { Field, Input, Select, Textarea } from "../src/Form.tsx";
import { classes, html } from "./render.ts";

test("controls have Figma's look: 32 px, surface/2, no border, the body type, muted placeholder", () => {
  for (const m of [html(<Input />), html(<Select><option>One</option></Select>).replace(/^<span[^>]*>/, "")]) {
    const c = classes(m);
    for (const cls of ["h-8", "bg-surface-2", "border-0", "rounded-[6px]", "text-body", "placeholder:text-fg-muted", "focus-visible:ring-amber"]) assert.ok(c.has(cls), cls);
  }
  assert.ok(classes(html(<Textarea />)).has("min-h-[76px]"));
});

test("an input can lead with an icon; a select carries Figma's chevron", () => {
  assert.match(html(<Input icon="search" placeholder="Search" />), /data-icon="search".*<input[^>]*pl-\[34px\]/);
  assert.match(html(<Select><option>One</option></Select>), /<\/select><svg[^>]*data-icon="chevD"/);
});

test("a field ties its label, hint and error to its control", () => {
  const m = html(<Field id="name" label="Name" hint="As players see it."><Input /></Field>);
  assert.match(m, /<label for="name"[^>]*>Name<\/label>/);
  assert.match(m, /<input[^>]*id="name"/);
  assert.match(m, /aria-describedby="name-hint"/);
  assert.match(m, /<p id="name-hint"[^>]*>As players see it\.<\/p>/);
  assert.doesNotMatch(m, /aria-invalid|required/);
});

test("a required field shows an amber mark and requires its control", () => {
  const m = html(<Field id="name" label="Name" required><Input /></Field>);
  assert.match(m, /<span aria-hidden="true" class="text-amber">\*<\/span>/);
  assert.match(m, /<input[^>]*required=""/);
});

test("a field in error marks its control invalid and names the error first", () => {
  const m = html(<Field id="w" label="Weight" hint="In pounds." error="Must be a number."><Input /></Field>);
  assert.match(m, /aria-invalid="true"/);
  assert.match(m, /aria-describedby="w-error w-hint"/);
  assert.match(m, /<p id="w-error" class="[^"]*text-danger[^"]*">Must be a number\.<\/p>/);
});

test("a field works with a select and a text area as well", () => {
  assert.match(html(<Field id="t" label="Type"><Select><option>Weapon</option></Select></Field>), /<select[^>]*id="t"/);
  assert.match(html(<Field id="d" label="Description" required><Textarea /></Field>), /<textarea[^>]*id="d"[^>]*required=""/);
});
