Read and maintain [BACKLOG.md](BACKLOG.md) for project work and handoffs.

The repository is a pnpm + Turborepo monorepo: the new solution's apps are in `apps/` and its packages in `packages/` (all `@wanderlust/`); the frozen app and everything it uses are in `legacy/apps` and `legacy/packages` (`@tew/`; the old app is `legacy/apps/web`, with its own AGENTS.md), kept as they are until the importer (F8). Run `pnpm dev` (the new apps; `pnpm dev:legacy` for the frozen app), `pnpm test`, `pnpm typecheck`, `pnpm build` from the root.

Visual design follows the aesthetic of the Figma file named in [docs/visual-design.md](docs/visual-design.md) (colour, type, components). Since 2026-12-21 Figma is not the source of truth for layout, navigation or screens: those are being reinvented from personas and use cases (BACKLOG item W), and no code is written until that work is done and Loren approves the reorganised Figma designs.
