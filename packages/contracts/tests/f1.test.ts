import assert from "node:assert/strict";
import { test } from "node:test";
import { Dashboard, F1_ROUTES, Opened, PublishVersion, Rebase, RebasePreview, RenameScope } from "../src/f1.ts";

const id = "01a26918-2e71-7d96-b792-fc560accc48a";

test("publishing takes an optional note, trimmed and bounded", () => {
  assert.deepEqual(PublishVersion.parse({}), {});
  assert.equal(PublishVersion.parse({ note: "  The bridge is out  " }).note, "The bridge is out");
  assert.equal(PublishVersion.safeParse({ note: "x".repeat(501) }).success, false);
});

test("a rename needs a name; an update needs a version number", () => {
  assert.equal(RenameScope.safeParse({ name: "  " }).success, false);
  assert.equal(Rebase.safeParse({ to: 0 }).success, false);
  assert.equal(Rebase.parse({ to: 3 }).to, 3);
});

test("a preview lists changes and conflicts, and can say nothing changes", () => {
  const p = RebasePreview.parse({
    from: 1, to: 2,
    changes: [{ kind: "item", id, name: "Lantern", change: "changed", fields: ["value"] }],
    conflicts: [{ kind: "item", id, name: "Lantern", reason: "changed-both", fields: ["value"] }],
  });
  assert.equal(p.conflicts[0]!.reason, "changed-both");
  assert.deepEqual(RebasePreview.parse({ from: null, to: 1, changes: [], conflicts: [] }).changes, []);
});

test("the dashboard nests runs in campaigns in worlds, each marked if opened last", () => {
  const d = Dashboard.parse({
    worlds: [{ id, name: "Valdris", lastOpened: true, campaigns: [{
      id, name: "The Enemy Within", pinnedVersion: 2, latestVersion: 3, lastOpened: false,
      runs: [{ id, name: "Tuesday group", status: "between-sessions", pinnedVersion: 1, latestVersion: 2, lastOpened: true }],
    }] }],
  });
  assert.equal(d.worlds[0]!.campaigns[0]!.runs[0]!.lastOpened, true);
  assert.equal(Opened.safeParse({ worldId: id, campaignId: null, runId: null }).success, true);
});

test("the paths", () => {
  assert.equal(F1_ROUTES.campaignRebasePreview("w", "c", 4), "/worlds/w/campaigns/c/rebase-preview?to=4");
  assert.equal(F1_ROUTES.runRebase("w", "c", "r"), "/worlds/w/campaigns/c/runs/r/rebase");
});
