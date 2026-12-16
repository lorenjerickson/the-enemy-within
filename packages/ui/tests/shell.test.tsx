import { test } from "node:test";
import assert from "node:assert/strict";
import { AppBar, ConnectionStatus, NavHeader, NavItem, PageHeader, SideNav, StatusBar } from "../src/Shell.tsx";
import { classes, html } from "./render.ts";

test("the app bar: wordmark, the main destinations with the current one in amber, and its end", () => {
  const m = html(<AppBar destinations={[{ label: "Home", href: "/" }, { label: "Worlds", href: "/worlds", current: true }]} end={<span id="end" />} />);
  assert.match(m, /Wanderlust<\/a>/);
  assert.match(m, /<nav aria-label="Main"/);
  assert.match(m, /<a href="\/worlds" aria-current="page" class="[^"]*border-amber text-fg[^"]*">Worlds<\/a>/);
  assert.match(m, /<a href="\/" class="[^"]*border-transparent/);
  assert.match(m, /id="end"/);
  assert.ok(classes(m).has("h-14") && classes(m).has("md:h-11"), "56 px on mobile, 44 px up");
});

test("a nav item: icon, label, count; the current one on surface/3", () => {
  const m = html(<NavItem label="Items" href="/w/items" icon="box" count={12} current />);
  assert.match(m, /aria-current="page"/);
  assert.ok(classes(m).has("bg-surface-3"));
  assert.match(m, /data-icon="box".*Items<\/span><span class="text-small text-fg-muted">12<\/span>/);
  const plain = html(<NavItem label="Media" href="/w/media" />);
  assert.doesNotMatch(plain, /aria-current|text-small/);
});

test("the secondary navigation is named, desktop-only, and carries its header with a back link", () => {
  const m = html(<SideNav label="World" header={<NavHeader title="Hello World" subtitle="Draft" back={{ label: "All worlds", href: "/worlds" }} />}><NavItem label="Items" href="/i" /></SideNav>);
  assert.match(m, /^<nav aria-label="World" class="hidden w-\[224px\][^"]*md:flex/);
  assert.match(m, /<a href="\/worlds"[^>]*><svg[^>]*data-icon="back".*?<\/svg>All worlds<\/a>/);
  assert.match(m, /Hello World<\/span><span[^>]*>Draft<\/span>/);
});

test("a page header: crumbs, title, chip, description and actions", () => {
  const m = html(<PageHeader crumbs="Hello World" title="Items" chip={<b>chip</b>} description="What the world holds." actions={<button>Go</button>} />);
  assert.match(m, /Hello World<\/div>/);
  assert.match(m, /<h1 class="[^"]*text-display[^"]*">Items<\/h1><b>chip<\/b>/);
  assert.match(m, /What the world holds\./);
  assert.match(m, /<button>Go<\/button>/);
});

test("the connection: a coloured dot, its milliseconds, and the average on hover", () => {
  const up = html(<ConnectionStatus state="connected" ms={42} average={51} />);
  assert.match(up, /title="42 ms, average 51 ms"/);
  assert.match(up, /bg-success/);
  assert.match(up, />42 ms</);
  const slow = html(<ConnectionStatus state="reconnecting" ms={42} />);
  assert.match(slow, /bg-amber/);
  assert.doesNotMatch(slow, /42 ms/, "no timing while reconnecting");
  assert.match(html(<ConnectionStatus state="down" />), /bg-danger.*Not connected/);
  assert.match(html(<StatusBar start="a" end="Hello World · Items" />), /Hello World · Items/);
});
