# G2 task list: sign-in and access

The green-field plan's G2 ([greenfield-plan.md](../greenfield-plan.md)): Auth0 passwordless sign-in, invitations,
roles, and every API call checking scope and access (absorbs P5b-9). Mail goes through Resend. It builds on G1's
accounts, scopes and row-level security, and on the signed-off spec: G0a A1–A5, G0b M1–M4, G0e API-5 to API-8,
G0d D23. **This list is G2's scope: anything not on it goes to BACKLOG.md.** Drafted 2026-12-10, waiting for Loren's
approval; no code before it. **Approved by Loren 2026-12-11.**

## What Loren can try at the end

G2 is the first slice with screens: the new app (`apps/web`, port 3100) and the new API (`apps/api`) running locally
against the Docker database, signing in through a real Auth0 tenant and sending real mail through Resend.

1. **First sign-in makes the admin.** On an empty database, you open the new app, give the email named in the local
   settings (`FIRST_ADMIN_EMAIL`), get a one-time code by email, enter it, and land on your home page as admin and GM.
2. **A GM's home page** shows your account, your roles and your worlds; you can make a world.
3. **Inviting a player.** You invite someone by email with the roles they'll have; they get the invitation by email
   (from your sending domain) with the link; they sign in with a code and land on their home page, with those roles.
   The invitation shows as accepted.
4. **Invite-only.** Signing in with an email nobody invited is refused, with a message that says so.
5. **Roles (admin).** The users page lists everyone and their roles. You can grant and revoke as the rules allow: a GM
   grants gm and player; only an admin revokes gm, never their own; admins grant and revoke admin, never leaving
   fewer than one; while there's one, the page suggests naming a second.
6. **Access on every call.** Each of these is refused by the API before anything runs, and by the database if the API
   were wrong: someone else's world (not found); a world you play in but don't run, asked for as its GM (forbidden);
   a run's spectator writing anything (forbidden); a GM's authoring call while acting as a character (refused,
   P5b-9). A short script (`pnpm api:demo`) shows each against the running API, with real tokens.
7. `pnpm check` passes, with the API's guard and the new contracts tested without the network (a local key stands
   in for Auth0's, an in-memory outbox for Resend).

Not deployed: deployment is G7. Production keeps running the frozen app.

## What you need to set up (I can't create accounts)

These are yours to do once; I'll write each step-by-step in `docs/auth-and-mail.md` (task 1) and check each from the
command line when you've done it. Credentials go only in `.env.local` (git-ignored) and, later, deployment secrets.

- **Auth0:** a tenant for development (free plan), with an application for the new web app, an API (its audience),
  the passwordless email connection, and a small login Action that puts the verified email in the access token (the
  API finds the account by it). Auth0 itself lets anyone receive a code; the API is what refuses an email with no
  account (API-6), so invitations don't have to create Auth0 users.
- **Resend:** an account, your sending domain verified (DNS records at your registrar), and an API key.
- **Auth0 sends its codes through Resend:** Auth0's email provider set to Resend's SMTP, so all mail comes from one
  domain.

## Decisions I've taken (say if you want any changed)

1. **One Auth0 tenant for development now;** production's is set up in G7 with the deployment.
2. **Sign-in uses Auth0's hosted login page** (Universal Login) with its passwordless email flow, through Auth0's
   Next.js SDK, rather than our own code-entry screen: the codes, rate limits and lockouts stay Auth0's. Its look is
   Auth0's, branded with the app's name; a screen of our own can come later (Tier 3).
3. **Player rights in a run need characters,** which come with the play slices (Tier 2): until then the guard has the
   rule and its test (no character in the run, no player rights), but nothing grants it. GM, admin and spectator
   rights are complete in G2.
4. **The first admin comes from settings** (`FIRST_ADMIN_EMAIL`, API-6a): on first sign-in with that email and no
   account yet, the account is made with admin and gm. Once any admin exists, the setting does nothing.
5. **Acting as a character** is a header the client sends (`Acting-As: <character id>`, API-8); while it's set,
   authoring is refused. Characters don't exist yet, so the test uses any id; the rule is what P5b-9 asked for.

## Screen and mail wording (for your review with the list)

- Sign-in: no page of ours. Anyone not signed in goes straight to Auth0's Universal Login, branded with the logo set
  in Auth0 (Loren, 2026-12-11); it asks for the email and sends the code.
- Refused (no invitation), shown after Auth0 has checked the code, so the email is proven: **"There's no account for
  {email}. Ask your GM for an invitation."** Button: "Try another email" (signs out of Auth0, then back to its login).
- Home: "Signed in as {email}" · roles as chips · **"Your worlds"** (each with its campaigns) · button **"New world"**.
- Names (Loren, 2026-12-11: mail names the GM, not their email): every account has a display name. The invite form
  asks for the invitee's name; on first sign-in with no name (the first admin), the home page asks **"What should we
  call you?"** before anything else; your name is editable on the home page. Where a name is missing, the email
  stands in.
- Invite (GM): **"Invite a player"**, fields "Name", "Email" and roles (checkboxes: Player, GM), button **"Send invitation"**;
  after: "Invitation sent to {email}." Invitations list: email, roles, "Sent"/"Accepted" with dates.
- Users (admin): **"Users"**, a row per person with role chips to grant or revoke; the one-admin note: **"You're the
  only admin. Name a second so the server is never locked out."**
- Invitation email: subject **"{GM's name} invited you to play"**; body: "{GM's name} has invited you to join their
  table on Wanderlust as {roles}. Sign in with this email address: {link}. No password needed: we'll email you a code
  each time." From: `Wanderlust <invitations@{your domain}>`.

## Tasks

1. **Setup guide and settings.** `docs/auth-and-mail.md` (your steps above); `.env.example` gains `AUTH0_DOMAIN`,
   `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, `AUTH0_AUDIENCE`, `AUTH0_SECRET`, `APP_BASE_URL`, `RESEND_API_KEY`,
   `MAIL_FROM`, `FIRST_ADMIN_EMAIL`, `API_URL`; a check script (`pnpm auth:check`) that confirms each is set and
   reachable (Auth0's keys load; Resend accepts the key) without sending anything.
2. **Accounts contract additions** (with tests first, both implementations): a display name (`app_user.name`, set at
   invitation, editable by its owner); `linkSubject` (first sign-in links the
   Auth0 subject to the account with that email; a second subject for the same account is a conflict), `bySubject`;
   `firstAdmin` (makes the settings' admin only if no admin exists, in one transaction).
3. **Rights in services** (`access.ts`, pure, tested): who may do what, from the account, the scope and authorship:
   A4's grant and revoke rules (GM grants gm and player; only admin revokes gm, never their own; admin and the last
   admin); M4's rights per scope (GM of the world; admin outside worlds; spectator admitted; player through a
   character, not yet grantable); acting-as refuses authoring. `scopes.prove` uses it, replacing G1's chain-only
   check for non-GM roles.
4. **Spectators** (contract and both implementations): the run's GM admits and removes a spectator (`run_spectator`);
   proving a run as spectator needs admission.
5. **API contracts** (`@wanderlust/contracts`, zod): `/me`; worlds (list, create); invitations (create, list);
   `/admin/users` (list, grant, revoke); run spectators (admit, remove); the error body (API-3). **Review point:**
   these come to you with the guard's design before tasks 6–9 are written.
6. **The API's guard** (`apps/api`, NestJS): verifies the Auth0 token (issuer, audience, expiry, signature from the
   tenant's keys, cached), maps it to the account (linking the subject on first sign-in; refusing an email with no
   account; making the first admin), proves the address and the rights, and opens the transaction in that context
   (D23). Tests sign tokens with a local key whose keys the guard is pointed at; no network.
7. **Mail** (`apps/api`): a `Mailer` interface; Resend's implementation (its HTTP API); an in-memory outbox for tests
   and for local runs without a key. The invitation email, worded as above.
8. **API endpoints** for the contracts in task 5, each behind the guard, each with a test of its success and of its
   refusals.
9. **The typed client** (`@wanderlust/client`): the calls of task 5 in the UI's own terms, with the token attached and
   API-3's errors as typed results.
10. **The new app's sign-in** (`apps/web`): Auth0's Next.js SDK (login, callback, logout, session), the refused page (sign-in itself is Auth0's page), the access token passed to the client.
11. **Home, worlds, invitations and users screens** (`apps/web`, `@wanderlust/ui` for what they share), worded as
    above; each screen's journey checked in a browser.
12. **Isolation and access proofs end to end:** the API refuses every case in "What you can try" item 6 with real
    signed tokens against the real database, and the database refuses the same with the guard bypassed.
13. **`pnpm api:demo`**: the script of item 6 against the running API.
14. **`pnpm dev` runs it all:** the database, the API and the new app together, with `.env.local`.
15. **Close-out:** full checks, docker build of the frozen app's image (unchanged), the backlog row and a short
    report, then the merge to main once you've seen it. Before that merge: what ships since the last deploy is listed,
    and anything that runs at the frozen app's start-up is tested against a production-era database (the lesson of
    G1's deploy).

## Not in G2 (where it goes)

- Production's Auth0 tenant, secrets and the new app's deployment: G7.
- Player rights granted through characters: with characters (Tier 2, the play slices).
- Our own code-entry screen instead of Auth0's hosted page: Tier 3, if wanted.
- Bringing today's accounts across (API-6a's account map): the importer (F8).
- Every other API resource (authoring, runs, live updates): G3 onwards.
- The frozen app's production start-up failures: open in BACKLOG.md, to come back to.
