# U3 tasks: the world pages

Approved by Loren 2026-12-16 ("let's go"; answers per question below). U3 restyles a world's pages on U1's primitives
inside U2's shell, from Figma's Worlds page (desktop, 1440 px). It lands as three merges, each checked by Loren:
**U3a** tasks 1–5, **U3b** tasks 6–11, **U3c** task 12. The Atlas map editor is a slice of its own after U3c.

## Decisions

- **Q1** A world's areas and a campaign's matching areas share components and are restyled together; a campaign's own
  areas (Players, Runs, Characters › Catalog) wait for U4. Agreed.
- **Q2** Only what exists is restyled. Figma features the app lacks (create world's System step, publish and impact
  review, save-impact review, duplicate / archive / restore, AI text proposals, isometric terrain, discovery accounts,
  Skills, Backgrounds) each become a backlog line. Agreed.
- **Q3** A light world overview: introduction, content counts linking to each area, Rename, Versions. Figma's health
  checks and findings wait; Create world stays one step. Agreed.
- **Q4** Navigation counts from one API call per world or campaign, read when the layout renders (current after each
  navigation, not live). Agreed.
- **Q5** Libraries are consistent by kind of data (Loren): one card component in a grid everywhere. Types with an
  image (items, creatures, catalog characters, locations, media) show their artwork; types without one (effects,
  actions, scripts, professions, discoveries, objectives, campaigns) are a grid of the same cards showing name or
  title and description. One toolbar (search, filters, Add) and one empty state.
- **Q6** Long single forms become Figma's tabbed editors: same data, one Save; a tab with unsaved changes shows a dot.
  Agreed.
- **Q7** The Atlas map editor (level editor, map tools in the tools panel) is its own slice after U3; U3 covers the
  Atlas library, location detail and forms. Agreed.
- **Q8** Areas Figma doesn't draw: Media as image cards, Actions and Scripts as title cards, the action interview
  keeps its steps restyled, the script editor takes the dark theme. Agreed.
- **Q9** `/design` goes at the end of U3; the legacy CSS layer stays for campaign, run and play pages until U4 / U5.
  Agreed.
- **Q10** Desktop first, no mobile design pass: pages stack and stay usable below 768 px; U2's mobile menu stays.
  Agreed.
- **Q11** Three merges as above. Agreed.

## Tasks

U3a
1. Shared pieces in `packages/ui`: library toolbar (search, filter chips, Add), library card (optional artwork) and
   grid, empty state, tabbed editor frame with one Save and unsaved dots, section card. Tested.
2. Navigation counts: contracts, an API route per world and campaign (one query), the client, tests; shown in the
   side navigation.
3. `/worlds` as tiles with Create world; a world overview in place of the redirect to Items.
4. Items: library cards and filters; the editor in tabs (Overview, Modifiers, Artwork).
5. Bestiary: library cards; the editor in tabs (Description, Attributes and skills, Equipment, Artwork) with the
   movement and ability editors.

U3b
6. Characters › Professions (cards; rank editor restyled). 7. Effects. 8. Rules › Actions (interview restyled) and
Scripts (dark editor). 9. Discoveries and Objectives. 10. Media. 11. A world's Campaigns.

U3c
12. Atlas: library, location detail, add location.

Throughout: each area's old repeated heading goes as it moves; legacy CSS rules no page uses are deleted; daisyUI's
card, link, tab and toggle return once nothing uses those class names. End of U3: `/design` removed (Q9). Each merge:
Figma check at 1440 px, typecheck, dependency rules, build, tests, BACKLOG, a local dev server for Loren.
