# The Enemy Within — working agreement

## Talk it through before anything gets built (Loren, 2026-12-28; the first rule, wins over everything below)

Loren's words, 2026-12-28:

> if I could go back and change one thing, it would be this, do this for everything, talk it through before anything
> gets built, stick to establishing clarity not scope expansion, invention

- One requirement at a time. Claude's first reply is about the idea (what it seems to be for, what's worrying, what's
  unclear), not a plan or a build.
- The talk ends with one plain sentence Loren agrees with. Claude builds that sentence and nothing else. If the
  sentence can't be written yet, it isn't ready to build.
- Every request is a complete thin slice (Loren, 2026-12-28: "every request must be implemented across all tiers,
  complete thin slices, we lost that while doing modeling"): it works from the screen to the database, with only what
  this request needs in each tier.
- Claude shows it working from nothing, then asks for the next requirement.

**Scope** (Loren, 2026-12-28; replaces the 5-minute budget below, which was there to control scope, not time):

- The agreed sentence is the scope. Nothing gets added to it while Claude is building.
- For a large request, or work that turns out bigger than it sounded, Claude and Loren identify a path to the stated
  requirement, then take it one slice at a time: decompose the smallest piece that can be tested end to end, build it,
  test it, merge it (on Loren's "merge it"), then decompose the next. Nothing past the current slice is planned in
  detail. Loren: "eat the elephant one bite at a time". Claude never splits work just to fit a time.

**Asking** (Loren, 2026-12-28; replaces "Don't quiz on requirements; pick a sensible default"):

- Claude never guesses or assumes. It asks only what it needs to understand the request: what a word means, who it's
  for, or which of two readings is right. One question at a time.
- Claude doesn't ask "what should happen if…" about cases Loren didn't raise, and doesn't guess at them either. They
  stay out of the build, and Claude names them in one line when it's done.

**Failing tests** (Loren, 2026-12-31: "we never ignore broken/failing tests, ever"; "i need every test passing (or skipped)"):

- A failing test stops the work in hand until it's fixed, or Loren agrees to skip it. That it failed before, or fails
  only on Claude's machine, is no reason to go on: the cause is found first. (The G6 media test failed on main from
  2026-12-30. It was noted and passed over twice, and then blocked the deploy.)
- A stand-in for what GitHub runs (PostgreSQL, the object storage) isn't proof. Before "merge it", the whole suite runs
  on the same versions, `legacy` included.

## Design reset (Loren, 2026-12-21; wins over everything below)

Every view is designed and reviewed against [design-principles.md](design-principles.md): Loren's five principles (modal, contextual, personalized, transparent, focused), the rules drawn from Foundry's failures, and the view checklist. Personas: [personas.md](personas.md).

Loren's words, 2026-12-21:

> it has become impossible for me to "try it myself" because setting up the preconditions for something you add to
> a token in a level (darkvision) requires so much heavy lifting. We can't continue trying to reach parity with the
> old app if it's impossible to test whether that is true or not.
>
> So we're taking a break from this laborious, uphill battle to get to parity and we're going to reinvent the
> workflows for every persona involved in this application. This includes:
>
> * a detailed definition of each persona involved in this product is created under docs/personas.md
> * a definitive set of use cases for each personal ("as a gm I want to do X so that I can Y")
> * every use case that requires more than one step will have a visible quick start guide that is navigable
> * the UI/UX is constructed in such a way that it anticipates the most important task along a user journey
> * the UI/UX requires zero unnecessary clicks or state transitions
> * the UI/UX always presents all relevant context required to complete the task the view represents
> * every view adheres strictly to the single responsibility principle, when a different responsibility is needed a
>   different view is loaded.
> * the design aesthetic of Figma is strictly followed, HOWEVER, I am withdrawing the requirement that Figma is the
>   source of truth for UI design
> * Figma will be reorganized to align with specific user journeys rather than being just an inventory of screens
> * Every UI/UX design choice made is reviewed with the relevant agents with supporting persona context.
> * When we're done and I have approved the Figma designs again it will regain it's status as source of truth for
>   UI/UX
>
> 2026-12-22: Loren, 2026-12-22: "pages are approved, go". Figma's five journey pages are the source of truth for UI/UX again (docs/figma-journeys.md); the old pages are archived. The code freeze is over (2026-12-28).
>
> This project exists to solve an overabundance of QoL issues with current VTT RPG systems, not add to that problem.
>
> No more code will be written until the above requirements have been fulfilled

The work is BACKLOG item W. Parity work (F6) is paused; F6c4 is held, built and unmerged, on `m/f6c4`.

A general-purpose TTRPG platform (Loren, 2026-12-28). It began as an app for one specific campaign.

This file is the working agreement (moved into the repo 2026-12-02 at Loren's request, so it travels with the code to any machine; it was the claude.ai project doc `claude/working-agreement.md`).

- Razor-thin, end-to-end slices. No big design up front, no speculative generalization.
- "Good enough" beats enterprise-robust.
- Stack: Next.js (App Router, TypeScript, generics where they add value), React/Tailwind/DaisyUI; a NestJS API on PostgreSQL. (The old app, under `legacy/`, is on SQLite.)
- Code lives in ~/dev/the-enemy-within on Loren's Mac. Commit after every slice. Claude can't push (no GitHub credentials in its shells): Loren runs `git push origin main`, which deploys.
- Docs: only in docs/, only when code can't speak for itself. Keep it tiny. (Exception: BACKLOG.md at the repo root, at Loren's request.)
- Verify each slice against `next dev` (what Loren runs), not just a production build.
- Game system is bespoke — borrow D&D conventions only where Loren says so.
- Players always roll their own saves and checks (Loren, 2026-11-26): rolling the dice is pivotal to the experience; never take it from them. The server rolls only for the GM's creatures (and characters the GM plays). A check can be declared blind (Loren, 2026-12-20): the player still clicks Roll, but only the GM sees the dice and the total.

## One item at a time (Loren, 2026-12-18; this section wins over everything below)

- **One backlog item and one branch at a time.** Nothing else is started, planned in code or branched until the item
  in hand is merged into main. No parallel threads on separate branches.
- **In-progress work first.** What's under Approved in BACKLOG.md is finished before anything under Proposed starts.
- **A detailed summary before each Proposed item.** What will be done, what the GM or player will see, what's left
  out, and how it will be checked. Loren approves it before any work begins; the row then moves to Approved.
- BACKLOG.md's sections: **Approved** (to finish, in order), **Proposed** (ranked; none started without approval),
  **Done**.
- **The old app is the functional spec** (Loren, 2026-12-18: it was functionally mature and lacked only a common
  domain model and a sufficient architecture; 2026-12-19, on pings first built as a button). For every feature the old
  app had, its behavior (how it's started, what it shows, the rules, the wording) is the baseline, read from
  legacy/apps and legacy/packages before any task list is written. A slice's summary lists the old behavior and says,
  for each part, same or different and why. A difference ships only if Loren approved it. The same goes for the map
  editor and placement.
- **Behavior from the old app, look from the documented design** (Loren, 2026-12-19). Where the old app's styling and
  the documented look and feel (Figma, [visual-design.md](visual-design.md)) differ, the documented look is preferred.

## The green-field plan (Loren, 2026-12-08; this section wins over everything below)

The work is [the green-field plan](greenfield-plan.md): a clean backend (NestJS, PostgreSQL, an event-sourced run)
on a proved domain model, reusing the engine, the domain, the services' contracts (revised) and the UI components.
The current app is frozen at main and keeps running the campaign until the importer (F8). What changes:

- **No code before the model is signed off.** G0 proves the domain model (every existing feature, every waiting
  item, the scenarios in [greenfield-scenarios.md](greenfield-scenarios.md), today's data mapped, the schema traced
  back, the contracts freed of SQLite's compromises, the engine's needs) and Loren signs it off before G1 starts. A
  change to the model after that is a decision recorded in the spec, never a fix in code.
- **A milestone is a vertical slice sized to the work,** not a fixed time box: it ends with something Loren can use,
  its task list is approved before it starts, and the list is its scope. The 5-minute and 30–60-minute budgets
  below no longer apply to the new app.
- **No self-assessments from G0 through the importer (F8)** (Loren, 2026-12-08): they resume after it.
- **Kept:** one line in BACKLOG.md per
  milestone; a report per milestone (what changed, what to try, what's left); screen wording shown to Loren before
  it changes; honest reporting; commits as before.
- **No live data is migrated** until the importer (F8): no backups or copy checks per slice, no transitional code.
- **The backlog is ordered by tier:** technical architecture, functional completeness, quality of life, fixes and
  refinements (BACKLOG.md, Open).
- The game rules recorded below (rounds, movement, hide, saves, effects…) stay true: they're part of what G0's
  inventory traces into the model.

## Milestones (Loren, 2026-12-03; for the frozen app; the section above wins)

- **A milestone is 30–60 minutes and ends with something Loren can see:** a screen, a click, a behavior (not only "the app still runs"). Before it starts, Claude lists its tasks (about 5 minutes each) and what Loren will be able to see at the end; Loren approves the list.
- **The task list is the scope.** Anything not on it goes to BACKLOG.md, not into the milestone. The milestone's budget is its tasks plus 10%: past that, stop and report (with an audit, rules below) rather than carry on.
- **Overhead is at most 10% of a milestone.** Per task: a commit on the milestone's branch and the clock, nothing else. The full checks (type check, tests, `pnpm deps`, build) run once, at the end of the milestone, before the merge to main; anything they turn up is fixed as a task in the same milestone.
- **Work in the repo itself, on one branch per milestone** (`git switch -c m/<id>`), not in worktrees; main gets only finished, checked milestones (fast-forward merge). Main carries no half-done work of Claude's. The build is the exception: `apps/web/.next` is Loren's (his `next dev`), so the milestone's build runs in a scratch worktree under `/tmp` (the session disk is too small), removed afterwards.
- **The tests no longer fit one shell call** (the full run is about 3 minutes; a call stops at 3): run the type check with turbo, then the tests in chunks (each package's, then the app's `tests/engine`, `editing`, `round`, `domain`; `tests/services` with the first part of `tests/db`; the rest of `tests/db` in two parts), each with the same pass check (P2-9a, 2026-12-04).
- **Self-assessment before the milestone's commit** (Loren, 2026-12-07; the model-self-assessment skill, `~/.agents/skills/model-self-assessment`): once the milestone's code is complete, and before its tests are written or run, Claude scores the change against the skill's rubric (correctness 30, readability 10, maintainability 20, test coverage 20, security 10, performance 10: principles and patterns used deliberately, no new code smells). Before the tests, because the scoring and the refactoring it leads to can change what the tests need to cover (Loren, 2026-12-07); test coverage is scored on the tests the change will need. Below 80 of 100 the change isn't committed: it's fixed first, within the milestone's budget, or reported. Then the tests are written, and the full checks run. The milestone report carries the score, one line per criterion. Docs-only commits skip it, as they skip the checks.
- **Before the full checks, a quick type check of the app alone** (`cd legacy/apps/web && pnpm -s exec tsc --noEmit -p .`, about 17 s), fixing what it finds, so a 2-minute full run isn't spent on a typo (Loren, 2026-12-04, after P2-C).
- **Reporting:** one report per milestone: what Loren can see and where ("go to /tavern and…"), the commits, the time from clock readings. BACKLOG.md's table is kept accurate at all times (status changes as they happen); a milestone adds one line to its item's details, no step-by-step logs (`git log` has them).
- **Storage and scope rules** (Loren, 2026-12-07): game state only in run-owned tables, apart from definitions; every game-state row carries its run id; scope explicit and typed, built only at the boundary; no defaults or fallbacks to "the" world, campaign or run. In full: [work-areas.md](work-areas.md#storage-and-scope-rules-loren-2026-12-07).
- **The simplest thing that works:** no in-memory repositories, no ports, no wrapper layers unless something needs them now. Renames only in code being changed anyway.

## Time budget: 5 minutes per task (decided 2026-11-13; per-step checks and reports replaced by Milestones, 2026-12-03)

- **5 minutes is the budget for every step, always (Loren, 2026-12-02).** Push every step to fit it. When a step truly can't be split further, say so and why before starting, and ask for a larger budget for that step only; an exemption (7 minutes was granted once, for steps reported as indivisible) never becomes the planning unit for later steps.
- **Expected to take longer than 5 minutes:** before starting, tell Loren and give a structured plan whose steps each fit in 5 minutes. Wherever possible, each step leaves the system stable (tests pass, app runs, committed), so work can stop after any step. Wait for Loren to approve the plan before doing any of it. (Reading the code to estimate is fine before approval; changing it is not.)
- **While working through a plan's steps:** report each step's completion as soon as it's done, while the work is still in progress (a message to Loren then, not saved up for the end): the step, done / done with changes / blocked, what changed (commit), and the actual time it took. Measure actual time from real clock readings (e.g. `date` at the step's start and end), not estimates. Commit timestamps (`git log --date=format:%H:%M:%S`) are a fallback record.
- **Took longer than 5 minutes anyway:** when done, report a detailed audit of where the time went (each phase, roughly how long, and what made it slow: surveying code, surprises, failed attempts, verification, tooling or connection trouble), with recommendations for phrasing similar requests so they fit in 5 minutes (narrower scope, splitting into separate requests, decisions Loren could make up front, context he could supply). The point is to help Loren compose requests that fit the budget, not to account for the agent.
- **An audit states only verified causes (Loren, 2026-12-02).** Every cause given for an overrun is checked before it's reported: re-run it, read the config, reproduce it. Anything not checked is labelled a guess, or left out. Raw, unfiltered bad news beats a tidy account; a wrong post-mortem calls the whole agreement and everything it produced into question. (On 2026-12-02 an audit said the services package's tests weren't type-checked. They are; the real cause was a combined check run that stops at the first failing package. The same day, a B3 claim about a build race was reported before it was reproduced; it was reproduced afterwards.)
- **After an overrun, mitigations are agreed and recorded here,** each as a rule for later steps. From E6-2b-2 (2026-12-02, 11 min against a 10 min estimate):
  - After each round of edits, type-check every package (`pnpm turbo run typecheck --continue`), not just the app; run the tests only once that's clean, also with `--continue`. Without it, turbo stops at the first failing task and hides the rest, so each run finds one more package's errors.
  - Measuring a change to a stored or shared shape: besides the type errors, search all tests and fixtures for the old field names (untyped literals, `as never`), which the type checker can't see, and count them into the estimate.
  - Never start a step estimated over budget: split it first, with a temporary seam where the code is tied together (e.g. storage reading both the old and new shapes, so a migration lands before a type swap). Each seam is recorded in the plan. (The switch-over rule below, applied.)
  - At storage boundaries, write the plain version first: one branch per case, not one combined expression.
  From M-B1a (2026-12-02, 5m 39s against 5m):
  - When a field changes its type (e.g. 0/1 to a boolean), search the tests for every read of that field (`.open`, `.locked`), assertions included, not only for literal shapes.
  - Main carries none of Claude's changes between steps: plan updates are made in the step's worktree and committed with the step, never written straight into main. Check `git status --short` on main before starting a step.
  - Note the clock after the type check, the tests and the build, so an overrun can be traced to its phase.
  From M-D1a (2026-12-02, 6m 05s against 5m):
  - Every test file the measurement lists for the old shape is updated before the first test run.
  - A bug found mid-step is recorded and fixed in its own step, not added to the step that's running.
  From M-C3 (no overrun): the checks run one after another, never in the background (a backgrounded `export PATH` left `pnpm` missing).
- Measured so far (2026-11-13): Traps steps 1–4 min each, MapView split steps 2½–4 min, Triggers steps 1½–2½ min. A fixed ~40 s per step goes to the `next dev` smoke test. (2026-11-23) Level links steps 1½ min each, Follow steps ½–2 min (no smoke test: see Tests). (2026-11-24) Use / Interact / Assist steps ½–3½ min, Hide 6 steps ~15 min in all, Speeds 7 steps ~17 min (estimated 35); chase slices 2 steps 2½ min, Refit put-away 2 steps 6 min, actors 5 steps ~11 min, Wait 2½ min, scripts library 3 steps ~6½ min; (2026-11-25) areas lean steps 1–10 ~25 min, Improvise 5 steps ~20 min. (2026-11-26) top-down map effects 3 steps 1–5 min each; Q (saves) 8 steps 1½–7½ min each: a full test run is ~1 min, so run it once per step (in the commit chain), and keep player-facing wording as it is unless the step is about it; V (effect interview) 5 steps 2–4 min. (2026-11-27) Hazards 13 steps 1½–8½ min (~55 min in all): an interview step goes over unless its rules module and its screen are separate steps; W (effect copies) 8 steps 1½–7½ min (~30 min): finding every reader of a stored shape is the slow part.
- Mechanics changes that break tests asserting the old rule split naturally in two: "change the rule", then "update the tests that assert the old rule".
- A switch-over (moving data to a new model) waits until every reader of the old model reads the new one, so play keeps working after each step.

## Tests (decided 2026-11-12; pnpm monorepo since Phase 1)

- The repo is a pnpm / Turborepo monorepo: `packages/domain`, `packages/engine`, `packages/services`, `apps/web` (since G1, 2026-12-10: under `legacy/`). From the root: `pnpm typecheck` (tsc in every package, tests included), `pnpm test` (every package's tests), `pnpm deps` (dependency-cruiser's coupling rules, `.dependency-cruiser.cjs`), `pnpm build` (the Next build). CI (`.github/workflows/deploy.yml`) runs `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm deps`, `pnpm test`, the build, then `docker build` (the image Fly builds, whose install differs: added 2026-12-02 after the deploy alone showed a broken image), then deploys. No Docker in Claude's shells: a Dockerfile change is checked by repeating its steps by hand in a scratch folder.
- **A commit that changes only `.md` files** (Loren, 2026-12-03) skips those four: instead every internal link and anchor in the changed files resolves, and `git diff --name-only` shows nothing but `.md` files.
- **Before every merge to main (the end of a milestone): type check, tests, `pnpm deps` and the build all pass** (`pnpm deps` passes only on "no dependency violations"; warnings are reported, not taken as a pass), in the same command chain as the commit (`… && git commit`). Run turbo with `--continue` so one failing package doesn't hide the others (see Time budget).
- Each package's tests use Node's own test runner, no dependencies (`node --experimental-transform-types --test "tests/**/*.test.ts"`; needs Node 22.7+). In `apps/web`, `tests/register.mjs` gives each test file its own empty SQLite database in a temp folder (`DATA_DIR`) and resolves `@/…` and extensionless imports; `tests/` is in `.dockerignore`.
- The build migrates `legacy/apps/web/data/game.db` (a test database kept in git) with several workers at once; migrating an unmigrated copy concurrently fails (reproduced 2026-12-02). After adding a migration, migrate that file once in a single process before building, and commit it migrated.
- Layout: `tests/engine/` (pure rules: dice, round plans, movement, areas, statuses, conditions, trap zones, hazards, effect copies, the action / effect / hazard interviews), `tests/round/` (round resolution through `tests/round/harness.ts`: fighters with fixed rolls, movers, traps (dormant hazards), triggers, `resolve()`), `tests/editing/` (effect grammar round trips, script interpreter, formatter), `tests/db/` (editing and game state against a real temp database).
- Every test passes or is skipped. A known gap is a `{ skip: "why" }` test with a row in BACKLOG.md: fix the code, then drop the skip. (Until 2026-12-31 these were `{ todo }`, which print as failures.)
- New rules: add a scenario to the matching `tests/round/*.test.ts` alongside the change.
- Never chain the commit after the checks with `;` (a broken commit slipped through once that way). The test step must fail the chain on a failing test: turbo exits non-zero when a package's tests fail; a bare grep of summary lines succeeds either way (a failing test was committed that way on 2026-11-25). Tests mustn't depend on dice rolls coming out high or low. Client components may only import client-safe `lib/` modules: anything that reaches `lib/db/` (the database) puts better-sqlite3 in the browser bundle ("Can't resolve 'fs'"); type-only imports are fine.
- Smoke-testing pages: run `next dev` against a copy of the database (`DATA_DIR=<copy>`) with a `sessions` row for the GM and cookie `session=<token>`; server and requests in one shell call (the VM kills background processes between calls).
- (2026-11-23) The desktop VM shell can't run `next dev`: `node_modules` (installed on the Mac) has no Linux build of Next's SWC compiler. Claude runs tsc and the tests and Loren smoke-tests. (2026-11-26) `sharp`'s Linux build was added beside the Mac one (`npm install --no-save` of `@img/sharp-linux-x64` and `@img/sharp-libvips-linux-x64` at sharp's version), so `tests/db/archive.test.ts` runs; a reinstall on the Mac removes it again. The VM also has no git identity or file deletion by default: commit with the last commit's author (`git -c user.name=… -c user.email=…`) and ask for delete permission on the repo folder (git removes its lock files).
- Files written in the cloud workspace and copied to the Mac: wait a few seconds after the last edit before copying, or the Mac gets the previous version (it happened once, 2026-11-27); editing in place on the Mac (device shell) avoids it.

## How changes are made (Loren, productization 2026-11-29 to 2026-12-02)

- **KISS.** The simplest thing that works; no speculative generality.
- **One shared vocabulary through every layer:** the words in `docs/domain-language.md` are used in the code, the screens, the messages and the database alike. Adopted only in code being changed anyway (Loren, 2026-12-03): never renamed for its own sake.
- **Screen wording and URLs change only in a Wording step,** shown to Loren first: the old and new words for each, approved before anything changes. Other steps keep what players and the GM read as it is.
- **Breaking changes are fine:** no backward compatibility (older exports, old shapes). Stored data is brought up to date by a one-time migration, checked on a copy of the real data.
- **Every deferred cleanup is recorded individually in BACKLOG.md** (a P2-D… row, with where it will be done), so none is lost at the end.

## Code layout: storage and rules (decided 2026-11-26, backlog U)

- Storage: `lib/db/<area>.ts` (users, sessions, calendar, catalog, maps, tokens, encounters, rolls, rounds, media, effects, story), and an area's SQLite repository `lib/db/<area>Repository.ts` behind its service (structures, map things, triggers, hazards have only a repository since M-B to M-E); import the one you need. Every table and column is created in `lib/db/connection.ts` (in the order added; new ones go at its end); one-time data migrations go in `lib/db/migrations.ts` (`once()` for anything that must not run again), run at server start-up (`instrumentation.ts`) and before each test file (`tests/register.mjs`). A renamed table: older exports load into it by its new name (`RENAMED` in `lib/campaignArchive.ts`).
- Rules: pure modules in `lib/` that never reach the database (`tests/engine/purity.test.ts` lists them; add new ones, never remove). Mixed code splits into a pure core taking plain data plus a thin loader (as `lib/fighter.ts` / `lib/combat.ts`).
- `pnpm coupling` reports imports in and out, exports and cycles per module (docs/coupling-baseline.md has before / after); cycles mustn't grow (in modules either: split a small file out to stay out of one, as `hazardSprung.ts`). `scripts/prune-imports.mjs <file>` drops imports a file no longer uses.

## Hosting (decided 2026-11-06)

- Netlify was ruled out: serverless functions keep no files, so SQLite and uploaded media wouldn't persist, and Netlify doesn't run Docker containers.
- Deployed as a Docker image (Next.js `output: "standalone"`) on Fly.io: one always-on machine, volume `tew_data` at `/data` (`DATA_DIR`). `.github/workflows/deploy.yml` type-checks, runs the tests, builds, then `flyctl deploy --remote-only` on push to main (secret `FLY_API_TOKEN`). Setup: `docs/deploying.md`.
- Moving data: Campaign › Overview › Export (.zip: `campaign.json` with every table except session data, plus `images/`) and Import (replaces the server's campaign and accounts, logs everyone out). `lib/campaignArchive.ts`. An archive in an older format is refused before anything changes, media included (format 2 since E6, 2026-12-02; Loren: no migration of older archives).

## Sessions and absent players (decided 2026-11-07)

- A player is in a session by being present (their page checking in), unless the GM removed them. The GM manages the lobby list (session page, and the Session tool in /play): "Add (GM plays)" for an absent player with a character, "Remove" to leave someone out (they see "The GM has left you out of this session" and can't enter play), "Let in" to undo (`session_members`).
- Actors (2026-11-24): in a running session the GM clicks any token (on the map or in the turn order) to act as it, and the page becomes that actor's view: its sight and fog, its sheet (with the GM's controls), the right-hand Actions panel, a top bar saying who with Back to GM. A creature: the GM plays it (its checks roll automatically). An absent player's character ("GM plays" in the lobby list): the GM plays as that player (`playedBy`: initiative, planning, plan dice, roll prompts). A present player's: the GM only watches (`watching`): everything shown greyed out, every player action refused on the server. From inside an actor's view, clicking another token on its side switches to it (the other side stays targets). `act_as` cookie holds `t<token>` (or `p<player>`), `lib/actor.ts` (`resolveActor`); player server actions work on the acting token (`acting()` in `app/(play)/play/actions.ts`). Real players only ever see their own character's view. No more Play as in the lobby; the GM planning mode is gone. Acting as someone never marks the player present, and skips the player's first-login password change.
- The GM can also roll initiative for anyone still rolling, straight from the turn order (Roll per row, or for everyone still rolling).
- Levels in play (2026-11-26): when the party is split across levels during combat, the GM switches between the levels in play from the Encounter panel.

## In-session UI (decided)

- A running session is played at `/play` (route group `app/(play)`): no app header, the map fills the browser, all UI floats over it.
- GM: collapsible dock on the left edge (`app/(play)/play/PlayDock.tsx`). Progressive disclosure: a slim rail of tool icons, one tool panel open at a time. New in-session GM tools are added as another `DockTool`, not as page sections. Leaving the Map layers panel puts the layer editor away (a remembered layer used to swallow map clicks).
- Players: the same dock component on the right edge (tools: You, Actions, Journal). They see the map only once the GM has placed their token; read-only, no GM-only layers or data sent.
- Character sheets (`lib/sheet.ts`, `CharacterSheet.tsx`): the player's own in their "You" tab; the GM sees any token's by acting as it (see Actors). Clicking a portrait opens the artwork in a movable window (portal to the page).
- Rolls: a player is asked to roll through a roll request (`lib/rolls.ts`, `roll_requests` table); the prompt shows the formula with a hover breakdown, and 3D dice (dice-box) decide; the server validates and settles by the request's `action`. New rolls = a new `RollAction` kind. Every save or check for a player's character is a roll request, never server-rolled (see Saves).
- Encounter planning: the GM plans a creature's round (or an absent player's) by acting as it, in the same Actions panel players use; everyone shows ready / rolling… / planning and their statuses in the turn order.
- Action panels (player and GM) are grouped by kind: Movement, Actions, Bonus actions, Reactions (`kind` in `lib/playerActions.ts`). "From their gear and professions" lists equipped items', professions' and creatures' own actions.
- Planning a move shows the reach graded by the second (deeper = sooner, "N s" labels, feet and seconds left), so players can leave time for an action.
- Round stories: players never see the GM's round log. Resolution records events (`StoryEvent`, `lib/roundStory.ts`, kept on the replay, stripped before it reaches a browser); each player gets their own account in second person, during playback (per second) and as a "Round N" card once it ends: what they did and what was done to them, no numbers (wounds as minor / moderate / serious / grievous by share of the target's full health), nothing about anyone they didn't deal with.
- Map view code: `MapView.tsx` (state, pointer handling, panels); `mapLayers.tsx` (geometry helpers, one renderer per layer); `mapOverlays.ts` (pings, editor highlights/drafts, session overlays: fog, playback, aiming, plans, movement); `ControlButtons.tsx`; `trapDraw.ts` (drawing hazard and trigger zones).

## Inventory (decided 2026-11-07)

- Containers (an item with a capacity: belt, pack…) each have their own inventory per character (`container_items`), kept with the container: unequip and re-equip it and its contents are still there. A stack fills one slot, up to the item's max stack.
- The GM fills them on the character's page (Containers section: add from the catalog, take out); players see what they carry on their character sheet.

## Round actions (decided 2026-11-07, after the first playtest)

- One action, one bonus action and one reaction a round; movement (Move, Dash, Evade, Pursue, Follow) as time allows.
- Reactions are readied and cost planned time (Dodge 1 s). A reaction only takes effect from the second it's planned for: move first, then Dodge, and an attack during the move isn't dodged. Declare reactions first. Dodge: beat DC 12 (d20 + agility) and attacks against them have disadvantage for the rest of the round.
- Refit (bonus action, 2 s; 2026-11-24: also puts something equipped away into a worn container with room, leaving the slot empty, or brings one thing out of a pack onto the belt, where Use reaches it later in the plan): swap what's in one equipment slot for something carried in a worn container (the GM's creatures, which carry nothing, can pick any catalog item). Picked when planning; later planning assumes it (a new weapon's actions can be planned); it happens when the refit finishes and is kept after the round: the new item comes out of its container and what it replaced goes back in (a creature token keeps its own equipment, not its template's). A two-handed item empties the other hand.
- Plan dice: a player rolls their plan's dice before Ready (each damaging attack's to-hit and damage, a Dodge's check), all at once with 3D dice; the GM sees "rolling…". Once rolled the plan is set. To-hit and check d20s are thrown twice; advantage/disadvantage when it happens picks which counts (else the first). Modifiers and statuses are added at resolution. Creatures and GM-planned characters are rolled by the server; a player's saves mid-round are asked as they come up (the round waits).
- Abilities without damage (Mesmerize, Case the Scene) take no attack roll: their effects apply if the target is in range. A health boost heals straight away (up to full health) and doesn't linger.
- Being hit interrupts an action under way, but not in the second it finishes (blows landing in the same second both count).
- Evade / Pursue run for a chosen number of seconds (or the rest of the round), using movement. Planned as 1-second slices (2026-11-24): taking out the last just shortens it, one in the middle takes out everything after it; back-to-back slices resolve as one chase. A chase ends early for a token once the target of its next planned action is within that action's range (the time saved goes to the action), or within 5 ft, or when the target is down. Only the token in range stops; the other may keep going (an evader can step out of range before the shot lands = a miss). Moves planned after a chase are skipped.
- Follow (2026-11-23): a chase action like Pursue (same planning: a target, seconds or the rest of the round), but it doesn't close the gap. Each second the follower goes toward the one followed by the shortest route (around obstacles, not copying their move), only as far as that one moved that second; when they stop, the follower stops in the same second. Never closer than 5 ft, and being within 5 ft doesn't end it (the target going down or time running out does). Worked out after everyone else's move each second, leaders before their followers (chains keep up; loops stay put). `resolveRound.ts` (`followNow`, `chaseStep` with a distance cap).
- Dash (2026-11-23): a planned move at running speed; it takes the round's action (more Dash legs, walking, bonus actions and reactions still fit). No running speed: can't. Out of combat the Dash card is Run (free moves at running speed).
- Use (2026-11-23): in a round, an item in a hand or on a belt (a pack's need a Refit onto the belt first); out of combat anything carried, and it happens at once (healing and effects land; each effect's save as it lands is one throw, rolled by the player whose character it lands on: a `landSave` roll request; attacks and areas need an encounter). Consumables are used up when the action happens (not if stopped or interrupted): one off the belt / pack stack, or out of the hand (`useUpItem`). Item actions say which item and where (`GearAction.item`).
- Interact (2026-11-23): doors within reach (open / close; a locked one is picked, out of combat only) and interactable map triggers ("interacts with it": levers, switches, objects, shown to players by name within 5 ft). Out of combat at once; in a round planned on the door / thing and done after the round (walls don't change mid-round). The GM's panel has the same pickers; a bare Use or Interact is refused.
- Assist (2026-11-24): pick someone on your side within 5 ft by clicking them on the map (no list). They get advantage on their next d20 roll, whatever it is (attack, a save, Dodge's check, a check out of combat), then it's spent; unused help carries over (`assists` table). Out of combat it applies to a roll they're already being asked for if it isn't rolled yet. In rounds it goes to whichever roll comes first on the timeline; a player's own mid-round save is asked with advantage ("helped by …"), counted the same on every re-run. Plan dice already throw d20s twice, so help planned after someone readied still lands.
- Search (2026-11-24): out of combat at once; in a round, when the planned Search happens, its player is asked for the Investigation roll after the round, from where they stood when it finished (helped: advantage). It finds secrets, hidden hazards within 10 ft whose own find DC it beats (a dormant one reads "a trap (…)"), and hidden enemies whose Stealth it beats; the GM's tokens' searches are rolled by the server.
- Hide (2026-11-24): see its own section.
- Disengage and Ready were removed entirely (2026-11-26, not required).
- Routes on grid maps: of equally short routes, the straightest wins (diagonals count √2 when breaking ties), so open ground walks a straight line.
- Stop short (2026-11-25): a planned move into a token that is standing still, or coming to meet the mover, ends touching it (centers 1.0 apart), said once, no time lost; a token merely passing through still holds the mover back.

## Movement out of encounters (decided 2026-11-05; written up 2026-11-23)

- Free movement: during a running session, outside an encounter, a player clicks anywhere they've seen (visible or explored) and their token walks the shortest route there (around walls and closed doors; windows block), only through places they've seen. No movement spent, no range overlay, no game time. Turned off on side-on maps; calling initiative switches to round planning. `freeMove` (`app/(play)/play/actions.ts`).
- Every walk out of encounters goes through `walkRoute` (`app/(play)/play/walk.ts`), a step at a time: hazards (`hazardsStep`: dormant ones set off, then active ones catching), then map triggers, then ON script triggers, then level links; any of them can cut the walk short. Where it ends, dormant hazards and triggers set off by ending a move there; then auras. Fog of war grows from each spot stood on.
- Walks play on every map on the level in real time at the walker's speed (`token_walks` with `fps` or per-point `times`, kept a few seconds, polled each second with pings; `mine` ones the walker's screen already played). Other screens also refresh every 3 s; a token with a walk still to play keeps its old drawn position until the walk has played (`lib/walkHold.ts`).
- Standing orders (Follow / Pursue / Evade out of encounters): the player picks one in the Actions panel and someone they can see; the panel shows "Following X · Stop" (`token_follows`, only counts while both are on the same level). Whenever that one walks or the GM drags them, followers move alongside second by second at their own walking speed (`walkWithFollowers`, each step through `walkRoute`): Follow toward them by the shortest way as far as they went that second (never closer than next to them), Pursue flat out until next to them (a slower one falls behind), Evade away as far as they went (`lib/standing.ts`). Followers of followers move in the same second, each token once. Followers may walk through places they haven't seen. Ends when the player presses Stop, walks on their own, or the GM calls initiative on the level. Players' characters only; creatures get them in rounds.

## Speeds (decided 2026-11-24)

- Every speed is distance over time in its own units: a value, a distance unit (ft, yd, m, mi, km) and a time unit (s, round = 6 s, min, h): "5 ft/s", "60 ft/round", "70 mph" (`lib/speed.ts`, `Speed`). The rules work in feet per second (`speedFps`; `speedOf` is feet per round, kept for effects' changes).
- Movement (walking, running, swimming…) stores a `Speed` per type. Old plain numbers were feet per round: `settleSpeeds()` (start-up and after an import, with `settleEffects`) turns them into ft/s (30 → 5 ft/s); anything still a number reads as ft per round.
- The creature / character form edits each speed as value + unit + per; sheets show them as entered.
- Rounds: the timeline, planning, Dash, chases, Hide's reach and resolution all use ft/s (a 30 ft move at 5 ft/s takes 6 s).
- Effects' speed changes carry units ("increases by 2 ft per second", "is raised to 70 mph"; `unit` on boost / set / cap); unsaid (old effects, profession bonuses): ft per round.
- Out of combat: see Movement out of encounters (real time, Run, followers second by second).

## Hide (decided 2026-11-24)

- Hide (2 s, the action; in rounds and out of combat; players and the GM's creatures). Not seen by any enemy they can see: roll Stealth where they are. Seen: their blind spots within reach (out of combat a round's walk; in a round the time left) show green on the map, cells no enemy they can see would see them in (walls, closed doors, light, darkvision, blindness, invisibility; `lib/hiding.ts`, `hidingPlaces`); a click walks there (or plans the move) and Stealth has disadvantage. No cover in reach: they can't (and are told). Enemies they can't see aren't counted for blind spots.
- Line of sight from any enemy (known or not) as it's done fails it outright. In a round that's checked the second Hide finishes, and Stealth is rolled after the round (players roll; disadvantage if hurried; the server rolls for creatures; counts as 10 until then). Out of combat it's checked when the roll comes in (`settleHide`).
- Hidden (`token_hidden`, with the Stealth total): unseen by everyone not on their side: players' maps, target lists (not even a guess), sight in rounds (attacks follow the unseen rules). Allies see them; the GM sees them faded with a dashed ring; any token's GM sheet has Hide (server-rolled) / Reveal.
- Revealed by: acting on someone (after the act, so an attack from hiding keeps its advantage), an enemy right next to them, moving into an enemy's view, or a Search within 10 ft beating their Stealth. An enemy merely gaining sight of someone who stays put doesn't reveal them. In rounds checked each second (story lines); out of combat on each step of a walk, GM drags, Use / Assist on someone, Search (`app/(play)/play/hiding.ts`).
- Gridless maps: blind spots worked out on whole squares.

## Level links (decided 2026-11-23)

- A level link (structure kind "staircase", an area of cells, `target_level_id`) leads to another level. Coming onto one (from outside it; starting on one or moving within it doesn't count) asks the player "Go to ‹level›?": Go moves their token to that level, onto its link leading back (else the same spot); Stay puts them back where they stepped from. Pure rules: `lib/levelLinks.ts`.
- Out of encounters: the walk stops on the link and the prompt shows once the walk on screen reaches the link (a follower reaching one gets it too, via `link_prompts`).
- In rounds: coming onto a link stops the mover there for the rest of the round (actions still happen; round log and story lines). After the round, characters who reached one get the prompt (`link_prompts`, with where they came from, and `show_at`: the replay shows it when the token reaches the link); planning the next round waits for the answer. The GM's creatures stop on links but aren't asked.
- Links go both ways, each drawn where the way is on its own level (levels are shaped differently): a token arrives on the link leading back. With none drawn, taking the link is refused ("The way to ‹level› isn't finished…") and the GM's log says which level lacks it (Loren, 2026-12-04; was: the same spot).
- Taking a link leaves the old level's encounter (turn order, keeping whose turn it is; round plan; waiting list) and arrives outside any encounter on the new level (the GM adds them). `moveTokenToLevel`.

## Targeting (decided 2026-11-08)

- Each action says who it can be used on ("Can be used on": automatic / only themselves / others only / themselves or others) and a targeting expression: one / exactly N / up to N / all, of creatures / friendlies / enemies, in range, or in its area if it has one (`lib/sides.ts`; action columns `targets`, `target_who`, `target_count`, `target_n`).
- Sides: each token has an allegiance (party / hostile / neutral; `map_tokens.allegiance`), defaulting to party for characters and hostile for creatures; the GM changes it on the token's sheet. Same side = friendly, party vs hostile = enemy, neutral = neither.
- Several targets: the player picks them (list or map clicks, then Done). One to-hit roll checked against each target's defense, one damage roll for everyone hit. "All" needs no picking: everyone of that kind in range (or in the area) when it happens.
- In an area: only the kind it's for is affected; with more of them in the aimed area than it may affect, the player picks which (those still inside when it lands are affected; with none picked, the nearest the aim).

## Visual effects and areas (decided 2026-11-06)

- The server records what happened; the client draws it from a library of named looks (`lib/vfx.ts`), by progress 0..1 from a shared start time (so replays, scrubbing and all clients stay in sync).
- Map effects (`lib/effects.ts`, `drawEffect`) are drawn from above, as the map is seen (2026-11-26): fire as flickering tongues across the area with embers drifting out; rain as crisp splash rings (distinct from poison's soft green mist); snow drifting sideways and settling; acid and oil as filled bubbles that swell and pop; radiant as small sharp motes with a glint; "Electricity" (stored kind `lightning`) as thin arcs spreading from a point, forking as they crawl, the center fading first. No canvas blur per particle (it made the browser crawl): glow is a wider faint stroke under the bright one, drawn in batches.
- Geometry is in grid units on both grid and gridless maps (1 unit = 5 ft); sizes are given in feet on actions.
- An area of effect decides both what is drawn and who is affected (one shape, `lib/aoe.ts`). A creature is caught if its token's center is inside and no wall or closed door stands between it and where the area starts. Friendly fire applies unless the action targets only enemies/friendlies (not the attacker).
- Area attacks: everyone caught takes the damage, unless it has a save against its damage (see Saves): d20 + ability modifier vs its DC, half or none on a success. Damage dice rolled once for all (by the player with their plan, if a player's). Players' characters roll their own saves (the round waits).
- A circle is aimed at a spot within the action's range, or centered where the user stands (`area_at` "self"); a cone (as wide at its end as it is long) or a 5 ft wide line goes from the actor towards the aim.
- Brief effects (attack swing, projectile, hit flash, area sweep) are replay-frame events only.
- Lasting areas: an area action with "stays on the map" ticked leaves a hazard (always active) for the action's duration (see Hazards), drawn with the effect for its damage type, appearing in replays from the second it's made (`Replay.newAreas`). Each resolved round advances game time by 6 s (0.1 min).
- Script effects: `fx()` queues effects saved with the script's changes (`map_fx` table), scheduled 1.5 s ahead; session maps poll each second (alongside pings) and play them at their start time.

## Saves (decided 2026-11-26, backlog Q)

- A save belongs to the harm it guards against. Harm isn't only health: an effect lowering speed, sight or an attribute is harm too.
- Damage carries its own save (ability, DC, half or none on a success): on hazards, area attacks (the action interview asks "Can those caught make a save against the damage?"), improvised areas. No save: the damage always lands.
- Effects either hang off a damage save (they land if the damage did, full or half, and roll no save of their own; a save that stops the damage stops them: a poisoned dagger's 1d4 poison, Fortitude for none, then Poisoned) or, with no damage save, stand alone with their own save as they land (Enervate: Enervated halves speed unless a Fortitude DC 12 save; Bolster: Resilient, no save). An effect's rule that fires later (a trigger: "when healed for more than N, take 1d4 psychic unless Wisdom DC 14") carries its own save and is a new interaction when it fires. A "halves" save as an effect lands halves its rounds (rounded down, at least 1, in a round and out of one; E6-3). One successful save is always enough to shake an effect off (2026-11-26).
- One d20 per interaction: one cause (a hazard springing or catching, an action's effects landing, an item used, an improvisation) on one creature at one moment. Every save it asks shares the throw, each with its own ability modifier in place of the first's (rolled bonus dice stay as rolled). In rounds the first save asks the player (or the server rolls a creature's) and later ones reuse it (`saveRoll`'s `cause`, `asOne`); out of combat one roll request lists what the throw decides ("Spike pit: Agility vs DC 12 halves the damage · Fortitude vs DC 13 keeps out Poisoned"; `throwFor`, roll kinds `hazardSave` (a dormant hazard), `areaSave` (an active one), `landSave`; `trapSave` retired), and it lands when the roll comes in. A mid-round prompt names only the cause (listing every check there would mean collecting them first: not done).
- Not yet: marking a single effect "stands alone" on a cause that has a damage save.

## Effects (decided 2026-11-13; replaced conditions)

- One catalog (Campaign › Effects): an effect is a name, its rules (handbook sentences compiled to modifiers) and how long it lasts: so many rounds (with its saves, what ends it, stacking), "while equipped" (offered only to items), or "always" (offered only to creatures). `effects` table (lifecycle columns + `duration`), `lib/conditions.ts` (`Effect`, `Lifecycle`, `asCondition`).
- Edited as an interview (2026-11-26, backlog V; `EffectInterview.tsx`, `lib/effectWizard.ts`): name, how long, what it does (the sentence builder, inside the interview), then for rounds: resisting it as it lands, shaking it off, what else ends it, putting it on again. Its card speaks to whoever it's put on ("Your speed is halved for 3 rounds, unless you make a successful Fortitude saving throw against a DC 12."; `effectCard`).
- Granted by: actions (on the user / the target; the action column is still called `conditions`), the GM in play (effects lasting rounds), items (while equipped), creatures (always), hazards (see Saves). Rules name other effects ("it gains the Burning effect"); those stay pointers to the catalog.
- Copies (2026-11-27, backlog W; `lib/effectCopy.ts`): every use (an action, an item, a creature, a hazard, an improvisation) holds a literal copy of the catalog effect, where its pointer was (`{ id, copy }`: `actions.conditions`, `items.effects`, `creatures.effects`, a hazard's `conditions`, an agreed improvisation's outcome). Play reads the copy (`gearOf`, `standingEffects`, improvising), else the catalog. A use added now is copied from the catalog as it is then (`withCopies`, `catalogCopy`); catalog edits never reach existing uses; removing a catalog effect leaves the copies. A once migration (`effectCopies`, also after an import) copied the uses that existed. The GM tunes a copy in place (`TuneEffect.tsx`, in the action and hazard interviews, Improvise, the item / creature effects): only its name, its rounds, its save DCs and the numbers in its rules (`tunablesOf`, `tune`); never which ability a save uses, whether it has one, damage types, what ends it, stacking or wording. The server takes only those parts from what a form sends (`retune`). No automatic variant labels: the GM names a tuned copy. Not done: "update from the catalog" for a use.
- The engine still calls an effect put on someone a `Condition` (a kept copy with rounds left, `token_afflictions`); `getCondition(effectId)` makes one; `effectOfCondition` turns one back for tuning. Built-ins (Stunned, Prone…) are single effects with all their rules; their rules follow the code, names/rounds/saves are the GM's.
- The `conditions` table is kept empty: `settleEffects()` (start-up and after a campaign import) turns any rows into effects and repoints everything (`migrateConditions`).
- Actions' own boosts/advantage ("statuses") are no longer set on the action form and no action has any: only dead code remains (`statusesOf` fallback, `parseBoosts`/`parseGrants`), safe to delete.

## Hazards (built 2026-11-27, backlog X; design in claude/hazards-design.md)

- One GM tool for what traps and areas did: a place on the map that does something to whoever is in it. Table `hazards` (was `lasting_areas`; older exports load into it), `lib/hazards.ts` (pure rules: `isActive`, `setsOff`, `mayCatch`, `spring`, `rearm`, `seenBy`, `heardBy`, `hazardFromTrap`, `asRoundTrap`).
- Settings: shape (rectangle, circle, line); activation: always active (while on) or dormant until set off (by someone coming into it / starting a round in it / ending a round or move in it, and/or a map trigger); once set off, active for an instant, a number of rounds, or until switched off; while active it catches whoever comes into it / starts or ends a round in it / stays in it (effects only while inside) / leaves it; who it's for; how often (once: then spent and gone from the map, never re-armed; once per creature; every time); stops the mover; visible always / once set off or found (Search DC) / never (GM only); a look (or an outline only, `noLook`) and a sound (heard by nearby players when they can see it, or always with "play sound while hidden"); damage and a save against it; effects (see Saves, Effects: copies); lingering (`lib/exposure.ts`); flammable; how long it stays; on / off; re-arm.
- Hazards layer (GM): draw one, the list (waits to be set off / gone off N× / spent / off / from an action), Switch on/off, Re-arm, Set alight, Remove; edited as an interview (`HazardInterview.tsx`, `lib/hazardWizard.ts`): name, a preset for a new one (Trap, Cloud, Fire, Ward: they only fill in answers), activation, active for, catches, who, how often, stops, visible, look and sound, damage and save, effects (each tunable), lingering and flammable, lasts; its card in plain words. `saveHazardAnswers` checks every field and keeps the rest.
- Walks: `hazardsStep` per step (dormant ones set off spring: `springHazard` / `landSprung`, then active ones catch: `areasOnStep`). Rounds: dormant hazards go to the engine as its traps (`asRoundTrap`, negated ids) and what sprang is recorded back (`markHazardSprung`, `hazardSprung.ts`); active ones are the engine's lasting areas. A hazard set off mid-round becomes a cloud from the next round (not the same one). Players read "You set off a trap (…)" for a dormant one.
- Seen by players: shown, found, or seen going off by one of theirs (`seenBy`, recorded when it springs); spent and switched-off ones aren't drawn. An active hidden hazard is found by standing in it at a round's end; a dormant one only by those who see it go off, or Search.
- Map triggers: "a hazard": set off (a dormant one springs on whoever is in it and it's for, going off even with no one; an active one catches whoever is in it), switch on (an active one catches whoever is in it), switch off.
- Traps moved to dormant hazards at start-up (`trapsToHazards`, also after an import): 22 → 18 (4 spent once-only traps dropped). `map_traps` is kept empty for older exports. Disarming: later.

## Map triggers (decided 2026-11-13)

- Triggers layer (GM only; never sent to players): zones drawn like hazards (same shape picker), with when / for whom / how often. Outcomes (any mix, in order): a door — open (also unlocks), close, lock, unlock; a light or map effect on/off; reveal a secret (and its discovery) or a discovery; a hazard: set off / switch on / off (see Hazards); stop them; run a game script (checked to parse when saved; a failing one is logged). `map_triggers`, `lib/triggers.ts`, `lib/traps.ts` (zone checks), `app/(play)/play/mapTriggers.ts` (`fireTrigger`).
- Outside rounds: they fire at once on the step that crosses them; GM log gets a ⚡ line; the player learns only what happens to them (a hazard on them; "Something stops you").
- Rounds: noted the second they fire (⚡ line in the round log, no story event); "stop them" ends that token's movement at once; every other outcome is applied by workOutRound right after the round resolves (walls and lights don't change mid-round).
- Not to be confused with ON … DO script triggers (`lib/game.ts`, `fireTriggers`), which watch game state.

## Scripts library (decided 2026-11-24)

- Campaign › Scripts: named scripts (unique name, case aside; a description; the script, checked on save). `library_scripts`, `lib/scriptLibrary.ts`; in the campaign archive.
- Any game script calls one with `run('name')`: it runs right there with the same game (map, answers, triggers), its changes saved with the caller's, its last value returned. Live link: editing a library script changes it everywhere it's called. Unknown names, failures ("In 'X': …") and calls more than 10 deep are errors (`withLibrary` in `lib/game.ts`).
- Editors: `run('` autocompletes library names (with descriptions); unknown names are underlined; a Library… menu inserts a call (also on map triggers' script outcome); the session console runs library scripts with one click.

## Improvise and area traits (built 2026-11-25; design in claude/areas-design.md, superseded for areas by claude/hazards-design.md)

- Fire map effects burn (lingering 1d6); fog map effects cut sight to 15 ft (`inFog`, via senses). Flammable hazards catch fire from fire hazards / fire area attacks / Set alight: burning 3 rounds, then spent. A look per damage type.
- Improvise: the player asks (a line of intent; their planning clock waits); the GM's window decides how it plays out first (narrative, script, map change, effect on someone (tunable in place), place an area (a hazard)), then cost, time, an optional check / save / ability roll with a DC, and a failure outcome. Place an area: the GM sizes the template, the player places it (follows the pointer), the GM moves it or goes ahead; a natural 1 shifts it by a d8 compass point by its size. Out of combat it plays out when rolled; in a round it's a plan step that plays out after the round (`lib/improvise.ts`, `app/(play)/play/improvising.ts`). An effect it puts on someone is resisted by that player's own roll (`landSave`).

## Editors as interviews (decided 2026-11-25)

- Dense editors are interviews: the card on top in plain sentences, the answers so far as short lines (click one to go back), then one tightly scoped question at a time, branching on the answers; Enter goes on, Save only once every answer is valid. The rules live in a pure `lib/<thing>Wizard.ts` (answers to the saved fields and back, the questions, an answer line each, the card), tested without a screen; shared parts in `app/(app)/campaign/interviewParts.tsx` (`Choices`, `NumberBox`). Done: actions (`ActionInterview.tsx`; an area attack: damage, then its save against the damage), effects (`EffectInterview.tsx`, backlog V), hazards (`HazardInterview.tsx`). Next candidates: creatures, items.
- Card wording: natural sentences, nothing said twice, an effect unwrapped where it's applied ("applies Webbed to one creature within 30 feet unless it makes a Might save (DC 15): …"), a reaction led by its trigger; an effect's own card speaks to whoever it's put on.

## Statuses (decided 2026-11-06)

- An action's boosts and advantage/disadvantage are set "on whoever uses it" (applied when it's used, hit or miss) and/or "on the target" (applied on a hit, or when an area's damage lands). They last the action's duration (instant = 1 round), kept per token (`token_statuses`, ends in game minutes, `lib/status.ts`).
- Honoured in combat now: attack, defense, damage and attribute boosts; health boosts (as healing); advantage/disadvantage on their attack rolls, attack rolls against them, and saves. One advantage and one disadvantage cancel out. A status applied mid-round counts straight away.
- Not yet honoured: skill/check grants and movement boosts (no such rolls in resolution yet).
- Weapons have an effective range (plain Attack uses the main-hand weapon's; an item's action with no range uses the item's); items are held in 0/1/2 hands (two-handed leaves the other hand empty).

## Professions and ranks (decided 2026-11-10)

- A profession (Law Enforcement, Military, Mysticism…) is a progression of ranks (Beat Cop → Detective → Private Eye). Ranks are rows of `professions` with `group_id` → `profession_groups`; advancements link ranks within one profession.
- The professions page lists professions only; a profession's page lists its starting rank(s); each rank's page lists its next ranks, with "Back to [parent rank]" (or the profession) at the top. Rank pages: `/campaign/professions/ranks/[id]`.
- A character has one rank (`characters.rank_id`) and holds every rank before it: modifiers and actions are cumulative. Players making their own character start at a profession's starting rank; the GM can set any rank.
- Starting gear (2026-11-22): items handed to whoever takes a rank (`profession_items`). Each profession's typical period kit is in the catalog and linked to the rank it fits, mostly the starting rank. Every item has artwork (2026-11-26: Loren supplied the last eight).

## Reactions (decided 2026-11-10)

- Reactions are chosen when planning, never mid-round: no pausing for a player's decision, no conditions on when a planned reaction fires.
- An ability or item action can be "planned as the round's reaction": it puts effects on its user, whose triggers fire the first time they can ("It ends when one of its triggers fires").
- Effect rules can also say "(using your reaction)": once a round, not if a reaction was planned or reactions are stopped.
- Backlog S: reactions that watch others ("when an ally within 30 feet takes damage from an attack…").

## Later (noted, not designed yet)

- Player character sheet beyond the in-session one. Loren will specify it. Players managing their own containers would live there.
