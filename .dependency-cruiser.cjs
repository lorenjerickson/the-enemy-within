/**
 * Coupling rules, checked in CI (productization, Phase 0): `pnpm deps`.
 * - No import cycles (Phase 1 broke the last ones; there's no known-violations list, so any cycle fails).
 * - Shared packages (packages/*, e.g. the domain model and the engine from Phase 1) import nothing from the apps, the
 *   database, Next.js or React: they stay pure.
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
      name: "packages-stay-pure",
      severity: "error",
      comment: "A shared package depends only on other shared packages and plain libraries: never on an app, the database, Next.js or React.",
      from: { path: "^(legacy/)?packages/" },
      to: { path: ["^(legacy/)?apps/", "node_modules/(next|react|react-dom|better-sqlite3)/"] },
    },
    {
      name: "domain-imports-only-zod",
      severity: "error",
      comment: "The domain model is the contract: it depends on zod and nothing else (no other package, app or library).",
      from: { path: "^legacy/packages/domain/src/" },
      to: { pathNot: ["^legacy/packages/domain/", "/zod/"], dependencyTypesNot: ["core"] },
    },
    {
      name: "engine-imports-only-domain",
      severity: "error",
      comment: "The engine is pure rules: it depends on its own modules and the domain model, nothing else (no app, database, framework or library).",
      from: { path: "^legacy/packages/engine/src/" },
      to: { pathNot: ["^legacy/packages/engine/", "^legacy/packages/domain/", "/zod/"], dependencyTypesNot: ["core"] },
    },
    {
      name: "services-import-only-domain-and-engine",
      severity: "error",
      comment: "Application services orchestrate the domain and the engine through repository interfaces: no app, database, framework or library.",
      from: { path: "^legacy/packages/services/src/" },
      to: { pathNot: ["^legacy/packages/services/", "^legacy/packages/domain/", "^legacy/packages/engine/", "/zod/"], dependencyTypesNot: ["core"] },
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
      from: { orphan: true, path: "^(legacy/)?packages/", pathNot: "(^|/)(index|[^/]+\\.test)\\.ts$" },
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
