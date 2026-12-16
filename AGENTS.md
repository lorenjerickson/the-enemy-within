Read and maintain [BACKLOG.md](BACKLOG.md) for project work and handoffs.

The repository is a pnpm + Turborepo monorepo: the new solution's apps are in `apps/` and its packages in `packages/` (all `@wanderlust/`); the frozen app and everything it uses are in `legacy/apps` and `legacy/packages` (`@tew/`; the old app is `legacy/apps/web`, with its own AGENTS.md), kept as they are until the importer (F8). Run `pnpm dev` (the new apps; `pnpm dev:legacy` for the frozen app), `pnpm test`, `pnpm typecheck`, `pnpm build` from the root.

Visual design follows the Figma file named in [docs/visual-design.md](docs/visual-design.md), a strong source of truth for branding, layout and navigation; gaps with the spec are settled case by case.
