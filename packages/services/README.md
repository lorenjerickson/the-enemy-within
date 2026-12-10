# @wanderlust/services

The new solution's application services and the repository contracts behind them (G1). The API (`apps/api`) calls
services; services call repositories; only `@wanderlust/db` and `apps/api` reach the database (dependency-cruiser).
The old app's services, with the SQLite recipe, stay in `legacy/packages/services`.

- **Every call carries a proved scope** (`scope.ts`): a world, a campaign in it, or a run in that, with who is acting
  and as what. Only a repository's `scopes.prove` makes one, after checking the chain and the world's GM; a broken
  chain is "not found".
- **Errors** are `ServiceError`s (`errors.ts`) of the API's kinds: refused (with a reason), forbidden, not-found,
  conflict, invalid.
- **Identities** are UUIDv7 made here (`ids.ts`), never by the database.

## Repositories and their contracts

| Contract | Interface | What it holds |
|---|---|---|
| Accounts | `accounts.ts` | People, roles (there's always an admin), invitations. No passwords. |
| Scopes | `scopes.ts` | Worlds, campaigns (pinned to a world version), runs; proving a scope. |
| Authoring | `authoring.ts` | Artifacts of every kind, typed by kind (`FieldsOf<K>`, the domain's `ARTIFACT_SHAPES`): revisions naming their base, tombstones, links, the fold, versions, pins. |

`src/contracts/g1.ts` is the tests any implementation must pass. Two run them:

- in memory, `src/memory.ts`, by `tests/g1.test.ts`;
- PostgreSQL, `packages/db/src/repositories.ts`, by `packages/db/tests/g1.test.ts` on a fresh database per run.

A change to a contract is a change to both, and to the tests first.
