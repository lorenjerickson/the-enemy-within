# Game scripts: reference

Scripts read and change the game: characters, the map the party is on, game time, the story and your own variables. They run in the game's own interpreter (`apps/web/lib/script.ts`), not JavaScript, so only what this reference lists can be reached. The objects mirror `apps/web/lib/game.ts`, which is the authority; the editor's suggestions come from `apps/web/lib/scriptSchema.ts`.

**Where scripts run:** the script console (Session › script console), map buttons (Location › Controls), library scripts (Campaign › Scripts, called with [`run()`](#functions)), discoveries, objective rewards and penalties, and triggers ([ON … DO](#triggers-on--do)).

**Saving:** changes are saved when the script finishes. A script that fails saves nothing.

## Contents

- [Examples](#examples)
- [The language](#the-language): [statements](#statements), [operators](#operators), [keywords](#keywords)
- [Objects](#objects): [game](#game), [characters](#character), [locations](#location-and-the-current-location), [actors](#actor-and-creature), [lights](#light), [VFX](#vfx), [doors](#door), [hazards](#hazard), [encounter](#encounter), [calendar and timers](#calendar-and-timer), [objectives](#objective), [variables](#vars), [health](#health), [attributes, rolls and tags](#attributes-rolls-and-tags)
- [Collections](#collections)
- [Functions](#functions)
- [Triggers: ON … DO](#triggers-on--do)
- [Maps: gridless and side-on](#maps-gridless-and-side-on)
- [Map buttons](#map-buttons)

## Examples

```
game.players.annis.health += 10                      # heal Annis
game.locations.current.lights.all.on = false         # every light on this level off
WITH game.locations.current AS L
   L.doors['cellar door'].locked = true              # locking shuts it

IF game.characters.party.any.rolls.investigation > 16 THEN game.vars.clueFound = true

WITH select(game.locations.current.actors, 'Who drinks the potion?') AS A
   A.health = A.health.maximum

ON game.calendar.timers['find holmes'].expired DO
   game.objectives['find holmes'].status = 'failed'
```

## The language

### Statements

| Statement | Meaning | Example |
|---|---|---|
| `x = value` | Sets a property or variable. Also `+=`, `-=`, `*=`, `/=`, `++`, `--`. | `game.players.annis.health += 10` |
| `cond ? a : b` | Ternary; `: b` is optional. Its branches can't assign (`a ? x = 1 : x = 2` doesn't work). | `a > b ? x.tags.add('grappled')` |
| `IF cond THEN a ELSE b` | On one line, or with indented blocks after `IF`, `THEN` and `ELSE`. In conditions `=` means "is equal to" (same as `==`). | `IF attributes.might > 12 THEN health += roll('1d6')` |
| `WITH value AS name` | Runs its indented block with a short name. For a collection's `.each` / `.all` the block runs once per item, so every `roll()`, `IF` and value inside is that item's own. | `WITH game.players.each AS P` |
| `WITH value` | Without `AS`: the value's properties become bare names inside the block. | `WITH P.annis` then `health += 5` |
| `WITH coll.each.prop AS X` | A property of every item stays one list (for `sum(X)` and the like). | `WITH game.players.each.health AS H` |
| `ON cond DO action` | Saves a trigger; see [Triggers](#triggers-on--do). Only at the start of a statement, so `on` still works as a name (`light.on`). | `ON H.changed DO …` |
| `# …` or `// …` | A comment. | |

### Operators

| Kind | Operators |
|---|---|
| Arithmetic | `+` `-` `*` `/` `%` |
| Comparison | `==` (or `=` in conditions) `!=` `<` `>` `<=` `>=` |
| Logic | `and` `or` `not` (or `&&` `||` `!`) |

### Keywords

`WITH`, `AS`, `IF`, `THEN`, `ELSE`, `ON`, `DO`, `and`, `or`, `not`, `true`, `false`, `null`. Keywords are case-insensitive.

## Objects

**Access:** *read* can't be changed by a script; *read / write* can.

### game

| Property | Type | Access | Description |
|---|---|---|---|
| `players` | [collection](#collections) of [characters](#character) | read | The characters, by name or id: `game.players['annis']`, `game.players.annis`. |
| `characters` | collection of characters | read | The same as `players`. `characters.party` is the player characters (ticked "In the party" on the character form). |
| `locations` | collection of [locations](#location-and-the-current-location) | read | Every location by name; `.current` is the map the party is on (console) or the button's location (map buttons). |
| `calendar` | [calendar](#calendar-and-timer) | read | Game time and timers. |
| `objectives` | collection of [objectives](#objective) | read | The story's objectives, by title. |
| `vars` | [vars](#vars) | read / write | Your own flags and numbers. |

### character

| Property | Type | Access | Description |
|---|---|---|---|
| `name` | text | read | |
| `type` | text | read | |
| `attributes` | [attributes](#attributes-rolls-and-tags) | read / write | `attributes.might` …: scores, 1–20. |
| `health` | [health](#health) | read / write | Plain `health` is the current value. |
| `alive` | true / false | read | Health above 0. |
| `tags` | [tags](#attributes-rolls-and-tags) | read / write | Words a script puts on a character. |
| `rolls` | [rolls](#attributes-rolls-and-tags) | read | d20 + modifier, rolled afresh each read. |

### health

| Property | Type | Access | Description |
|---|---|---|---|
| (plain) | number | read / write | `x.health` is the current value, so `x.health < 5` works. A loss assigned to `x.health` comes off temporary health first. |
| `current` | number | read / write | Health now; `x.health.current = 4` sets it exactly. |
| `maximum` | number | read | Full health (rolled once from the health formula). Restore with `x.health = x.health.maximum`. |
| `temporary` | number | read / write | Lost before current: `x.health.temporary = 5`. |

### attributes, rolls and tags

| Object | Members | Description |
|---|---|---|
| `attributes` | `might`, `intellect` … (every attribute) | Scores, 1–20. |
| `rolls` | `initiative`, every attribute, every skill (`investigation`, `sleight_of_hand`…) | d20 + modifier (initiative: d20 + agility modifier), rolled afresh each read. |
| `tags` | `add('grappled')`, `remove('grappled')`, `has('grappled')` → true / false, `count` | A character's tags. |

### location and the current location

A location has `id` and `name` (both read). `game.locations.current` has more:

| Property | Type | Access | Description |
|---|---|---|---|
| `name` | text | read | The location. |
| `level` | text | read | The map level's name. |
| `actors` | collection of [actors](#actor-and-creature) | read | Everyone on the level: creatures and characters, players' and NPCs. |
| `creatures` | collection of actors | read | The same; `creatures.add('giant rat')` adds a creature from the bestiary, `add('giant rat', 3)` a group. Then [place](#functions) them. |
| `encounter` | [encounter](#encounter) | read | Turn order. |
| `illumination` | number | read / write | The level's overall light in percent, 0 (dark) to 100 (full). |
| `lights` | collection of [lights](#light) | read | By the name in the Lighting layer. |
| `vfx` | collection of [VFX](#vfx) | read | Rain, fog, fire…, by the name in the VFX layer. |
| `doors` | collection of [doors](#door) | read | By the name in the Structures layer. |
| `hazards` | collection of [hazards](#hazard) | read | By the name in the Hazards layer (spent ones aren't listed). |

### actor and creature

| Property | Type | Access | Description |
|---|---|---|---|
| `name` | text | read | |
| `type` | text | read | `creature` or `character`. |
| `position` | `{ col, row }` | read / write | Grid units; fractional on gridless and side-on maps. Prefer [`place()` and `move()`](#functions). |
| `health` | [health](#health) | read / write | A character's is the character's. |
| `rolls` | [rolls](#attributes-rolls-and-tags) | read | |

### light

| Property | Type | Access | Description |
|---|---|---|---|
| `name` | text | read | |
| `kind` | text | read | `point` or `directional`. |
| `range` | number | read / write | In cells (at least half a cell). |
| `flicker` | true / false | read / write | |
| `on` | true / false | read / write | Switched on. |

Example: `L.lights['lamp'].range = 2`.

### VFX

| Property | Type | Access | Description |
|---|---|---|---|
| `name` | text | read | |
| `kind` | text | read | `rain`, `fire` … |
| `intensity` | number | read / write | 0 to 1. |
| `on` | true / false | read / write | Switched on. |

Example: `L.vfx['storm'].on = true`.

### door

| Property | Type | Access | Description |
|---|---|---|---|
| `name` | text | read | |
| `open` | true / false | read / write | A locked door won't open. |
| `locked` | true / false | read / write | Locking shuts it; unlock before opening. |

### hazard

| Member | Type | Access | Description |
|---|---|---|---|
| `name` | text | read | |
| `on` | true / false | read / write | Active, not deactivated. Setting it on catches whoever is in it. |
| `inside` | collection of actors | read | Who is in it now. |
| `activate()` | method | | Activates it: a deactivated one is resumed, and a dormant one goes off. |

### encounter

| Member | Type | Access | Description |
|---|---|---|---|
| `active` | true / false | read | An encounter is running. |
| `round` | number | read | From 1. |
| `actor` | actor | read | Whose turn it is. |
| `order` | collection of actors | read | Turn order. |
| `begin(actors, initiatives)` | method | | Starts one; initiatives are optional, one per actor. |
| `next()` | method → actor | | The next turn; returns whose it is. |
| `end()` | method | | Ends it. |

### calendar and timer

| Member | Type | Access | Description |
|---|---|---|---|
| `calendar.now` | number | read | Game minutes since the campaign began. |
| `calendar.advance(2, 'hours')` | method | | Moves game time on. |
| `calendar.timers` | collection of timers | read | `timers.start('find holmes')` starts (or restarts) one and returns it; `timers.stop('find holmes')`. |
| timer `name` | text | read | |
| timer `started` | number | read | The game minute it started. |
| timer `elapsed` | number | read | Minutes since it started. |
| timer `expires(3, 'days')` | method → timer | | Gives it a duration and returns it. |
| timer `duration` | number | read | Minutes until it expires (`null`: never). |
| timer `remaining` | number | read | Minutes left. |
| timer `expired` | true / false | read | It has run its duration. |

### objective

| Property | Type | Access | Description |
|---|---|---|---|
| `name` | text | read | Its title. |
| `status` | text | read / write | `'open'`, `'succeeded'` or `'failed'`. Succeeding or failing runs its reward or penalty, as when the GM settles it. |
| `revealed` | true / false | read / write | Revealing writes its title and description into the journals of those it's for. |

### vars

`game.vars.<anything>`: free-form flags for triggers: numbers, text, true / false. An unset one is `null` (or 0 for `+=`, `++` …).

## Collections

Every collection (`game.players`, `L.lights`, `L.actors` …) has these:

| Member | Returns | Description | Example |
|---|---|---|---|
| `['name']`, `.name` | an item | An item by name (or id). | `game.players['annis']` |
| `each.<prop>` | a list | That property of every item, like JavaScript's `.map`. Assigning to it sets it on each; a list assigned to a list goes item by item; the value is worked out afresh for each item. | `game.players.each.health.current` → `[25, 7]`; `creatures.each.health -= roll('1d6')` rolls for each |
| `all.<prop>` | a list | The same as `each`. | `game.players.all.health += 5` |
| `any` | a group | Every item has a go: true if any of them succeeds. | `party.any.rolls.investigation > 16` |
| `one` | a group | A single attempt, by the one best at it. | `party.one.rolls.investigation > 15` |
| `random` | an item | One at random. | `L.lights.random` |
| `count` | number | How many. | `game.players.count` |
| `find('name')` | an item | The first with that name. | `L.actors.find('giant rat')` |

`.each` / `.all` on a single thing is a list of just that thing, so `A.each.health.current += 5` works too. Some collections have more: `characters.party`, `locations.current`, `creatures.add(…)`, `timers.start(…)` / `stop(…)` (see their objects above).

## Functions

| Function | Parameters | Returns | Description | Example |
|---|---|---|---|---|
| `roll(dice)` | dice text | number | Rolls them. | `roll('2d6+1')` |
| `mod(score)` | number | number | An attribute score's modifier. | `mod(14)` |
| `sum(…)`, `avg(…)`, `min(…)`, `max(…)`, `count(…)` | numbers or lists | number | Over numbers or lists. | `sum(game.players.each.health)` |
| `interval(minutes, unit)` | number, `'minutes'` / `'hours'` / `'days'` / `'weeks'` | number | Minutes converted to that unit. | `interval(t.elapsed, 'days')` |
| `duration(n, unit)` | number, unit | number | That span in minutes. | `duration(3, 'days')` |
| `near(x)` | position, actor or group | position | A random free cell next to it (on gridless maps, a free spot in any direction; on side-on maps, only spots on floors). | `place(rat, near(A))` |
| `distance(a, b)` | positions or actors | number | In squares (diagonals count 1); on gridless maps a straight line. The grid size is the unit. | `distance(A, B) <= 1` |
| `place(who, where)` | actor or group, position | | Sets up the scene (a group spreads out around the position). No fall damage. | `place(L.creatures.add('giant rat', 3), near(A))` |
| `move(actor, where)` | actor, position | number | Movement during play; returns any fall damage taken. | `move(A, near(B))` |
| `select(coll, instructions)` | collection, text | an item or several | Stops and asks the GM to choose: map things are outlined on the map (click one; shift+click several), others are listed. Cancel stops the script with nothing changed. `WITH select(…) AS X` runs once for each chosen. | `select(L.actors, 'Who is healed?')` |
| `ask(question, type, start)` | text, `'number'` (default) / `'text'` / `'yes/no'`, a starting value | the answer | Asks the GM to type a value; questions come one after another, with Back. The same question in one run gets the same answer. `query()` is the same. | `ask('Health points', 'number', 5)` |
| `fx(kind, …)` | see below | | Plays a visual effect on every map in the session (it changes nothing). | `fx('slash', A, B)` |
| `run(name)` | text | its last value | Runs a library script (Campaign › Scripts) right there, with the same game; names ignore case. Deeper than 10 calls is an error. | `run('open the vault')` |

**`select()` and `ask()`:** the script runs again from the start once the GM has answered (nothing is saved until it finishes), so `roll()`s before them are rolled again. They can't be used in an ON trigger: no one is there to answer.

**`fx()` kinds:**

| Call | Draws |
|---|---|
| `fx('slash', A, B)` or `fx('arrow', A, B)` | From A to B; a 4th argument picks the impact: `'hit'` (default), `'miss'` or `'down'`. |
| `fx('circle', where, 10)` | A circle at an actor or position; radius in feet. |
| `fx('cone', A, towards, 15)` or `fx('line', …)` | From A towards an actor or position; length in feet. |

They play about 1.5 s after the script finishes, so everyone's map shows them together. Players see those that involve someone, or start somewhere, they can see. They need the session's map (the console, or a map button in `/play`).

## Triggers: ON … DO

```
WITH game.characters['sherlock holmes'].health AS H
   ON H.changed DO
      IF H.current = 0 THEN
         game.objectives['find holmes'].status = 'failed'
```

`ON condition DO action` runs nothing now: it saves a trigger that keeps watching.

| Rule | Detail |
|---|---|
| When checked | After every script runs (console, map buttons, discoveries, rewards), when game time moves, and when the GM settles an objective. |
| When it acts | Each time the condition *becomes* true (not again while it stays true), until the trigger is cancelled (Sessions › a session › Triggers). |
| WITH names | Remembered as what they referred to when the ON ran: a timer stays that timer, `lights.random AS L` stays the light picked. A group (`.any`, `.one`) or a creature added but not yet saved can't be remembered: that's an error. |
| Watched values | A WITH name for a property's value (`WITH x.health AS H`) is read afresh at each check: `H.current` is the value now, `H.previous` at the last check, `H.changed` whether it differs; plain `H` means `H.current`. Changes made outside scripts (the character form) are noticed at the next check. |
| On a map button | `game.locations.current` stays that button's location. |
| Failures | A trigger whose condition or action fails is marked failed, with the error, and stops. Triggers setting off triggers stop after 5 in a row. |
| Not allowed | In objective conditions (they only ask); `select()` and `ask()` inside one. |

## Maps: gridless and side-on

| Map | What changes for scripts |
|---|---|
| Gridless (Grid layer › Gridless) | Positions are anywhere (to 1/20 of a unit, so `col` / `row` can be fractional); `near()` picks a free spot in any direction; distances are straight lines; the grid size is the unit of distance. |
| Side-on (portrait) | Gravity: horizontal walls, windows and closed doors are floors (an open door is a trapdoor). Stairs are sloped floors: a token stands on the flight at its column's middle. Floors can be at any height, so `position.row` can be fractional (an actor stands on a floor at `row + 1`). Anything placed or moved drops to the first floor below its middle; `near()` only picks spots on floors. `move()` deals fall damage, 1d6 per 10 ft (2 cells); a drop of under 2 cells does none, so walking down stairs isn't a fall. With no floor below, nothing falls, so draw the ground. |

## Map buttons

Location › Controls: click a button's label to edit its script (it's saved only if it parses). Clicking the button on the map runs it; the result or error shows under the map. In a button's script, `game.locations.current` is the button's location.
