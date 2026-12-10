# @wanderlust/services

The application services (productization Phase 2): one per area of the domain, each with the repository interfaces it
needs. Server actions and pages call services, never the database; the NestJS API (Phase 3) calls the same ones.

- Imports only `@wanderlust/domain` and `@wanderlust/engine` (dependency-cruiser: `services-import-only-domain-and-engine`).
- Repositories are interfaces here; their SQLite implementations live in `apps/web/lib/db`, PostgreSQL's from Phase 5.
  Each interface has contract tests both must pass.
- Every call says where it applies (`scope.ts`): a world (`WorldScope`) or a campaign in a world (`CampaignScope`).

## Moving an area (the recipe, from the calendar pilot)

Each area moves in about five small steps, each green on its own (tsc, tests, `pnpm deps`; the build when pages change).
The calendar is the worked example: `src/calendar.ts`, `src/contracts/calendar.ts`, `tests/calendar.test.ts`,
`apps/web/lib/db/calendarRepository.ts`, `apps/web/tests/db/calendarRepository.test.ts`.

1. **Repository interface and contract.** In `src/<area>.ts`: the repository interface, in domain types and domain
   words, every method taking a `WorldScope` or `CampaignScope`. In `src/contracts/<area>.ts`: a function of node:test
   tests any implementation must pass (exported from src so apps can run it; it cleans up after itself).
2. **SQLite repository.** `apps/web/lib/db/<area>Repository.ts`: wraps today's `lib/db/<area>` functions, calls
   `assertSingle(scope)`, and turns rows into domain types (camelCase, booleans, branded ids). A web test runs the
   contract against it, plus one test that another campaign is refused. **The database uses the domain's words too**
   (docs/productization.md, Governing Principles): any table, column or `lib/db` name that says something else is
   renamed in this step (a one-time start-up migration: `ALTER TABLE … RENAME TO`, `RENAME COLUMN`), so the mapping
   is spelling only (snake_case ↔ camelCase), never a translation.
3. **Service.** In `src/<area>.ts`: an interface and a factory taking the repositories. The rules that callers repeat
   today (rounding, defaults, clamping) move here. Tests run on an in-memory repository, which also runs the contract.
   Register it in `apps/web/lib/services.ts`.
4. **Callers.** First `app/` (then extend the `app-uses-services-not-db` rule in `.dependency-cruiser.cjs` with the
   area's `lib/db` modules), then `lib/`. `services.<area>.<method>(currentScope(), …)`. `lib/db` modules that use the
   area inside their own queries stay until their own area moves.
5. **Language and docs.** Tick the area's items in `docs/domain-language.md` (code, screens, messages), and mark the
   area done in `docs/productization.md`.

**Pitfalls (from the pilot):**
- **Keep the order of side effects.** Swapping calls one for one can move when something happens: a round sets the
  clock only after its new areas are added (`workOutRound` keeps its arithmetic and calls `setTime` at the same point;
  `advance` up front would expire areas early).
- **Keep the shape of saved data.** Domain types add fields (`campaignId`); anything written into stored JSON keeps its
  old shape, or older rows read back differently (the session log saves timers without `campaignId`, since summaries
  compare start and end).
- **Run the build when pages change**: a page or a client component pulling server code only fails there.
- **Check a leftover-call search doesn't match the new call** (`saveTimers(` is inside `services.calendar.saveTimers(`).
