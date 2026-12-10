# @wanderlust/engine

The game's rules as pure functions (productization Phase 1): movement, sight, areas, effects, rounds… They import nothing but each other and `@wanderlust/domain` (checked by `pnpm deps`): no database, no Next.js, no React. Moved here from `apps/web/lib`, where each old module is a one-line re-export until Phase 2 points its importers here directly.
