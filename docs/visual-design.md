# Visual design

> **2026-12-22 (Loren, 2026-12-22: "pages are approved, go"): Figma's journey pages are the source of truth for UI/UX again**, as recorded in
> [figma-journeys.md](figma-journeys.md); the old inventory pages are archived and superseded.
>
> **2026-12-21 (Loren): Figma is no longer the source of truth for UI/UX.** Its design aesthetic (the foundations
> below: colour, type, components, density) is still followed strictly. Layout, navigation and screens are being
> reinvented from personas and use cases ([BACKLOG](../BACKLOG.md), item W), and Figma will be reorganised around
> user journeys rather than an inventory of screens. When Loren approves those designs, Figma becomes the source of
> truth for UI/UX again. Until then, read "Follow Figma … layout and navigation" below as superseded.

The Figma file **Wanderlust** (https://www.figma.com/design/S7tO3QWu6FD5D4P9xSq38f/Wanderlust, Loren, 2026-12-16)
was a strong source of truth for the app's visual design, layout and navigation:

- **Follow Figma** for branding (colour, type, components), layout and navigation.
- **Gaps are negotiated**: where Figma differs from the spec or the current app, the gap is resolved case by case
  in the UI/UX refinement's requirements sessions with Loren, and Figma wins unless that resolution says otherwise.
  Settled so far: Bestiary over Creatures; probably runs over instances; world-level discoveries are in Figma.
- **Desktop first**: build desktop only for now, but make choices that allow a mobile version later.
- **Out of scope for v1**: the Figma Systems area (rule system authoring) waits for v1.1.

## Foundations (Figma variables)

Dark, compact, task-first; Montserrat throughout. Amber is the one next action on a screen, teal is state or
information, red is destructive or blocking. Regions are separated by tone and 1 px dividers, never a card inside a
card. Panels appear only when the task needs them.

| Token | Value | Token | Value |
| --- | --- | --- | --- |
| bg/canvas | #0f1217 | brand/amber | #e9a23b |
| surface/1 | #161b22 | brand/amber-hover | #f4b85a |
| surface/2 | #1d232c | brand/on-amber | #1b1307 |
| surface/3 | #262e39 | brand/amber-tint | #33281a |
| border/subtle | #232a34 | accent/teal | #3db5a0 |
| border/default | #323b48 | accent/teal-tint | #16312e |
| text/primary | #ede7db | status/danger | #e2604e |
| text/secondary | #a7afba | status/danger-tint | #3a1f1c |
| text/muted | #6e7784 | status/success | #6bbf73 |
| map/ground | #1b2129 | status/success-tint | #1b3020 |
| map/grid | #252d37 | scrim | #05070a |

Type (Montserrat; size/line height in px, weight): Display 22/28 600; Title 16/22 600; Heading 13/18 600; Body 13/19
400; Body Strong 13/19 500; Small 12/16 400; Label 12/16 600; Caption 12/16 600 (raised from 10/14; no text under 12 px, Loren, 2026-12-21: "10px is too small, 12px min"); Numeric 20/24 600.

## U0 decisions: naming and navigation (Loren, 2026-12-16)

1. **Shell**: Figma's app bar, left navigation, tools panel and status bar. The app bar shows Home, Setup and Worlds
   (Systems waits for v1.1).
2. **Atlas** replaces Maps: locations hold their levels, layers and points of interest.
3. **Characters** groups Catalog, Professions and Backgrounds as tabs (no Skills or Languages tabs yet).
4. **No Conditions**: effects replaced conditions (2026-11-13); Figma's Conditions section is retired.
5. **Rules** is one navigation item with tabs Actions and Scripts; Figma's node workflows wait for v1.1.
6. **Discoveries and Objectives** exist in a world as well as in campaigns and runs.
7. **Media** is an item in a world's navigation.
8. **Versions** live under Figma's publish and impact flow, reached from the world (or campaign) overview.
9. **Campaigns stay inside a world** (the app's way): a world's navigation has Campaigns, and a campaign's back link
   returns to its world's campaigns. There is no top-level Campaigns destination.
10. **Dense editors stay interviews** (actions, effects, hazards), restyled in the Figma foundations.

World navigation, in order: Atlas, Bestiary, Items, Characters, Effects, Rules, Discoveries, Objectives, Media,
Campaigns.
