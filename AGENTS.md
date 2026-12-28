Read and maintain [BACKLOG.md](BACKLOG.md) for project work and handoffs.

The repository is a pnpm + Turborepo monorepo: the new solution's apps are in `apps/` and its packages in `packages/` (all `@wanderlust/`); the frozen app and everything it uses are in `legacy/apps` and `legacy/packages` (`@tew/`; the old app is `legacy/apps/web`, with its own AGENTS.md), kept as they are until the importer (F8). Run `pnpm dev` (the new apps; `pnpm dev:legacy` for the frozen app), `pnpm test`, `pnpm typecheck`, `pnpm build` from the root.

Visual design follows the aesthetic of the Figma file named in [docs/visual-design.md](docs/visual-design.md) (color, type, components). Since 2026-12-22 (Loren, 2026-12-22: "pages are approved, go") Figma's five journey pages are the source of truth for UI/UX again: layout, navigation and screens, as recorded in [docs/figma-journeys.md](docs/figma-journeys.md). The old inventory pages are archived ("Archive · …") and are not a source of truth.
