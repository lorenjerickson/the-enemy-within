# G2: the API's calls and its guard (review point, task 5)

The calls are in [packages/contracts/src/g2.ts](../../packages/contracts/src/g2.ts) as zod schemas (API-1). This page
is what each does, who may make it, and how the guard checks every request before a handler runs (API-6, API-7,
API-8). Tasks 6 to 9 are built to this once it's reviewed.

## The calls

| Call | Who may | What it does |
|---|---|---|
| `GET /me` | anyone signed in | The account (name, email), its roles, the worlds it's GM of. |
| `PUT /me/name` `{name}` | anyone signed in | Sets your own display name. |
| `POST /worlds` `{name, namingTheme?}` | gm | Makes a world (with its world layer); the caller is its GM. |
| `GET /worlds/:w/campaigns` | the world's GM | Its campaigns, for the home page. |
| `POST /invitations` `{name, email, roles}` | gm or admin | Makes the account and the invitation, then emails the link (M2). Admin is never given by invitation; an email with an account is a conflict. |
| `DELETE /invitations/:id` | admin | Revokes an invitation not yet accepted, with the account it made, so the address can be invited again (Loren, 2026-12-11). Refused `accepted` once accepted. |
| `GET /invitations` | gm or admin | A GM sees the invitations they sent; an admin sees all. |
| `GET /admin/users` | gm or admin | Everyone, their roles, and whether to suggest a second admin. |
| `PUT`/`DELETE /admin/users/:u/roles/:role` | as A4 allows | Grants or takes a role: a GM grants gm, player and spectator; only an admin takes gm (never their own); admins grant and take admin, never the last. |
| `GET …/runs/:r/spectators` | the run's GM | Who's admitted to watch. |
| `PUT`/`DELETE …/runs/:r/spectators/:u` | the run's GM | Admits someone with the spectator role, or takes it back. |

Errors are API-3's: `refused` (with the reason code from `access.ts`, e.g. `last-admin`, `own-gm`,
`not-a-spectator`, `acting-as`), `forbidden`, `not-found` (anything outside the caller's world looks the same as
missing), `conflict`, `invalid` (with the zod issues). An unsigned or bad token is **401** with no body detail.

## The guard, step by step

One NestJS guard on every route except a health check:

1. **The token.** `Authorization: Bearer …` is checked with `jose`: signature from the tenant's published keys
   (`https://AUTH0_DOMAIN/.well-known/jwks.json`, fetched once and cached, refreshed when a new key id appears),
   issuer `https://AUTH0_DOMAIN/`, audience `AUTH0_AUDIENCE`, not expired. Anything else: 401.
2. **The account.** By the token's subject (`sub`). If no account has it yet (the first sign-in), by the email claim
   the login Action adds (`https://wanderlust-vtt.com/email`), and the subject is linked to it (M1) and its invitation
   marked accepted. If there's no account for that email: on an empty server and the email is `FIRST_ADMIN_EMAIL`,
   the first admin is made (API-6a); otherwise **403 `refused` `no-account`** ("There's no account for {email}. Ask
   your GM for an invitation.", J7). A removed account is refused the same way.
3. **The address.** For `/worlds/:w/…`, the chain is proved by `scopes.prove` with the role the route needs (GM for
   everything in G2): not found if any link is missing or elsewhere, forbidden if the caller hasn't that standing.
   The proved scope is handed to the handler; a handler never sees raw ids for the chain.
4. **Acting as a character.** The `Acting-As` header (a character id) is read here. While it's set, any authoring or
   administration route is **refused `acting-as`** ("You're playing as a character. Go back to GM to change the
   world.") — the P5b-9 fix. In G2 nothing yet accepts it (characters arrive with play), so it only ever refuses.
5. **Rules for routes without an address** (`/invitations`, `/admin/users…`): the route names the roles it needs
   (`gm` or `admin`), and grant and revoke run `access.ts`'s A4 rules against the target account.
6. **The transaction.** The repositories open each transaction with the proved scope's world, user and role
   (`withContext`, D23), so row-level security holds even if a handler were wrong.

The guard's tests sign tokens with a key made in the test and point the guard at its public key: no network, and
the same code path as Auth0's (expired, wrong audience, wrong issuer, unknown key, first sign-in, no account, first
admin, removed account, acting-as).

## Mail

Invitations go through a `Mailer`: Resend's HTTP API when `RESEND_API_KEY` is set, an in-memory outbox otherwise
(tests, and local runs without a key, where the link is printed to the API's log). The invitation is marked sent
when Resend accepts it; if sending fails, the invitation stays with no sent date and the screen says so, with the
link to share by hand (A3: "shared any way").
