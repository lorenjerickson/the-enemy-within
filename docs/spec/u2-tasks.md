# U2. The shell: tasks

Approved by Loren on 2026-12-16 ("milliseconds, and go"). The Figma shell (Setup page, "Shared shell reference",
node 2905-3527) around every existing page, on the dark page background, so the app is navigable in the new look
before the pages are restyled (U3 onward). No URL changes. U0's names and order are in `docs/visual-design.md`.

## Navigation (U0, on today's routes)

- **World:** Atlas (maps) · Bestiary (creatures) · Items · Characters (tabs: Professions) · Effects · Rules (tabs:
  Actions, Scripts) · Discoveries · Objectives · Media · Campaigns. Versions from the page header.
- **Campaign** (back link to its world's Campaigns): Atlas · Bestiary · Items · Characters (tabs: Catalog,
  Professions) · Players · Effects · Rules · Discoveries · Objectives · Runs. Versions from the page header.
- **Run** (back link to its campaign's Runs): Map · Characters · Discoveries · Objectives; Play is its primary action.
- **Setup:** Users and roles (`/users`), Invitations (`/invite`).
- **Home:** the dashboard, no secondary navigation.

## Decisions (Loren, 2026-12-16)

- **Q1** Setup holds Users and roles and Invitations; admins and GMs who can invite see it, no one else.
- **Q2** A player without the GM role sees Home only (their characters, campaigns, the Tavern); Worlds is hidden.
- **Q3** No search or jump in U2; its space in the app bar stays empty.
- **Q4** The bell holds pending invitations (today's invite banner moves into it); run notices come with F6.
- **Q5** The status bar: the live connection on the left (green connected, amber reconnecting, red down) with its
  quality in plain milliseconds beside it (hover: the latest round trip and the last minute's average, "42 ms,
  average 51 ms"), measured by a new ping on the live channel every 10 s; where you are on the right.
- **Q6** Campaign and run navigation as above.
- **Q7** Open, decided in U5: `/play` stays as it is, outside the shell. The GM must keep authoring tools in play;
  players see play only. The shell leaves parts out by role when it renders (never hidden with CSS).
- **Q8** The old light colours in `globals.css` are remapped to the tokens, so every page reads on the dark page.

## Tasks

1. Theme on the whole app: `ember-brass` on `<html>`, daisyUI's `rootcolor` back, `globals.css` remapped.
2. Ping on the live channel: a contracts message pair, the gateway's reply, `ping()` and connection state in
   `@wanderlust/client`; tested on both sides.
3. App bar and status bar (`packages/ui`), in the root layout; the mobile app bar and its menu button.
4. Secondary navigation: `SideNav`, `NavItem`, the context header; world, campaign, run and Setup navigations.
5. Page header and tabs: `PageHeader`; today's world and campaign headings, Rename and Versions moved into it;
   Characters and Rules as tabs.
6. Contextual tools: the collapsible right-hand slot (a bottom sheet on mobile), empty for now.
7. Mobile menu: drilled up below 768 px.
8. Check against Figma at 1440 and 390 px; BACKLOG; typecheck, dependency rules, build and tests.
