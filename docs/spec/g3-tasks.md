# G3 task list: the API

The green-field plan's G3 ([greenfield-plan.md](../greenfield-plan.md)): NestJS resources and commands as each area is
ported, the typed client in the UI's own terms, and the live gateway pushing changes. It builds on G1's authoring
(revisions, layers, versions, pins) and G2's guard, and on the signed-off spec: G0e API-9, API-10, API-15 (authoring
views), API-16, API-17 (the socket's sign-in and rooms), API-23. **This list is G3's scope: anything not on it goes to
BACKLOG.md.** Drafted 2026-12-11, approved by Loren 2026-12-11 (with his changes: items partial, owner-only drafts rooms, item and campaign cards).

G3 proves the API's shape on one area end to end, **items**, so that every Tier 2 slice after it (F1 to F7) adds its
area the same way: contracts, endpoints, client calls, screens, live updates.

## What Loren can try at the end

In the new app (`pnpm dev`, signed in as in G2):

1. **A world's items.** On the home page, a world opens to its **Items**: the list, folded from the draft. You add an
   item (name, weight), edit it, and remove it.
2. **Two people editing.** With the same item open in two browser tabs, saving in one shows in the other within a
   second, with no refresh (the gateway). Saving in the second tab, still based on the old revision, is refused as a
   conflict, with the newer values shown and a choice to keep yours or take theirs.
3. **Publishing and pins.** **Publish** makes a version of the world's draft. A campaign (made on the world page) is
   pinned to a version: it sees the world's items as they were in that version, and **Update to latest** moves its pin.
4. **Overlay in a campaign.** In a campaign, editing a world item writes the change in the campaign's layer only: the
   world's item is untouched, and the campaign's list marks it as changed here, with **Revert to the world's** to
   remove the overlay.
5. **Access, still.** Another GM's world or campaign answers not found, over HTTP and on the socket; while acting as a
   character, saving is refused (G2).
6. `pnpm check` passes; `pnpm api:demo` gains the authoring story (create, conflict, publish, pin, overlay, a socket
   update arriving).

Not deployed (G7). Production keeps running the frozen app.

## Decisions I've taken (say if you want any changed)

1. **One area, items.** The other kinds (creatures, effects, actions, characters, maps, the story) arrive with their
   Tier 2 slices, each adding its contracts, endpoints, client calls and screens the way items do here.
   **Items aren't complete in G3** (Loren, 2026-12-11): only their own fields (name, type, description, picture, weight, value, rarity, quality; Loren 2026-12-11: rarity and quality as item 25's two scales). The effects and actions
   an item carries come with F2, when those kinds exist to link to.
2. **The socket signs in like a request.** A screen connects with its access token; joining a room is authorized by
   the guard's rules (API-17, EV50). G3's rooms are a world's or a campaign's **drafts**: only the GM who owns that world
   or campaign may join, and gets `{kind, id, revision}` when an artifact changes (Loren, 2026-12-11). Run rooms, positions and replay come with G4's events.
3. **The browser gets its token from the app's session** (Auth0's SDK serves a short-lived access token to the
   signed-in page), only to open the socket; HTTP calls still go through the app's server.
4. **The old live controller in `apps/api` goes** (the `x-tew-key` endpoint copied from the frozen app; the frozen
   app has its own in `legacy/apps/api`).
5. **Conflicts are resolved by the person, in the form.** The API refuses a stale save (API-9's `If-Match`); the
   screen shows both values per field, and saving again bases on the newer revision. No automatic merge.
6. **Not in G3:** the rebase preview and its conflicts view (M10a: F1), a run's rebase (a command: G4), graph
   queries (`related`: F5), generated names and artwork (API-11: with F2's creatures), media (G6).

## Screen wording (for your review with the list)

- World page: the world's name as the heading; tabs **Items** · **Campaigns** · **Versions**.
- Items (Loren, 2026-12-11): a wrapping list of **cards**, each with the item's picture, name, type and short
  description; clicking anywhere on a card opens its edit page. Button **Add item**. Empty: "No items yet." An item
  with no picture shows a plain placeholder with its type.
- Item form (its own page): **Name**, **Type** (Consumable, Armor, Weapon, Ingredient, Tool, Utility, Container, as
  today), **Description**, **Picture** (shown if the item has one), **Weight** (optional, a number); buttons **Save**, **Remove** (asks "Remove {name}? It stays
  in published versions.").
- Conflict: **"{name} was changed while you were editing."** The fields this page changed, side by side in two
  columns, **Yours** and **Saved**, with **Keep mine** under Yours and **Take theirs** under Saved (Loren, 2026-12-11).
- Confirmations (publish, remove) use the app's own dialog, never the browser's (Loren, 2026-12-11: the built-in
  browser blocks it).
- Versions: **Publish** ("Publish the world as it is now? Campaigns can then update to it."); a list of versions with
  their numbers and dates.
- Campaigns (Loren, 2026-12-11): a wrapping list of **larger cards**, each with the campaign's name, "Pinned to
  version {n}" or "Not pinned yet", and **Update to latest** when a newer version exists; **New campaign** (name).
  The card's image is a crop of the map level where play begins; if no starting area is set, the top-level location;
  if there are no locations, a solid background. Locations and maps arrive with F4, so in G3 every card shows the
  solid background, and F4 fills in the rest of the rule.
- Campaign items: as the world's, plus a mark **"Changed in this campaign"** and a button **Revert to the world's**.
- Live: when another tab saves the open item, the form's values update and a line says **"Updated just now."** If
  you have unsaved changes, it says **"Someone saved a newer version. Your changes are kept; saving will ask which to
  keep."** instead.

## Tasks

1. **Authoring contracts** (`@wanderlust/contracts`, zod): folded items with links and revision; create, change (with
   the base revision), remove; lists; publish and versions; campaigns (create, list, pin, update to latest); the
   socket's join and update messages. **Review point:** these come to you before tasks 3–8 are written.
2. **Services gaps** (contract tests first, both stores): item fields gain type, description and picture (as today's
   catalogue has them); versions listed with numbers and dates; a campaign's pin
   and the world's latest version in its summary; an artifact's origin in a campaign (world, campaign, or both:
   "changed here"); removing a campaign's overlay (reverting to the world's).
3. **Authoring endpoints** (`apps/api`): API-9's under `/worlds/:w` and `/worlds/:w/campaigns/:c`, with `If-Match`;
   API-10's publish and the campaign's pin; each tested for success and refusals, on both stores.
4. **The gateway** (`apps/api`): socket.io with the token checked on connect (the G2 verifier), joins authorized by
   `scopes.prove`, drafts rooms; a change committed by an endpoint is announced to its room after the transaction
   commits. Tests connect real sockets with signed tokens.
5. **The typed client in the UI's terms** (`@wanderlust/client`): `world.items()`, `item.save(changes)` (carrying
   the base revision and answering a conflict with both sides), `world.publish()`, `campaign.updateToLatest()`,
   `drafts.subscribe(onChange)` with rejoin after a dropped connection; the mappings to the API live only here.
6. **World page and items screens** (`apps/web`): world page, items list, item form, remove.
7. **Conflicts and live updates on screen**: the conflict view; the open item updating from the socket, or the note
   when there are unsaved changes.
8. **Versions and campaigns screens**: publish, versions list, campaigns with pins, update to latest; campaign items
   with "Changed in this campaign" and revert.
9. **Access end to end**: the G2 cases over the new endpoints and the socket, on PostgreSQL (another GM's world and
   campaign; a socket join without standing; saving while acting as a character).
10. **`pnpm api:demo`** extended with the authoring story.
11. **Each screen's journey checked in a browser** (two tabs for the live and conflict cases).
12. **Close-out:** full checks, the backlog and a report, then the merge to main once you've seen it (what ships
    since the last deploy listed; nothing of the frozen app's start-up changes, or it's tested against a
    production-era database).

## Not in G3 (where it goes)

- Other kinds of artifact: their Tier 2 slices (F2 to F5).
- The rebase preview and conflicts view for a campaign's pin (M10a): F1.
- Runs' rooms, positions, replay and playback (API-16 to API-19 for runs): G4.
- Graph queries (`related`): F5. Generated names and artwork (API-11): F2. Uploading pictures (object storage): G6;
  until then a picture is a path or URL, as the importer will bring today's.
- Production deployment of the new app and API: G7.
