import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BackTo, StudioSidebar, nextSidebarTab } from "../components/StudioSidebar.tsx";

test("the vertical sidebar exposes named icon tabs and keeps the inactive panels mounted", () => {
  const html = renderToStaticMarkup(createElement(StudioSidebar, { active: 0, setActive: () => {}, children: ["domain", "library", "conditions", "filters", "formulae", "steps", "links"] }));
  assert.match(html, /role="tablist".*aria-orientation="vertical"/);
  const buttons = [...html.matchAll(/<button (.*?)>(.*?)<\/button>/g)];
  const panels = [...html.matchAll(/<div role="tabpanel"(.*?)>(.*?)<\/div>/g)];
  assert.equal(buttons.length, 7);
  assert.equal(panels.length, 7);
  for (const [i, label] of ["Domain", "Rules", "Conditions", "Filters", "Formulae", "Diagram outline", "Tools"].entries()) {
    const [, tab, icon] = buttons[i];
    const [, panel, body] = panels[i];
    assert.ok(tab.includes('role="tab"'));
    assert.ok(tab.includes('aria-label="' + label + '"') && tab.includes('title="' + label + '"'));
    assert.match(icon, /^<svg aria-hidden="true".*<\/svg>$/);
    assert.ok(tab.includes('aria-selected="' + (i === 0) + '"'));
    assert.ok(tab.toLowerCase().includes('tabindex="' + (i === 0 ? 0 : -1) + '"'));
    assert.ok(panel.includes('aria-labelledby="' + tab.match(/id="([^"]+)"/)![1] + '"'));
    assert.ok(tab.includes('aria-controls="' + panel.match(/id="([^"]+)"/)![1] + '"'));
    assert.equal(panel.includes("hidden"), i !== 0);
    assert.equal(body, "<h2>" + label + "</h2>" + ["domain", "library", "conditions", "filters", "formulae", "steps", "links"][i]);
  }
});

test("vertical tabs wrap and leave unrelated keys to the browser", () => {
  assert.equal(nextSidebarTab(0, "ArrowUp"), 6);
  assert.equal(nextSidebarTab(6, "ArrowDown"), 0);
  assert.equal(nextSidebarTab(0, "ArrowDown"), 1);
  assert.equal(nextSidebarTab(1, "Home"), 0);
  assert.equal(nextSidebarTab(1, "End"), 6);
  assert.equal(nextSidebarTab(1, "Tab"), undefined);
});

test("the way back to a list is at the top of its own tab", () => {
  const html = renderToStaticMarkup(createElement(StudioSidebar, { active: 1, setActive: () => {}, back: [null, createElement(BackTo, { list: "rules", go: () => {} })], children: ["domain", "steps"] }));
  assert.match(html, /aria-labelledby="[^"]+-tab-1"><button class="sg-back">← Back to rules<\/button><h2>Rules<\/h2>steps/);
  assert.equal(html.match(/sg-back/g)!.length, 1);
});
