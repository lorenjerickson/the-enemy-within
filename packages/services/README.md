# @tew/services

The application services (productization Phase 2): one per area of the domain, each with the repository interfaces it
needs. Server actions and pages call services, never the database; the NestJS API (Phase 3) calls the same ones.

- Imports only `@tew/domain` and `@tew/engine` (dependency-cruiser: `services-import-only-domain-and-engine`).
- Repositories are interfaces here; their SQLite implementations live in `apps/web/lib/db`, PostgreSQL's from Phase 5.
  Each interface has contract tests both must pass.
- Every call says where it applies (`scope.ts`): a world (`WorldScope`) or a campaign in a world (`CampaignScope`).

The per-area pattern is written up here with the calendar pilot (section A).
