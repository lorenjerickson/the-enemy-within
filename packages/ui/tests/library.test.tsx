import { test } from "node:test";
import assert from "node:assert/strict";
import { Card, CardGrid, EmptyState, LibraryToolbar, Section, TabbedEditor } from "../src/index.ts";
import { html } from "./render.ts";

test("a card with artwork shows its image on a square over the name; one without, its name and description (Q5)", () => {
  const pic = html(<Card title="Lantern" href="/i/1" meta="Tool" image="/a.png" />);
  assert.match(pic, /<a href="\/i\/1"[^>]*>.*aspect-square.*<img src="\/a.png" alt=""/);
  assert.match(pic, /Lantern/);
  const none = html(<Card title="Lantern" href="/i/1" placeholder="Tool" />);
  assert.match(none, /aspect-square[^"]*">Tool<\/span>/, "a thing that could have an image and has none shows its placeholder");
  const text = html(<Card title="Haste" href="/e/1" description="Moves twice as fast." />);
  assert.doesNotMatch(text, /aspect-square/);
  assert.match(text, /bg-surface-1/);
  assert.match(text, /line-clamp-2[^"]*">Moves twice as fast\./);
});

test("cards sit in one grid, a list for assistive technology", () => {
  const g = html(<CardGrid label="Items"><Card title="A" href="/a" /></CardGrid>);
  assert.match(g, /^<ul aria-label="Items" class="[^"]*grid/);
  assert.match(g, /<li class="[^"]*min-w-0[^"]*"><a href="\/a"/);
});

test("a card without a link plays its own artwork and has its buttons outside the card (media)", () => {
  const m = html(<Card title="Rain" art={<audio src="/r.mp3" />} actions={<button type="button">Rename</button>} />);
  assert.match(m, /^<li[^>]*><div class="[^"]*">/);
  assert.doesNotMatch(m, /<a /);
  assert.match(m, /aspect-square[^"]*"><audio src="\/r.mp3">/);
  assert.match(m, /<\/div><span class="[^"]*"><button type="button">Rename<\/button><\/span><\/li>$/);
});

test("the toolbar: a search form on q keeping its other parameters, filter chips with the current one marked", () => {
  const t = html(<LibraryToolbar search={{ placeholder: "Search items", value: "rope", hidden: { type: "tool" } }} filters={[{ label: "All", href: "?" }, { label: "Tools", href: "?type=tool", active: true }]} />);
  assert.match(t, /<form role="search"/);
  assert.match(t, /placeholder="Search items"[^>]*name="q" value="rope"/);
  assert.match(t, /<input type="hidden" name="type" value="tool"\/>/);
  assert.match(t, /<a href="\?type=tool" aria-current="true"[^>]*border-amber[^>]*>Tools<\/a>/);
  assert.doesNotMatch(t.match(/<a href="\?"[^>]*>/)![0], /aria-current/);
});

test("an empty library says what it holds and offers the first one; a section is titled", () => {
  assert.match(html(<EmptyState title="No creatures yet" action={<a href="/new">Add creature</a>}>Creatures live here.</EmptyState>), /No creatures yet.*Creatures live here\..*Add creature/);
  assert.match(html(<Section title="Health"><p>x</p></Section>), /<section[^>]*><div[^>]*><h2[^>]*uppercase[^>]*>Health<\/h2><span aria-hidden="true" class="h-px/);
  assert.doesNotMatch(html(<Section title="Health"><p>x</p></Section>), /border|bg-surface/, "a label and a divider, not a box");
});

test("a tabbed editor keeps every tab in the form, shows the first, and marks tabs with unsaved changes (Q6)", () => {
  const e = html(<TabbedEditor label="Item" changed={["mods"]} tabs={[{ key: "overview", label: "Overview", content: <input name="name" /> }, { key: "mods", label: "Modifiers", content: <input name="mod" /> }]} footer={<button>Save</button>} />);
  assert.match(e, /role="tablist" aria-label="Item"/);
  assert.match(e, /id="tab-overview" aria-selected="true"/);
  assert.match(e, /id="tab-mods" aria-selected="false"[^>]*>Modifiers<span aria-label="unsaved changes"/);
  assert.match(e, /id="panel-mods" aria-labelledby="tab-mods" hidden=""/);
  assert.match(e, /name="mod"/, "hidden tabs stay in the form");
  assert.match(e, /Save<\/button>/);
});
