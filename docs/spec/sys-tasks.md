# SYS. Today's rules run from the Turn of the Century bundle: plan (for Loren's review)

BACKLOG's SYS: the system bundle is the one item in progress until today's rules run from it. Then F6c onward is written as system rules. Design: proposal A (typed kinds and sentence rules), plus two things from C: the event-storm overview, and given/when/then tests.

Nothing here is built until Loren approves this plan.

## Where it starts

- **The bundle and an interpreter exist** on branch `system-bundle-dry-run`, with `main` merged in on 2026-12-20. They live in `packages/engine/src/system/`: `turn-of-the-century-v1.json`, `interpreter.ts` and `engineAdapter.ts`.
  - On seeded cases, two parts match today's engine: the attack chain (5,000 attacks) and the end-of-round effect tick with concentration (5,000 ticks).
  - All 253 engine tests pass, and so do the type check and deps.
- **Not for production yet.** Expressions are compiled with `new Function`.
- **What "today's rules" means for the new app.** `apps/api` and `apps/web` don't run combat yet; that's F6c. The rules they do run today are:
  - **Characters:** the attribute list, skills by attribute, the modifier (`f5e.reveals.ts:290`, a check's bonus), the health roll (`rollEach`, at least 1), health changes (`changeHealth`: damage takes temporary health first, heal up to the maximum, temporary health is set, restore fills), down at 0 (`f3a.characters.ts`, `f3c.players.ts`), and the equip slot list.
  - **Walking and sight,** the F6P list in [To become system rules](f6-parity.md#to-become-system-rules):
    - what blocks walking;
    - speeds;
    - 2,500 ft sight (dropped as a rule, see SYS3);
    - what stops a walk;
    - once or every time;
    - level links, which stay a Go/Stay choice.
- **Sources** (Loren, 2026-12-20): rules are taken only from `apps/*` and `packages/*`, never from `legacy/*`. The one exception is the three Hide rules already in the bundle, plus the `worsen(mode)` formula. For SYS, today's behaviour in the new app is the spec, so there's no old-app comparison.

## Slices

Each slice is merged into `main`, one at a time, on this one branch. Before each merge, the type check, tests, deps and build all pass.

### SYS1. A safe loader, and the bundle on main

- A small expression parser replaces `new Function`. It accepts the bundle's language (arithmetic, comparisons, `and` / `or` / `not`, `?:`, `??`, `?.`, lists, objects, arrow functions, calls) and calls only the system's formulas and the platform functions the bundle declares under `requiresPlatform.functions`. There are no globals, assignments or loops. An unknown name is a load error, not a runtime one.
- Loading a bundle checks it whole. The checks are today's three scripts, turned into one load step:
  - every emitted event is declared;
  - every required role is filled;
  - every input kind exists;
  - every expression parses;
  - every name is known.
- `system-bundle-dry-run` merges into `main` with this. The current comparison tests stay; they are the regression net.
- **What the GM or player sees:** nothing changes.
- **Checked by:** the parser's own tests, including a hostile-bundle test (a formula that tries `globalThis`, `constructor` or `process` is refused), and the existing 5,000-case comparisons, which still pass.

### SYS2. Characters from the bundle

- `apps/api` asks the loaded system instead of importing constants and functions:
  - a check's bonus becomes the bundle's `skillMod` or `attrMod`;
  - the health roll becomes its `health` roll type;
  - damage, heal, temporary and restore become rules, recorded as today's `CharacterHealthSet`;
  - "down" becomes `isDown`.
- The web editors take the attribute list from the system, through the API, instead of from `@wanderlust/engine/attributes`.
- **What the GM or player sees:** nothing changes. Same numbers, same words.
- **Checked by:** the API's existing character, player and check tests, unchanged, plus given/when/then specs in the bundle for each health case.

### SYS2c. Players roll their own checks: moved to F6c

The working agreement wins (Loren, 2026-12-20). On a closer read, the API already keeps it: the GM's Roll is refused for a player's character ("Wren is a player's character: their player rolls their checks", `f5e.reveals.ts:276`, tested in `f3c.test.ts`), and `serverDie(20)` rolls only for the GM's own characters, which the agreement allows. What's missing is the player's side: a check waiting for its player, their Roll button, and blind checks. That's play-screen work, and the code already marks it for F6c, so it goes there instead of SYS:

- **A player's character:** the GM asks, the check waits for its player, the player clicks Roll.
- **Blind checks:** declared on the check when it's written, a Blind box (Loren, 2026-12-20), so every ask for that check is blind. The player still clicks Roll, but only the GM sees the dice and the total; the player sees only what it reveals.
- **Checked by:** a player's check can only be rolled by its player; a blind roll's dice and total aren't in the player's view.

### SYS2b. Equipment from the bundle

Equipment is the system's, not the platform's (Loren, 2026-12-20). In D&D it works differently from both apps: no slots, carrying weight, attunement.

- **The platform keeps only possession:** who or what holds an item, and inside what. Moving an item is a command, and the system can refuse it.
- **The system declares how equipment works:**
  - the slots (or none);
  - how many hands an item takes;
  - how items stack, and a container's capacity;
  - what counts as worn or wielded;
  - the refusal words.

  Today's `gear.ts` rules (`whyNot`, `gearProblems`, `targets`) become system rules. Done as: `whyNot` is the bundle's `gear.place` rule (its refusals in the system's words), and `gearProblems` checks with it. `targets` only lists the places in someone's gear, so it stays with possession, as do `put`, `take` and `move`. They need the interpreter's `reject` step, which this slice brings forward from F6c.
- **What the GM or player sees:** nothing changes. Same slots, same refusals, same words.
- **Checked by:** the engine's gear tests and the API's gear tests, unchanged. A seeded comparison also runs `whyNot` against the bundle across random gear, items and targets.

### SYS3. Walking and sight from the bundle

- **What blocks walking:** the platform keeps the geometry (walls, closed doors; windows let sight through). The system says which terrain traits block (`routesAvoid`), and which need a speed (`movesWith: swimming` for Deep).
- **Speeds:** walking, running and swimming come from the creature's movement, in ft/s. With no creature, the defaults are 5 and 10. A creature whose movement is set but has no running speed is refused, with "You can't run". All of it is system data and one formula, which replace `speedsOf` and `walkingPace`.
- **How far anyone sees:** there's no system limit (Loren, 2026-12-20: at 2,500 ft a limit does nothing). Today's 2,500 ft is only the length of the rays the visibility code casts. That length is inferred from the map: the platform casts each ray to the edge of the level (its diagonal), so a 500 ft map casts 500 ft rays and no number is declared anywhere, by the system or the platform (Loren, 2026-12-20). What limits sight are the rules that already do: walls, closed doors, light and darkness, darkvision and blindness. A system can still declare a sight range, as fog does (15 ft). **Different from today** only on a level wider than 2,500 ft, where sight now reaches across it.
- **What stops a walk, and how often a trigger or hazard fires:** the system declares that a trigger with a Stop step, or a hazard set to stop, holds the walk for the GM. Others fire as the walker passes, and end-of-move triggers fire where the walk ends. Each fires once (then it's spent, for anyone) or every time. The triggers themselves stay world content, as agreed.
- **Level links:** reaching one stops the walk and asks "Go to X?", with Stay and Go. It stays a choice. The bundle declares it as a `StepPlanned`-style choice event, and the API keeps today's dialog.
- **What the GM or player sees:** nothing changes. Same routes, same refusals, same log words.
- **Checked by:** the API's F6P walking, sight and link tests, unchanged.

### SYS4. Done: nothing in the apps hard-codes a rule

- An import test, like the engine's purity test, fails if `apps/` imports a rule constant or rule function directly. Examples are `ATTRIBUTES`, `modifier`, `changeHealth` and `SIGHT_FEET`. They come from the loaded system instead.
- BACKLOG: SYS done. F6c starts, written as system rules. The attack chain, the tick and Hide already exist in the bundle and are checked against the engine, ready for F6c to run.
- **What the GM or player sees:** nothing changes.

## Left out

- **The editing surface** for systems (proposal A's sentence-rule builder and the event-storm canvas): later, after F6c.
- **The rules nothing runs yet:** Dodge, areas, triggers on effects, Hide, the effect landing save. They stay in the bundle, and F6c runs them as it builds encounters. The four interpreter steps they need (`spend`, `reject`, `replace`, `save?`) come with F6c.
- **Importing and exporting systems** between servers.
- **House rules** as a world overlay.
- **Changing terrain** (freezing, thawing, burning through): wanted later (Loren).

