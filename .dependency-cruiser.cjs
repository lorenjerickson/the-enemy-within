/**
 * Coupling rules, checked in CI (productization, Phase 0): `pnpm deps`.
 * - No import cycles (Phase 1 broke the last ones; there's no known-violations list, so any cycle fails).
 * - Shared packages (packages/*, e.g. the domain model and the engine from Phase 1) import nothing from the apps, the
 *   database, Next.js or React: they stay pure.
 * - G1 (2026-12-10): the new solution (apps/, packages/, @wanderlust/) and the frozen app (legacy/, @tew/) never import
 *   each other; in the new solution each package has its own allowed dependencies, and only packages/db and apps/api
 *   reach the database.
 */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Import cycles couple modules into one; break them (move the shared part down a level).",
      from: {},
      to: { circular: true },
    },
    {
      name: "new-never-imports-legacy",
      severity: "error",
      comment: "The new solution starts from copies of the legacy packages; it never imports legacy/ or @tew/ (G1).",
      from: { path: "^(apps|packages)/" },
      to: { path: ["^legacy/", "node_modules/@tew/", "^@tew/"] },
    },
    {
      name: "legacy-never-imports-new",
      severity: "error",
      comment: "The frozen app stays as it is until the importer (F8): nothing in legacy/ imports the new solution (G1).",
      from: { path: "^legacy/" },
      to: { path: ["^(apps|packages)/", "node_modules/@wanderlust/", "^@wanderlust/"] },
    },
    {
      name: "contracts-import-only-zod",
      severity: "error",
      comment: "The contracts are zod schemas shared by the API and the client (G0e API-1): zod and nothing else.",
      from: { path: "^packages/contracts/src/" },
      to: { pathNot: ["^packages/contracts/", "/zod/"], dependencyTypesNot: ["core"] },
    },
    {
      name: "client-imports-only-contracts",
      severity: "error",
      comment: "The typed client is built on the contracts alone (G0e API-23).",
      from: { path: "^packages/client/src/" },
      to: { pathNot: ["^packages/client/", "^packages/contracts/", "/zod/"], dependencyTypesNot: ["core"] },
    },
    {
      name: "only-db-and-api-reach-the-database",
      severity: "error",
      comment: "PostgreSQL is reached through packages/db's repositories, used by apps/api; nothing else touches a driver or the toolkit.",
      from: { path: "^(apps|packages)/", pathNot: "^(packages/db|apps/api)/" },
      to: { path: ["node_modules/(pg|pg-[a-z-]+|postgres|drizzle-orm|drizzle-kit|better-sqlite3)/", "^(pg|postgres|drizzle-orm|drizzle-kit|better-sqlite3)(/|$)", "^packages/db/"] },
    },
    {
      name: "new-web-reaches-the-api-through-the-client",
      severity: "error",
      comment: "The new frontend talks to the API only through @wanderlust/client (G0e API-23, API-24): never the services or the database.",
      from: { path: "^apps/web/" },
      to: { path: ["^packages/(services|db)/", "^apps/api/", "^@wanderlust/(services|db|api)(/|$)"] },
    },
    {
      name: "packages-stay-pure",
      severity: "error",
      comment: "A shared package depends only on other shared packages and plain libraries: never on an app, the database, Next.js or React.",
      from: { path: "^(legacy/)?packages/", pathNot: "^packages/ui/" },
      to: { path: ["^(legacy/)?apps/", "node_modules/(next|react|react-dom|better-sqlite3)/"] },
    },
    {
      name: "domain-imports-only-zod",
      severity: "error",
      comment: "The domain model is the contract: it depends on zod and nothing else (no other package, app or library).",
      from: { path: "^(legacy/)?packages/domain/src/" },
      to: { pathNot: ["^(legacy/)?packages/domain/", "/zod/"], dependencyTypesNot: ["core"] },
    },
    {
      name: "engine-imports-only-domain",
      severity: "error",
      comment: "The engine is pure rules: it depends on its own modules and the domain model, nothing else (no app, database, framework or library).",
      from: { path: "^(legacy/)?packages/engine/src/" },
      to: { pathNot: ["^(legacy/)?packages/engine/", "^(legacy/)?packages/domain/", "/zod/"], dependencyTypesNot: ["core"] },
    },
    {
      name: "services-import-only-domain-and-engine",
      severity: "error",
      comment: "Application services orchestrate the domain and the engine through repository interfaces: no app, database, framework or library.",
      from: { path: "^(legacy/)?packages/services/src/" },
      to: { pathNot: ["^(legacy/)?packages/services/", "^(legacy/)?packages/domain/", "^(legacy/)?packages/engine/", "/zod/"], dependencyTypesNot: ["core"] },
    },
    {
      name: "app-uses-services-not-db",
      severity: "error",
      comment: "Pages and server actions call the application services (lib/services.ts), not the database. Grows area by area through Phase 2 until it covers all of lib/db.",
      from: { path: "^legacy/apps/web/app/" },
      to: { path: ["^legacy/apps/web/lib/db/(calendar|calendarRepository|users|usersRepository|sessions|gameSessionsRepository|storyRepository|journalRepository|scriptStateRepository|effectCatalog|items|creatures|actions|professions|maps|mapsRepository|structuresRepository|mapThingsRepository|triggersRepository|hazardsRepository|catalog|charactersRepository)\\.ts$", "^legacy/apps/web/lib/(story|storyRules)\\.ts$"] },
    },
    {
      name: "no-orphans-in-packages",
      severity: "warn",
      comment: "A module in a shared package nothing imports (and that isn't an entry point) is probably dead.",
      from: { orphan: true, path: "^(legacy/)?packages/", pathNot: "(^|/)(index|[^/]+\\.test|[^/]+\\.config)\\.ts$" },
      to: {},
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(\\.next|\\.turbo|node_modules|dist)/" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "legacy/apps/web/tsconfig.json" },
    enhancedResolveOptions: { exportsFields: ["exports"], conditionNames: ["import", "require", "node", "default"], extensions: [".ts", ".tsx", ".js", ".mjs", ".cjs"] },
    reporterOptions: { text: { highlightFocused: true } },
  },
};
