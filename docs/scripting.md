# Game scripts

Scripts read and change game state. They're run by an interpreter (`lib/script.ts`), not JavaScript, so only what's listed here is reachable. Try them in **Session → script console**.

## State (`lib/game.ts`)

- `game.players` (also `game.characters`): characters, by name or id: `game.players['annis']`, `game.players.annis`.
  Each has `name`, `type` (read-only), `attributes.might` …, `health`, `alive` (read-only: health above 0), `tags`.
- **Health** has `health.current`, `health.maximum` (rolled once from the health formula) and `health.temporary` (lost before current).
  Plain `health` is the current value, so `x.health < 5` and `x.health -= 3` work; a loss assigned to `x.health` comes off temporary first,
  while `x.health.current = 4` sets current exactly. Restore: `x.health = x.health.maximum`. Temporary health: `x.health.temporary = 5`.
- `coll.each.<prop>` (or `.all`) is that property of every item, like JS `.map`: `game.players.each.health.current` → `[25, 7]`.
  Assigning to it sets it on each: `game.players.all.health += 5`.
  A list assigned to a list goes item by item: `X.each.health.current = X.each.health.maximum` restores each to its own maximum.
  The value is worked out afresh for each item: `creatures.each.health -= roll('1d6')` rolls for each.
- `WITH coll.each AS X` (or `.all`) runs its block once per item, so every `roll()`, `IF` and value inside is that item's own.
  `WITH coll.each.health AS H` (a property) stays one list, for `sum(H)` and the like.
- `coll.count`.
- `tags.add('grappled')`, `.remove(...)`, `.has(...)`, `.count`: words a script puts on a character.
- `game.locations`: every location by name. `game.locations.current` is the map the party is on (in the script console), or the button's location (map buttons), with `level`, `creatures` (everyone on that level: creature tokens and characters, players' and NPCs) and `actors` (the same).
  Each actor has `name`, `type`, `position` (`{col, row}`) and `health` (a character's is the player's; see Health below). `creatures.add('giant rat')` adds a creature from the templates (`add('giant rat', 3)` adds a group); it must then be placed.
- From the map's layers, on `game.locations.current`, each named in its layer's list (rename them there):
  - `illumination`: the level's overall light in percent, 0 (dark) to 100 (full). e.g. `game.locations.current.illumination = 25`.
  - `lights`: `name`, `kind`, `range` (cells), `flicker`, `on`. e.g. `L.lights.all.on = false`, `L.lights['lamp'].range = 2`
  - `vfx` (visual effects: rain, fog, fire …): `name`, `kind`, `intensity` (0 to 1), `on`. e.g. `L.vfx['storm'].on = true`
  - `doors`: `name`, `open`, `locked` (locking shuts it; a locked door won't open). e.g. `L.doors['cellar door'].locked = true`
- Actors have `rolls.initiative` (1d20 + agility modifier, rolled fresh each read).
- `L.encounter` on the current location: `active`, `round`, `actor` (whose turn), `order`;
  `begin(actors, initiatives)` (initiatives optional, one per actor), `next()`, `end()`.
- `coll.random` picks one item at random; `coll.find('name')` is the first with that name.
- `game.characters.party`: the player characters (ticked "In the party" on the character form). `.any` is every member having a go (true if any of them succeeds, e.g. `party.any.rolls.investigation > 16`); `.one` is a single attempt by whoever the party sends (for now the member with the best modifier for that roll); `.random` picks one at random.
- `rolls.<attribute or skill>` on characters and actors: d20 + modifier, rolled afresh each time, e.g. `rolls.investigation`, `rolls.might`, `rolls.sleight_of_hand`.
- `game.calendar`: `now` (game minutes since the campaign began), `advance(2, 'hours')`, and `timers`:
  `timers.start('find holmes')` starts (or restarts) one, `timers['find holmes'].elapsed` is the game time since, `timers.stop('find holmes')`.
  `.expires(3, 'days')` gives a timer a duration and returns it; then `duration`, `remaining` (minutes) and `expired` (true once it has run that long).
  Helpers: `interval(minutes, 'days')` converts to minutes/hours/days/weeks; `duration(3, 'days')` is that span in minutes.
- `game.objectives['title']`: `status` ('open', 'succeeded', 'failed'; succeeding or failing runs the reward or penalty, as when the GM settles it) and `revealed` (revealing writes its title and description into the journals of those it's for).
- `game.vars.<anything>`: free-form flags for triggers (numbers, text, true/false). Unset = `null` (or 0 for `+=`, `++` …).

Changes are saved when the script finishes. A failing script saves nothing.

## Language

```
game.players.annis.health += 10            # = += -= *= /= ++ --
a > b ? x.tags.add('grappled')       # ternary, ": else" optional
IF a > b THEN x ELSE y                     # one line, or with indented blocks:

with game.players as P                     # WITH ... AS name: a short name
   with P.annis                            # WITH without AS: its properties become bare names
      IF attributes.might > 12
         THEN health += roll('1d6')

WITH game.players.each.health as H
   IF sum(H) < 20 THEN game.vars.retreat = true
```

### Triggers: ON … DO

```
ON game.calendar.timers['find holmes'].expired DO
   game.characters['sherlock holmes'].health = 0

WITH game.characters['sherlock holmes'].health AS H
   ON H.changed DO
      IF H.current = 0 THEN
         game.objectives['find holmes'].status = 'failed'
```

`ON condition DO action` doesn't run anything now: it saves a trigger that keeps watching. Triggers are checked after every script runs (console, map buttons, discoveries, rewards), when game time moves and when the GM settles an objective. The action runs each time the condition *becomes* true (not again while it stays true), until the trigger is cancelled (Sessions › a session › Triggers).
- WITH names are remembered as what they referred to when the ON ran: a timer stays that timer, `lights.random AS L` stays the light picked. A group (`.any`, `.one`) or a creature added but not yet saved can't be remembered: that's an error.
- A WITH name for a property's value (`WITH x.health AS H`) is watched: each check reads it afresh. `H.current` is the value now, `H.previous` at the last check, `H.changed` whether it differs; plain `H` means `H.current`. Changes made outside scripts (the character form) are noticed at the next check.
- In IF and ON conditions `=` means "is equal to" (same as `==`).
- Made on a map button, `game.locations.current` stays that button's location.
- A trigger whose condition or action fails is marked failed with the error and stops. Chains of triggers setting off triggers stop after 5.
- ON can't be used in objective conditions (they only ask). `on` is still usable as a name (`light.on`); ON only starts a trigger at the start of a statement.

Operators: `+ - * / %`, `== != < > <= >=`, `and or not` (or `&& || !`). Keywords are case-insensitive. `#` or `//` start a comment.
Map helpers:
- `near(x)`: a random free cell next to a position, actor or group.
- `distance(a, b)`: between positions or actors, in squares (diagonals count 1); on gridless maps in a straight line.

Gridless maps (Grid layer › Gridless): positions are anywhere (to 1/20 of a unit, so `col`/`row` can be fractional), `near()` picks a free spot in any direction, and distances are straight lines. The grid size is the unit of distance.
- `place(actor or group, position)`: sets up the scene (a group spreads out around the position). No fall damage.
- `move(actor, position)`: movement during play. Returns any fall damage taken.

Portrait (side-on) maps have gravity: horizontal walls, windows and closed doors are floors (an open door is a trapdoor).
Stairs (a structure on portrait maps) are sloped floors: a token in a column stands on the flight at that column's middle. A drop of under 2 cells does no damage, so walking down stairs isn't a fall.
Floors can be at any height (drawing snaps to columns across, 1/20 of a cell up and down), so an actor's `position.row` can be fractional: it stands on a floor at `row + 1`.
Anything placed or moved drops to the first floor below its middle; `near()` only picks spots on floors.
`move()` deals fall damage, 1d6 per 10 ft (2 cells). With no floor below, nothing falls, so draw the ground.
**Choosing with `select()`.** `select(collection, 'instructions')` stops and asks the GM to choose: an overlay shows
the instructions and the choices; on the map, what can be chosen is outlined (tokens for actors and creatures, doors, lights,
placed effects). Click picks one; shift+click picks several; Confirm carries on, Cancel stops the script with nothing changed.
Collections not on the map (`game.players`, `game.objectives`…) are chosen from the list.
With several chosen, `WITH select(…) AS X` runs its block once for each:

```
WITH select(game.locations.current.actors, 'Who drinks the potion?') AS A
   A.health = A.health.maximum
```

**Asking for a value with `ask()`.** `ask('Health points', 'number')` asks the GM to type a value; the type is
`'number'` (the default), `'text'` or `'yes/no'`, and a third argument is the starting value. (`query()` is the same.)
Questions come one after another in the same overlay, like a wizard, with Back to change an earlier answer.
The same question asked again in a run gets the same answer, so it can sit inside a WITH that runs for each chosen actor:

```
WITH select(game.locations.current.actors, 'Who is healed?') AS A
   WITH ask('Health points', 'number', 5) AS H
      A.health.current += H
```

`.each` / `.all` on a single thing is a list of just it, so `A.each.health.current += H` works too.

The script runs again from the start once the GM has answered (nothing is saved until it finishes), so `roll()`s before a
`select()` are rolled again. `select()` and `ask()` can't be used in an ON trigger, since no one is there to answer.

**Effects with `fx()`.** Plays a visual effect on every map in the session (it changes nothing; pair it with what does):

```
fx('slash', A, B)            # or 'arrow'; a 4th argument 'hit' (default), 'miss' or 'down' picks the impact
fx('circle', where, 10)      # where: an actor or a position; radius in feet
fx('cone', A, towards, 15)   # or 'line'; from A towards an actor or position, length in feet
```

They play about 1.5 s after the script finishes, so everyone's map catches them together. Players see those that
involve someone, or start somewhere, they can see. They need the session's map (the console or a map button in `/play`).

Helpers: `roll('2d6+1')`, `mod(score)`, and `sum`, `avg`, `min`, `max`, `count` over numbers or lists (`sum(game.players.each.health)`).

Not yet: locations, lights, encounters (they need runtime state first).

**Library scripts with `run()`.** Campaign › Scripts keeps named scripts; `run('open the vault')` runs one right there, with the same game (its changes are saved with the rest) and gives back its last value. Names ignore case; the editor suggests them inside `run('…')` (and its Library… menu inserts a call). An unknown name, or scripts calling each other more than 10 deep, is an error.

## Map buttons

Location → Controls: click a button's label to edit its script (saved only if it parses). Clicking the button on the map runs it; the result or error shows under the map.
