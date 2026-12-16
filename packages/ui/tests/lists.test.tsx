import { test } from "node:test";
import assert from "node:assert/strict";
import type { ReactNode } from "react";
import { DetailList, DetailRow, ListRow, SectionLabel, Table, Tabs } from "../src/Lists.tsx";
import { Chip } from "../src/Chip.tsx";
import { classes, html } from "./render.ts";

const tabs = [{ label: "Catalog", href: "/c", count: 12, active: true }, { label: "Professions", href: "/p", count: 4 }, { label: "Backgrounds", href: "/b" }];

test("tabs are a named navigation; the active tab is the current page, amber-lined, and counts are muted", () => {
  const m = html(<Tabs label="Characters" tabs={tabs} />);
  assert.match(m, /^<nav aria-label="Characters"/);
  assert.match(m, /<a href="\/c" aria-current="page" class="[^"]*border-amber text-fg[^"]*">Catalog<span class="text-small text-fg-muted">12<\/span><\/a>/);
  assert.match(m, /<a href="\/p" class="[^"]*border-transparent text-fg-secondary/);
  assert.match(m, /Backgrounds<\/a>/); // no count, no count span
});

test("tabs and rows render their links with the app's link component", () => {
  const Fake = ({ href, children, ...rest }: { href: string; className?: string; children?: ReactNode }) => <a data-fake="" href={href} {...rest}>{children}</a>;
  assert.equal(html(<Tabs label="x" tabs={tabs} link={Fake} />).match(/data-fake/g)?.length, 3);
  assert.match(html(<ListRow title="Lantern" href="/i/1" link={Fake} />), /data-fake/);
});

test("a list row: glyph, title, chip, subtitle; a link has a chevron", () => {
  const m = html(<ListRow glyph="sword" title="Ember sword" subtitle="Weapon · 3 lb" chip={<Chip tone="amber">Draft</Chip>} href="/i/1" />);
  assert.match(m, /data-icon="sword"/);
  assert.match(m, /Ember sword<\/span><span data-tone="amber"/);
  assert.match(m, /Weapon · 3 lb/);
  assert.match(m, /data-icon="chevR"/);
  assert.doesNotMatch(html(<ListRow title="Static" />), /chevR|<a /);
});

test("a selected row is the current page on surface/2, with the amber bar and a teal glyph; a danger row's glyph is red", () => {
  const m = html(<ListRow glyph="box" title="Rope" selected href="/i/2" />);
  assert.match(m, /aria-current="page"/);
  assert.ok(classes(m).has("bg-surface-2"));
  assert.match(m, /h-\[42px\] w-0\.5[^"]*bg-amber/);
  assert.match(m, /bg-teal-tint text-teal/);
  assert.match(html(<ListRow glyph="alert" title="Pit trap" danger />), /bg-danger-tint text-danger/);
});

test("detail rows pair a 140 px muted label with its value", () => {
  const m = html(<DetailList><DetailRow label="Created">2 Dec 2026</DetailRow></DetailList>);
  assert.match(m, /^<dl[^>]*><div[^>]*><dt class="w-\[140px\][^"]*text-fg-muted">Created<\/dt><dd[^>]*text-fg">2 Dec 2026<\/dd><\/div><\/dl>$/);
});

test("a section label is a heading with a rule, and an optional amber action", () => {
  const m = html(<SectionLabel action={<a href="/new">Add</a>}>Levels</SectionLabel>);
  assert.match(m, /<h2 class="[^"]*uppercase tracking-\[0\.08em\] text-fg-muted">Levels<\/h2><span aria-hidden="true" class="h-px flex-1 bg-line-subtle">/);
  assert.match(m, /text-amber[^"]*"><a href="\/new">Add<\/a>/);
  assert.match(html(<SectionLabel as="h3">Lights</SectionLabel>), /<h3 /);
});

test("a table has caption-styled column headers; the first column is primary, the rest secondary", () => {
  const m = html(<Table caption="Items" head={["Name", "Kind"]} rows={[{ key: "1", cells: ["Rope", "Utility"] }]} />);
  assert.match(m, /<caption class="sr-only">Items<\/caption>/);
  assert.match(m, /<th scope="col" class="[^"]*text-caption uppercase[^"]*">Name<\/th>/);
  assert.match(m, /<td class="[^"]*text-body-strong text-fg">Rope<\/td><td class="[^"]*text-body text-fg-secondary">Utility<\/td>/);
});
