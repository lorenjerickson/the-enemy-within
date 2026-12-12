# F1 task list: worlds, campaigns, runs; versions and pins

Tier 2's first slice ([greenfield-plan.md](../greenfield-plan.md) F1): G0a A6 (worlds, campaigns, runs; the dashboard,
last opened first) and A7 (versions and pins), the model in [work-areas.md](../work-areas.md) ("Versions and pins",
"Rules", "The GM's places") and G0e API-10 (publish, rebase, rebase preview). **This list is F1's scope: anything not
on it goes to BACKLOG.md.** Drafted 2026-12-12, approved by Loren 2026-12-12 ("approved, continue").

## Where the new app is today

A GM can make a world and campaigns in it, publish **world** versions, and move a campaign's pin to the world's latest
version (no preview). Runs can be made and played, but nothing pins them to anything: **campaigns have no versions
yet**, so a run plays whatever the campaign is now. The home page lists worlds only; campaigns and runs are found by
going into each. Nothing can be renamed.

## What Loren can try at the end

1. **The dashboard.** Home shows your worlds, each with its campaigns, each with its runs, as cards. The world,
   campaign or run you opened last is marked **Last opened** and comes first at its level.
2. **Campaign versions.** A campaign's **Versions** tab publishes the campaign as it is now (its additions and its world
   pin) as a numbered version, with an optional note, like the world's.
3. **A run plays a version.** A new run pins the campaign's latest version; with none published, **New run** explains
   that a version must be published first. The run's card shows which version it plays, and whether a newer one exists.
4. **Updating a pin, with a preview.** On a campaign (its world pin) or a run (its campaign pin), **Update** offers
   the newer versions; picking one shows what would change before anything does: artifacts added, changed and removed
   upstream, and the **conflicts** (changed on both sides, or removed upstream while still used or changed here), each
   saying that your own version is kept. **Update to version N** applies it, all or nothing. A run's update is recorded
   in its history like any other change, so playback replays it.
5. **Renaming.** A world, a campaign and a run can be renamed (the app's own dialog).
6. Only a world's GM sees and does any of this; players see only their runs (as today).
7. `pnpm test`, `pnpm typecheck`, `pnpm build` pass; `pnpm api:demo` gains the versions story; journeys in a browser,
   locally and on staging.

## Decisions I've taken (say if you want any changed)

1. **Conflicts are listed, not resolved** (G0b question 9, answered: resolving comes later). Your own value always
   wins; the preview names each conflict so nothing changes silently. The record keeps the list, so the choosing view
   can come with change requests later.
2. **Pin to any newer version, not only the latest** (API-10's `rebase {to}`). Going back to an older version isn't
   offered (backlog if wanted).
3. **A run needs a published campaign version.** No version is made for you; the message says where to publish one.
4. **Last opened** is kept per user in the database, so it follows you between devices (the address still says where
   you are).
5. **Deleting or archiving** worlds, campaigns and runs isn't in F1 (backlog), since it needs rules for what happens
   to runs and characters.

## Screen wording (new)

- Dashboard: "Your worlds", "Last opened", "No campaigns yet.", "No runs yet.", a run's line "Plays version 3"
  (and "Version 4 is available").
- Campaign Versions tab: "Publish version", "A note for this version (optional)", "Version 2 published."
- New run without a version: "Publish a version of this campaign first: runs play a published version."
- Update: "Update", "Update to version 4", "What would change", "Added", "Changed", "Removed", "Conflicts: your own
  version is kept", "Nothing changes between these versions.", "Updated to version 4."
- Rename: "Rename", "Renamed."

## Tasks

1. Contracts: campaign versions, run pins, the rebase preview and its result, rename, last opened.
2. The store: campaign versions; runs pinned on creation; rebase preview (three-way comparison per artifact and field)
   and rebase for campaigns; last opened. Both stores, the same contract tests, row-level security checked.
3. Runs: the rebase as a run event (EV37), the preview against the run's state, replay.
4. The API: publish and list campaign versions; rebase preview and rebase for campaigns and runs; rename; last opened;
   the dashboard query.
5. The typed client.
6. Screens: the dashboard, the campaign Versions tab, run pins on cards, the Update flow with its preview, Rename.
7. End to end on PostgreSQL, and the demo's versions story.
8. Journeys in a browser, locally and on staging.
9. Close-out: checks, BACKLOG, report.
