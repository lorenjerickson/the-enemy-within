# G0a evidence

The raw lists [g0a-requirements.md](g0a-requirements.md) was gathered from (2026-12-08): every test title by file, then every server action (what a person can do) with its description.

# Test titles

### apps/web/tests/db/actor.test.ts
- act-as cookie values round-trip
- the GM acting as a token: an absent player's plays them, a present player's watches, a creature's is the GM's own
### apps/web/tests/db/aimAtSpot.test.ts
- a ranged attack can be aimed at a spot (in range); a melee one can't
### apps/web/tests/db/archive.test.ts
- export then import gives back the same campaign, media included
- session data stays out of the export
- an import with extra or missing columns still loads; other formats are refused
- an older export's lasting_areas come back as hazards (the table was renamed)
- an archive from before E6 (format 1) is refused with a clear message, and nothing changes: no tables, no media
- an archive from before D1b (format 2) is refused with a clear message, and nothing changes
- an archive from before E2b (format 3) is refused, and nothing changes
### apps/web/tests/db/areasOutOfCombat.test.ts
- out of combat, walking into a lasting area (a fire wall left after a fight) burns: its save, damage, effects; told how bad
- a save for half; starting inside it or walking along inside it isn't coming into it; an expired one does nothing
- areas the GM draws: a rectangle, circle or line drawn as on the Traps layer; a rectangle catches what's inside it
- out of combat: a 'stays in it' area's effects come off as they walk out; a 'leaves it' area catches them leaving, not coming in
- out of combat, lingering harm lands every 6 s walked: after walking out of the fire it keeps hurting, less each time, until it fades
- a player's character rolls its own save against an area: asked as they walk in; it lands when the roll comes in
- visibility: players see shown areas; hidden ones once found (walking into one finds it); GM-only ones never
- a fire map effect burns whoever walks through it (no save); switched off, it doesn't
- out of a round: a fire map effect (or a fire area) touching a flammable area sets it burning for 3 rounds; then it burns whoever walks in
- a trigger outcome sets an area off (it catches whoever is in it now) or switches it off and on (the lever and the trap door)
- an effect a lasting area puts on rolls its own save as it lands, out of combat
### apps/web/tests/db/assist.test.ts
- a helped character's next roll request has advantage, says who helped, and uses the help up
- help cancels disadvantage; initiative doesn't use it up
- help given while their roll is waiting (not rolled yet) applies to that roll
### apps/web/tests/db/auraLooks.test.ts
- an aura with a look is drawn round whoever gives it off (a circle of its radius following them); one without isn't
### apps/web/tests/db/calendarRepository.test.ts
- SQLite calendar: a run that isn't there, or isn't in that campaign, is refused (no default run)
### apps/web/tests/db/catalogRepository.test.ts
- SQLite catalogue: only today's world until Phase 5
### apps/web/tests/db/characters.test.ts
- saving a character and reading it back
- maximum health is rolled once from the formula, then kept
- a character's token shares the character's health; a creature token keeps its own
- health is stored as whole numbers, never a negative maximum
- the health form: blanks keep values, Restore fills current up
### apps/web/tests/db/chaseSlices.test.ts
- a chase is planned as 1-second slices: the rest of the round, or the seconds picked
- taking out a slice in the middle takes out everything after it; the last one just shortens it
### apps/web/tests/db/combat.test.ts
- defense: 10 + agility modifier + armour
- attack and damage use the main-hand weapon and might
- the same seed rolls a fighter's dice the same way
- sides default from the token: characters with the party, creatures hostile
- profession modifiers always count
- a creature's standing effects: resistances and restrictions
- effects on a token count for its rolls and limits
### apps/web/tests/db/effectCopies.test.ts
- a use added now holds a copy: a later catalog edit doesn't reach it; a kept use keeps its copy
- items and creatures: their effects stored as copies; editing by id keeps them; play reads the copy
- the migration copies older uses (bare ids, actions without copies); removing a catalog effect leaves the copies
- a +1 ring tuned to +2: the item's tuned copy is what its wearer gets; the catalog's stays +1
### apps/web/tests/db/effectWizard.test.ts
- every effect in the catalog opens with its timing as answers and saves back unchanged (lasting rounds)
- anything but an instant effect is asked about saves, endings and stacking; an instant one drops them (E6-6)
- each answer has a short line
- the card speaks to whoever it's put on
### apps/web/tests/db/effects.test.ts
- every built-in is seeded once, as a single effect lasting rounds
- saving an effect keeps lifecycle fields it isn't given; removing one from the catalog: uses with a copy keep it, older ones without lose it
### apps/web/tests/db/exposureOverTime.test.ts
- time passing out of combat: lingering harm lands again each 6 s, less each time, until it fades
- someone still standing in it isn't ticked by time passing
### apps/web/tests/db/fogSight.test.ts
- fog cuts sight to 15 ft: from inside it, and of someone in it from outside; switched off, it doesn't
### apps/web/tests/db/gameSessionsRepository.test.ts
- SQLite game sessions: a run that isn't there, or isn't in that campaign, is refused (no default run)
### apps/web/tests/db/grantsWhenEnds.test.ts
- an item's effect says what happens when it's unequipped: a new one 'ends', a kept one keeps its answer; a creature's says nothing (innate) (E6-4b)
- unequipping an item: its effects that say 'runs' go on the token with their own duration; 'ends' ones don't (E6-5d)
- a creature token's refit or used-up item goes through saveRefit: its 'runs' effects stay on (E6-5d-2)
- switching a hazard off or removing it ends its effects on whoever is inside as if they'd left: 'runs' ones stay (E6-5)
### apps/web/tests/db/hazardConditions.test.ts
- a hazard activates or deactivates as its script condition becomes true (not again while it stays true)
### apps/web/tests/db/hazardSpring.test.ts
- walking into a dormant hazard springs it: damage, effects, the walk stops; remembered once per creature, seen by whoever set it off
- a once hazard is spent once it has gone off; who it's for counts; passing beside doesn't set it off
- a player's character rolls its own throw for a hazard (one prompt); it lands when the roll comes in
### apps/web/tests/db/hazardTraits.test.ts
- Frozen (ice): walking speed is halved while standing on it (moving costs double), not elsewhere or once it's off
- Impassable (a chasm): moves go around it, as round a wall; not while it's off
- Deep (deep water): moving in it uses swimming speed; those who can't swim can't move in it or into it
- out of a round: a fire hazard touching a frozen pond thaws it (Deep again)
### apps/web/tests/db/hide.test.ts
- someone hidden is unseen by those not on their side (not even as a guess), seen by their own side
- out of encounters: a hidden one stepping into an enemy's view, or with an enemy stepping next to them, is revealed
- hiding places: seen now or not, and the blind spots behind a wall from the enemies they can see
- the Stealth roll: hidden with that total, unless any enemy (known or not) sees them as they roll
- a creature's Search (server-rolled) finds someone hiding from it within 10 ft whose Stealth it beats
- hiding places: a smoke hazard (obscures sight) is a blind spot from an enemy more than 15 ft away, and cuts sight into it
### apps/web/tests/db/improvise.test.ts
- asking to improvise: one open ask per token (a new one replaces it), listed for the GM, dropped when taken back
- the GM settles it (cost, roll, outcomes); it plays out by the roll: success, failure, a natural 1 never succeeds
- an effect outcome on the improviser (or someone else)
- settled: a player is asked for its roll; out of combat it plays out when the roll comes in; with no roll, at once
- in a round: an agreed (and rolled) improvisation goes into the plan as one step at its cost and time; done, it plays out after the round
- place an area: the template where it was put (a line from the improviser); a critical failure shifts it to a compass point by its size
- a template to place: nothing (no roll, no outcome) until it's placed and the GM goes ahead
- a plain miss that places an area waits for the GM to place where it lands; a natural 1 goes astray at once
### apps/web/tests/db/inventory.test.ts
- stacks fill up to their max, a stack takes one slot, and what doesn't fit comes back
- each container's contents are the character's own
- stow and equip: what was in the slot goes into the container
- equipping a two-handed item puts away both hands (its own slot frees one up)
- no room for what would be put away: nothing changes
- refusals: wrong slot, not worn, full, a full container stowed
- takeCarried takes one from whichever container has it (a refit's way of drawing gear)
### apps/web/tests/db/levelLinks.test.ts
- taking a level link leaves the encounter on the old level and arrives outside the new one's
- standing orders: kept while both are on the same level, cleared per token or for a level
### apps/web/tests/db/mapTriggerFire.test.ts
- a trigger opens a locked door, switches a light, reveals a secret and runs a script
- crossing a tripwire fires it once, and it can stop them
- a pressure plate sets off a dormant hazard elsewhere: it springs on whoever stands in it, and they're told
- set off with no one in it, a once-only hazard still goes off and is spent
- a trigger that fires when a move ends in it
- a pressure plate: hidden until found; setting it off finds it (they're told), and players see it from then on
### apps/web/tests/db/mapTriggers.test.ts
- a placed trigger: defaults, saved outcomes, firing and re-arming, removal
- triggers use the same zone checks as traps
- outcomes in words
### apps/web/tests/db/migrations.test.ts
- boosts the action interview saves (Defend, Aid, Heal) stay through the start-up migrations
### apps/web/tests/db/moveStepEnd.test.ts
- dragging a planned move's end: shorter or longer, later steps kept
- the next move starts from the new end; too far for the round is refused and nothing changes
### apps/web/tests/db/planClock.test.ts
- the countdown: only when just one player's character is left to be ready; out of time, no plan and ready
- no countdown when the one left is the GM's
### apps/web/tests/db/professions.test.ts
- ranks form a progression: starting ranks, the chain before a rank, the ranks after it
- a character holds every rank up to theirs, and their modifiers add up
- moving a rank takes the ranks after it along; it can't go after itself
- deleting a rank joins its next ranks to its parent and moves its characters down a rank
### apps/web/tests/db/refitPut.test.ts
- Refit brings one thing out of a pack onto the belt; Use can reach it from then on
- pack to belt is refused without a belt, with no room on it, or once the pack's run out
- putting away something equipped empties the slot (its actions go) and needs room where it goes
- after the round: the put is kept; something moved up and used the same round comes off the belt
### apps/web/tests/db/rollQueue.test.ts
- roll prompts queue: the first asked first, one rolled stays until closed; asking the same again keeps its place and id
### apps/web/tests/db/rulesToModifiers.test.ts
- a rule that makes its own stacking effect saves it and points the trigger at it (the effect page's save)
- an unfinished rule is refused
### apps/web/tests/db/schema.test.ts
- a brand-new database gets every table, with foreign keys intact
### apps/web/tests/db/scriptHazards.test.ts
- scripts: game.locations.current.hazards switches one on (catching whoever is in it), reads who's inside, activates one
### apps/web/tests/db/scriptLibrary.test.ts
- library scripts: saved by name (unique, case aside), found by name, listed, deleted
- run('name') runs a library script there, with the same game: its changes are saved with the caller's
- run(): an unknown name, a failing library script, or one calling itself is an error (and nothing is saved)
### apps/web/tests/db/scriptStateRepository.test.ts
- SQLite script state: a run that isn't there, or isn't in that campaign, is refused (no default run)
### apps/web/tests/db/scripts.test.ts
- a script's changes to characters are saved
- a failing script saves nothing
- the script returns its last value as JSON
- game.vars persist between scripts
- checkGameState asks without saving
- select() in a script asks the GM, then carries on with the answer
- ON triggers go off once when their condition becomes true
- a timer trigger fires as game time passes
### apps/web/tests/db/seededEffects.test.ts
- every seeded effect is in the catalog at start-up, with its rules and lifecycle
- rules that name other effects point at them
- seeding again adds nothing, and a deleted one stays deleted
### apps/web/tests/db/sharedAmbient.test.ts
- what the GM plays is shared: a new play is a new rev, a volume change isn't, stop plays nothing
### apps/web/tests/db/sheet.test.ts
- a character's and a creature's token each have a sheet: name, health, what they wear and carry
### apps/web/tests/db/speed.test.ts
- old speeds (feet per round) become feet per second, once; speeds are read the same either way
### apps/web/tests/db/standing.test.ts
- when someone moves, those following, pursuing or evading them walk too, and their followers after them
- nobody follows in an encounter: rounds take over
- moving alongside, at their own speed: a slow pursuer falls behind; timings are per second
### apps/web/tests/db/storyRepository.test.ts
- SQLite story and journal: only today's campaign until Phase 5; a journal needs a run that's there
- SQLite story: where a discovery is found is kept (a location, a character or an item)
### apps/web/tests/db/structures.test.ts
- removing all structures clears one level and leaves the others
- a line's ends move; a level link stays put
- breaking a line makes two of the same kind meeting at the point
### apps/web/tests/db/tableNames.test.ts
- every table is named for the level that owns its rows, or listed (with the milestone that converts it)
- run_* tables, and only they (or ones not yet converted), carry a run id
- campaign_* definitions name their campaign; world_* their world; player_* their player
### apps/web/tests/db/targets.test.ts
- targets are let go after a round, and can be cleared one at a time
### apps/web/tests/db/timing.test.ts
- timing: off unless TIMING=1; on, samples go into histograms per boundary and name, flushed as JSON lines
### apps/web/tests/db/use.test.ts
- items' actions say where the item is; a pack's count only when packs are allowed (out of encounters)
- a consumable's use takes one from where it was; in a hand, the hand empties; anything else is kept
### apps/web/tests/editing/effectGrammar.test.ts
- round trip: modifier → sentence → text → modifier: ${label}
- every built-in effect reads and compiles back to the same rules
- groups are said once: resistance to every type, disadvantage on every check
- readRule: partial text offers what can come next
- readRule: wrong words are an error, extra words too
- readRule ignores case and punctuation
- checkRule finds blanks that are missing or out of range
- compile notes what the engine can't do instead of dropping it silently
- 'when you take damage, your defense increases' makes a stacking effect of its own
- idsUnder lists every blank under a choice (cleared when it changes)
- lifecycles: sentences and back
- lifecycles: rounds said once, other rules at most once
- sentencesOf gives one sentence per rule (or group)
- how long, as sentences: 'It lasts 3 minutes.', 'It is permanent.', 'It is instant.' read, render and compile (E6-6)
- rules name other effects: 'it gains the Burning effect'
- a speed change reads with its units
- an aura whose effect lasts its own duration after they leave says so (E6-6)
### apps/web/tests/editing/script.test.ts
- reading and assigning properties, by name or by index
- compound assignment and arithmetic follow precedence
- health: a loss comes off temporary first; .current sets exactly
- .each reads a list and writes to every item
- IF / THEN / ELSE, one line and as blocks
- a ternary's branches can assign
- WITH … AS names a thing; WITH alone makes its properties bare names
- WITH coll.each AS X runs its block once per item
- tags: add, has, remove, count
- collections: count, find, missing names are errors
- game.vars: anything can be set; unset reads as null, and += starts from 0
- comments and keywords in any case
- only what's exposed is reachable: no JavaScript escape hatches
- errors carry the line number; checkScript catches syntax errors without running
- ON … DO saves a trigger instead of running it
- select() asks once per run and replays the answers
- ask() gets a typed answer, the same one when asked again
### apps/web/tests/editing/scriptFormat.test.ts
- formatting is stable (formatting twice changes nothing) and keeps scripts parseable
- operators get spaces, calls and properties don't
- indentation becomes three spaces per level; comments are kept
### apps/web/tests/engine/actionSearch.test.ts
- action search: every word typed appears in its name, description or source, case aside
### apps/web/tests/engine/actionSentence.test.ts
- an attack reads as a strike, with what a hit leaves
- an area reads as who it hits, the save and the damage
- an effect with no damage says there's no roll
- healing on yourself or others
- a plain melee attack reads in one sentence
- a named effect is said in plain words, once
- a reaction on yourself
- settings that don't apply stay off the card
- bonus and free actions say so
- an effect's own save reads plainly (a spider's bite)
- an area's damage always lands; its effects carry the saves
- a web: an effect with its own save, no attack
- a reaction leads with what sets it off
### apps/web/tests/engine/actionWizard.test.ts
- a new action starts with name, type, who and how it affects them
- the questions branch on the answers
- answers make the action the card describes
- an action opens with the answers it was saved from
- an older action's other bonuses survive being edited
- effects an older action puts on its user as well as its target survive being edited
- defend, heal and aid read on the card
- every question has a short answer line
- no attack on yourself or as a reaction: a ticked attack falls away
- a circle goes on a spot they pick, where they stand, or (not yet) moves with them
- polish: 'How many' starts at 'Up to'; Aid's answer line shows the label
- an area attack can have a save against its damage: kept on saving and opening again, and on the card
- an effect's tuned copy is kept with the action, comes back when it's opened, and the card reads it
### apps/web/tests/engine/domainPackage.test.ts
- the app reaches the domain package (@tew/domain)
### apps/web/tests/engine/effectCopy.test.ts
- what a copy may change: name, rounds, its save DCs, and the numbers in its rules (labelled by their rule)
- mild, severe and fatal Poisoned from one catalog effect; the catalog's own is untouched
- locked parts can't change: which save, damage types, what kind of rule; bad values are refused
- retune: the server keeps only the tunable parts of a copy a form sent
- an effect as a hazard keeps it (put on) tunes the same as the catalog's
### apps/web/tests/engine/effectSearch.test.ts
- the effect search looks at the name, what it does and the description
### apps/web/tests/engine/hazardWizard.test.ts
- a hazard opens with its answers and saves back the same settings
- the questions branch: presets for a new one; how long it's active only when dormant; whom it catches unless it acts once
- presets fill in the answers, and the settings later questions ask about
- the card and the answer lines in plain words
- part 2: what it does, who sees and hears it, how long, to settings and back
### apps/web/tests/engine/looks.test.ts
- each damage type has an area look; the physical ones (and none) fall back to fog
### apps/web/tests/engine/nearbySounds.test.ts
- a placed sound is loudest at its centre and silent beyond its reach
### apps/web/tests/engine/purity.test.ts
- rule modules never reach the database
- import cycles don't grow (2 today: game/storyRules, and the play folder's round modules)
- lib/db/* storage modules never import the migrations (they run at start-up, after every module has loaded)
### apps/web/tests/engine/rules.test.ts
- allegiance defaults: characters with the party, creatures hostile
- relations between sides
- targeting descriptions and how many to pick
- attribute modifiers, point buy and skills
- damage takes temporary health first; negative damage heals
- advantage and disadvantage: one of each cancels out
- settled: becomes (highest, if higher), then caps (lowest), then factors
- roll tweaks: rerolls, minimums, critical range, immunity
### apps/web/tests/engine/walkHold.test.ts
- the page says a token moved before its walk came in: it's held where it was, then follows the walk
- no walk comes (a GM drag, a teleport): the hold lets go after a moment
- a token moving while its walk plays isn't held
- a walk ended before the page caught up: the token stays at the end, until the page says so
### apps/web/tests/engine/wallSnap.test.ts
- an end near another piece's end joins it
- an end near a line lands on it (a wall meeting another squarely)
- an end lines up with ends nearby on x or y, and with the new wall's own start
- far from everything, the point stays put
### apps/web/tests/round/areas.test.ts
- an area attack: everyone caught saves, success halves, the attacker and those outside are spared
- a save that negates leaves nothing; a wall shelters whoever is behind it
- an area for enemies only spares friends; 'up to N' takes the nearest to the aim
- cones go from the actor towards the aim
- an area that stays on the map is handed back as a lasting area
- lasting areas catch whoever is in them at the end of the round
- 'as they come into it' areas catch someone walking in, once a round
- a lasting area's effects land on those who fail its save
- a player's character rolls their own hazard save: the round waits for it, then uses it
- 'stays in it' areas: their effects last only while inside (off as they leave); 'leaves it' areas catch whoever leaves
- a lingering area: staying in it builds the harm (+1 a round); after leaving it still lands, less each round (−2), until gone
- fire reaching a flammable area sets it alight: a fire area attack landing on it, or a fire area touching it
- fire at someone (a lit arrow) lights what they stand in, hit or plain miss; a natural 1 goes astray, lighting one in range half the time
- aimed at a spot, not someone: no one is hit, fire there lights what's flammable; a natural 1 goes astray
- cold landing on deep water freezes it; fire landing on ice thaws it (an area, or a bolt at someone standing in it)
- an area with no damage of its own (a smoke bomb) hurts no one: not the user's weapon damage
- an area attack's effects hang off its damage save: half lands them without their own save, a save that stops the damage stops them (the poisoned dagger shape)
### apps/web/tests/round/assist.test.ts
- Assist gives the one helped advantage on their next attack, then it's spent
- help not used this round carries on
- help from before the round counts on their first attack
- help goes to their next d20 roll whatever it is: here Dodge's check (only once)
- unhelped, the same check fails
- a player's own save mid-round, once helped: they're asked to roll it with advantage, and the help is spent on it
- a Search done in the round is noted for its roll after the round, from where they stood, helped if they were by then
### apps/web/tests/round/attacks.test.ts
- a melee attack in reach hits when the roll beats defense, at the second it finishes
- a roll under defense misses
- an attack on someone not on the map fails: no target
- criticals always hit and double the damage, unless the target is immune to them
- a fumble misses even when the total would hit
- dropping someone to 0 puts them down, and the down stop acting
- attacking someone already down fails
- being hit interrupts an action under way, but blows in the same second both land
- an attack out of reach makes them close in first, then strike
- a ranged weapon strikes from where they stand, drawn as a projectile
- walls block reach
- resistance halves, vulnerability doubles, immunity ignores typed damage
- statuses land on the target on a hit, and on the user hit or miss
- a health boost heals at once (up to full) and doesn't linger
- an ability without damage takes effect on a target in range, and fails out of range
- one roll against every enemy in range for an 'all enemies' action; friends and the far-off are spared
- dice thrown with the plan are spent on the attack
- the same seed resolves a round the same way (so the GM's calls replay identically)
### apps/web/tests/round/chaseSlices.test.ts
- back-to-back 1-second slices of a chase are one continuous chase
- two seconds of chase stop after two seconds
### apps/web/tests/round/dash.test.ts
- a Dash covers twice the ground of a walk in the same seconds
### apps/web/tests/round/effects.test.ts
- damage over time ticks at the end of the round, a round comes off, then the save
- a permanent effect doesn't count down; its save to shake it off still rolls (E6-3)
- a successful save at the end of the round ends it
- the last round wears off without a save
- a player's save to end an effect waits for their roll
- one successful save always shakes an effect off
- tickEffectInstances: healing over time stops at full health
- tickEffectInstances: resistance cuts periodic damage, and 0 health is down
- tickEffectInstances: a save against damage over time leaves its share
- hurt by damage over time, effects that end when hurt end
- a hit puts an action's effects on the target; a save as it lands can negate it
- an effect put on mid-round counts straight away: Stunned stops the rest of their round
- invisibility ends when they attack
- attacking unseen gives advantage; attacking someone you can't see, disadvantage
- in the dark, only darkvision sees
- concentration: a second concentration effect ends the first
- concentration: a caster hurt makes a Fortitude save, and loses it on a failure
- shake off: spending the action rolls the save against effects that allow it
- extra damage on hits from an effect is added and labelled
- temporary health and strain from an effect come back with the round
- an aura gives its effect to those within it, but not through a wall
- leaving an aura whose rule says 'runs': its effect stays, counting down its own rounds; 'ends': it comes off (E6-5c)
- an aura's effect remembers what its rule does as they leave (E6-5b)
### apps/web/tests/round/follow.test.ts
- follow keeps the gap: only as far as the one followed moves
- when the one followed stops, so does the follower; it doesn't close in
- follow goes the shortest way toward them, around a wall, not the way they went
- a follower of a follower keeps up
### apps/web/tests/round/hide.test.ts
- standing still behind a wall, an enemy who comes into view doesn't give them away
- moving into an enemy's view gives them away
- moving where no enemy can see (behind a wall) keeps them hidden
- an enemy right next to them gives them away
- attacking from hiding (from afar) gives them away once it's done; until then they're hidden
- Hide in a round: out of every enemy's sight as it's done, they're hidden (Stealth after the round); in sight, it fails
- fog in a round: someone in it further than 15 ft can't be seen (disadvantage); smoke a trap lets out counts from the second it goes off
### apps/web/tests/round/interact.test.ts
- interacting with a door is noted, to open it after the round, with a story line
- a 1 s Interact is done before a 2 s attack can interrupt it
- working a lever is noted, to fire its trigger after the round, with a story line
### apps/web/tests/round/levelLinks.test.ts
- coming onto a level link stops the mover there and notes where they came from; their actions still happen
- starting on a level link, or not moving onto one, doesn't stop anyone
### apps/web/tests/round/movement.test.ts
- a planned move walks its route a square a second at 30 ft
- a straight walk across open ground stays on the straight line
- a move round a wall follows the walkable route
- someone standing in the way: the planned move stops short there, said once
- a move that stops short costs no time: the action after it still happens
- a body on the ground is stepped over, not a blocker
- two left in one spot: the round stops for the GM's call, which then holds
- an effect that stops movement keeps them in place
- pursue closes to 5 ft of the target and stops there
- pursue stops early once the next planned action is in range, which then happens straight away
- pursuit after a body that's down ends the chase
- evade keeps away from the pursuer
- a timed evade ends after its seconds, and moves planned after it are skipped
- gridless maps move smoothly along a straight line
- walking into someone standing in the way: they go on until they touch, and the move ends there (said once)
### apps/web/tests/round/reactions.test.ts
- Dodge declared first: attacks against them have disadvantage
- Dodge needs DC 12: a slow dodge does nothing
- Dodge after a move only works from its second: an attack during the move isn't dodged
- an effect stopping reactions stops a planned Dodge
- a stopped kind of step doesn't happen
- a hypnotized creature can't attack whoever hypnotized it
- 'when hit' triggers hurt the attacker; melee-only ones ignore ranged hits
- a trigger's damage allows a save for half
- 'when you hit' triggers fire on the target
- a reaction trigger fires once a round: the first attack sets it off, the second doesn't
- a planned reaction (Dodge) spends the reaction, so reaction triggers don't fire
- Shield-style ability planned as the round's reaction: an effect with a 'would hit' trigger raises defense in time
- a 'would hit' reroll makes the attacker take the lower roll
- refit: the new gear is worn when it finishes and kept after the round
- a Dodge that counts is said: in the GM's log, and in both players' stories
### apps/web/tests/round/story.test.ts
- severity words by share of full health
- the attacker's story has no numbers: how bad it looked, not how much
- whoever took the hit learns how much
- nothing about anyone they didn't deal with
- a player's story across their tokens comes in time order
- the GM's story tells everything with exact damage
### apps/web/tests/round/traps.test.ts
- walking into a trap mid-round springs it in that second
- once means once: the second creature through walks over a spent trap
- who it's for: a party-only trap lets the GM's creatures through
- a save for half; its effects hang off the damage: half lands them (no saves of their own), a save that stops it stops them
- a trap with no damage save (or no damage): each effect stands alone, rolling its own save as it lands (Enervate)
- a player's character rolls their own save against a trap: the round waits for it
- traps that catch whoever starts or ends the round in them
- a trap's damage can put someone down
- a trap that stops the mover ends their movement for the round; their actions still happen
- round stories: whoever set it off learns how bad (and their own damage); the GM gets it all
- one d20 per interaction: a trap's two effects with saves of different kinds share one throw; the player is asked once
- one d20 per interaction for the GM's creatures too: rolled once, each save its own modifier
- a dormant hazard springs in a round like the trap it was: damage, stopped, once per creature; it goes back to its hazard (negative id)
### apps/web/tests/round/triggers.test.ts
- crossing a trigger mid-round notes it, the second it happens, for the GM
- 'stop them' stops the mover at once; their actions still happen
- who it's for, how often, and starting or ending the round in one
### apps/web/tests/round/use.test.ts
- an item's action done in the round is reported, to use up a consumable after
- an interrupted one isn't
### apps/web/tests/round/wait.test.ts
- Wait: a second each, as many as fit; it uses no action, movement, bonus action or reaction
- Wait: nothing happens while waiting (not even interrupted), and the attack after it lands later
### apps/web/tests/services/actions.test.ts
- actions are kept by grantor: added, saved, listed by name and removed
### apps/web/tests/services/calendar.test.ts
- advancing a round at a time adds up exactly (ten 0.1-minute rounds are one minute)
- advance returns the new time, and never goes below 0
- later is when something lasting that long from now ends, without moving the clock
### apps/web/tests/services/campaignCharacterScreens.test.ts
- the campaign's characters: what differs from the creature it's based on is its own; it can be based on another
- a run's characters say what they are; a field changed in the run goes back to the campaign's
### apps/web/tests/services/campaignCharacters.test.ts
- each run gets its own copy of the campaign's characters; what happens to one in a run stays there
- updating a run to a new campaign version: new characters come in, the run's changes stay, a dropped one stays as it was
### apps/web/tests/services/campaignVersions.test.ts
- a run plays a published version of its campaign: campaign and world changes reach it only when its GM updates
### apps/web/tests/services/catalogueWorlds.test.ts
- a GM starts a world of their own, alone; its catalogue starts empty and keeps to itself
- a world's locations keep to themselves: listing, opening and parents
- a campaign adds to its world's catalogue: it sees the world's, can't change them, and the world doesn't see its own
- what a world item grants (actions, effects while equipped) isn't changed from a campaign; a campaign's own item's is
- a campaign adds professions and locations; a world profession (its ranks, what they grant) and location stay the world's
### apps/web/tests/services/characters.test.ts
- a player's characters, the party and who holds a rank are read from the characters
- health is rolled from the formula the first time, then kept; saved as whole numbers
- a container fills stacks with room first, then free slots; can't hold itself; takeCarried draws from whichever has it
### apps/web/tests/services/creatures.test.ts
- creatures are added, saved and listed by name
### apps/web/tests/services/effects.test.ts
- effects are added, saved and removed
- a built-in keeps its rules and key; its lifecycle is the GM's; it can't be deleted
- a new effect can't claim a built-in's key
### apps/web/tests/services/gameSessions.test.ts
- a session opens at the campaign's game time and the wall clock, and begins and ends then
- present: checked in within the window, not counting anyone kept out
- log: lines go to the running session at the game time; with none running, nowhere
### apps/web/tests/services/hazards.test.ts
- a hazard's effects end when it's deactivated, removed or has run out (as the next one is made); found only if hidden; scripted ones listed
- someone no longer exposed to anything isn't kept
### apps/web/tests/services/items.test.ts
- items are added, saved and listed by name
### apps/web/tests/services/mapThings.test.ts
- a light reaches at least half a cell
- a VFX's intensity is 0..1; one over the whole map doesn't move; switching keeps its intensity
- a ping shows for a few seconds; pings and things to draw are kept a minute
### apps/web/tests/services/mapVersions.test.ts
- maps are versioned: play and the Campaign area keep the published map, with the run's state over it, until the GM updates
### apps/web/tests/services/maps.test.ts
- a location's parent must exist and can't be itself or inside it
- the GM looks at the level they chose, else where the party is
### apps/web/tests/services/playerCharacters.test.ts
- a player's character takes what it gained in a run with it: leaving folds it back; the next run starts from it
- back in a run it was in before, a player's character has the same row there, starting from what it has now
### apps/web/tests/services/professions.test.ts
- rank chains: starting ranks, the chain up to a rank, the ranks after one
### apps/web/tests/services/runClock.test.ts
- two runs of a campaign keep their own clock, timers, variables, script triggers and sessions
### apps/web/tests/services/runEncounters.test.ts
- an encounter has its own id and its run: two runs can fight on the same level
- lingering harm is on the token it hurts, and goes with it to another level
- a character's ranks come from its own row in its run
### apps/web/tests/services/runParty.test.ts
- two runs keep their own characters and party; journals travel with their character and say where they were written
### apps/web/tests/services/runScope.test.ts
- a run's scope comes from its address, checked against storage; a bound one is checked again
### apps/web/tests/services/runState.test.ts
- a door, a light, an effect, a secret and a trigger: the map's state is how a run starts, play's is the run's
- hazards: play changes and removes its own copy of an authored one, and the areas it makes are its own
### apps/web/tests/services/runTableState.test.ts
- the table's state names its run: one run's hiding, strain, exposure and pings aren't another's
- where the party starts is part of the world's map
### apps/web/tests/services/runTokens.test.ts
- the editor places where runs start; each run's tokens are its own from there
### apps/web/tests/services/scriptState.test.ts
- the service stamps the campaign's game time: when a trigger was made, and when it went off
### apps/web/tests/services/story.test.ts
- revealing a discovery: journals at the game time, found once, the objective it grants made known, its script returned
- whom an objective is for: its characters, or the whole party
- settling: success reveals the reward discovery to those it's for, then its script, then the reward script, in order
- settling: failure gives the penalty script; reopening gives nothing; no scripts, no steps
### apps/web/tests/services/storyVersions.test.ts
- a campaign's story is versioned; found, status and revealed are the run's
### apps/web/tests/services/structures.test.ts
- a level link doesn't move or split; a line doesn't split at its ends
- a locked door stays shut; locking shuts it; only doors have state; a lock needs a whole number, at least 1
### apps/web/tests/services/tokens.test.ts
- placing a character again on a level moves its one token there; it sees from where it stands
- taking a token to another level leaves the encounter on the one it was on; a move on the level doesn't
- same-named tokens are numbered; who's at 0 health or below is down; an allegiance the GM can't set goes back to by kind
### apps/web/tests/services/triggers.test.ts
- a trigger remembers whom it fired for once each; re-arming forgets them; it's named Trigger unless named
### apps/web/tests/services/users.test.ts
- first start makes the admin GM, once
- signing in gives a login until signed out; a wrong password gives nothing
- a GM invites a player (signing in with their name, password to change); players can't manage users
- players: the users with the player role (not the admin GM), by name
### apps/web/tests/services/worldVersions.test.ts
- a campaign is built on a published version of its world: later world edits reach it only when its GM updates
- professions and ranks are versioned too: how they advance, what they grant, their actions
### apps/web/tests/services/worlds.test.ts
- today's data is World 1 › Campaign 1 › Run 1, the first GM's: only they see it on their dashboard
- a run's world and campaign come from storage
### packages/domain/tests/catalog.test.ts
- catalogue: an item, a creature and an action parse; a wrong slot, hand count or grantor doesn't
### packages/domain/tests/effects.test.ts
- effects: an effect gives its whole lifecycle (nothing filled in); modifiers by kind; an effect on a creature
### packages/domain/tests/hazards.test.ts
- hazards: defaults filled in; a hazard's place is one value; its state in a campaign apart; a trigger and its outcomes
### packages/domain/tests/ids.test.ts
- ids: positive whole numbers, each its own kind
### packages/domain/tests/maps.test.ts
- maps: a world's places and maps, with each campaign's state of them kept apart
### packages/domain/tests/ownership.test.ts
- ownership: a world, a campaign in it, a story in that; an owner is one or the other
### packages/domain/tests/plans.test.ts
- round plans: steps (a move, an action with what it needs), a plan, an improvisation
### packages/domain/tests/sessions.test.ts
- sessions and rolls: a game night, a roll request and what it's for, the round in progress
### packages/domain/tests/story.test.ts
- story: a discovery (found with one thing, or none), an objective, an ON trigger, a timer
### packages/domain/tests/tokens.test.ts
- individuals and tokens: a creature placed in the world and its state in a campaign; a player's character; one token per individual
### packages/domain/tests/users.test.ts
- a user: any set of roles, each once; booleans for flags
### packages/engine/tests/containers.test.ts
- items top up stacks with room first, then take free slots; what doesn't fit is left
- several of a name are numbered in order; a lone one keeps its name
- unequipped: items in a slot before and in none now (moved between slots doesn't count) (E6-5)
### packages/engine/tests/dash.test.ts
- a Dash is timed at running speed
- a Dash takes the round's action: no other action with it, either way round
### packages/engine/tests/dice.test.ts
- diceRange: dice, modifiers, negatives and plain numbers
- sumDice joins formulas and adds ranges
- rollDice: flat numbers and mixed terms
- rollDice rejects things that aren't formulas
- usingDice spends thrown dice first, in order
- usingDice: a die that doesn't fit the sides ends the thrown sequence
- usingDice restores the outer sequence afterwards
- withSeed makes random dice repeatable
- thrown dice win over the seed, and the seed picks up after them
### packages/engine/tests/effects.test.ts
- resistances: immune wins, resistant and vulnerable cancel
- restrictions: forbids by step kind, autofail saves, sparing the source
- extras: dealing on their hits, taking from the one who put it on
- senses: best darkvision under the lowest cap, shortest blindness
- invisibility: who sees whom, and what it does to attack rolls
- savePct: set percentage, else half or nothing
- reapplying: refresh starts its rounds over
- reapplying: ignore leaves it be; stack adds up to the limit, then renews the oldest
- reapplying leaves an aura's copy alone
- lingers: an instant heal doesn't stay; anything ongoing does
- rollChanges turns modifiers into status pieces
- descriptions read like the handbook
- durations (E6): rounds as written, clock units in 6 s rounds rounded up; instant 0, permanent null; in words
- putting a stacking effect on again past its limit replaces the one with fewest rounds left; a permanent one has the most (E6-3)
- passing time past what's ticked comes off every countdown at once: what runs out wears off; permanent and aura ones stay (E6-3)
- a save that halves an effect halves it in rounds, rounded down, at least 1; instant and permanent stay (E6-3)
- what's left as someone leaves an aura or area: 'runs' keeps it with its own duration (permanent stays); 'ends', no answer or instant: nothing (E6-5c)
### packages/engine/tests/engine.test.ts
- the engine's rules run on their own (no app, no database)
### packages/engine/tests/fighter.test.ts
- a fighter's defense and damage come from its attributes and the gear it's given, without the database
### packages/engine/tests/geometry.test.ts
- crosses: proper crossings, touching ends, and misses
- reachableSquares: 8-way steps, diagonals cost one
- reachableSquares: a wall makes you walk round it
- squareRoute finds the shortest allowed route, or null
- pointToSegment distances
- clearPath keeps the token's body off walls, but lets it step away from one
- shortestPath goes round a wall's end
- visibility: a wall hides what's behind it
- which structures block sight versus movement
- areas: circle around the aim, cone and line from the actor
- caughtBy: walls between the area's start and a creature shelter it
- areaPolygon and descriptions
- map effects as hazards: fog's oval (or the whole map), fire's circle as a burning area, and where fire spreads
- an area's reach is its farthest point: a rectangle's corner, not half its longest side (drawn as a circle before)
### packages/engine/tests/hazards.test.ts
- an area as it was is an always-active hazard: active until it ends or is switched off
- a spike pit: dormant, set off by coming in, an instant, once per creature; re-armed
- a collapsing floor: once; spent once it has gone off, gone from the map, never re-armed
- a gas trap: set off by a map trigger (no one in it) or stepping in, then a cloud for 10 rounds; its hiss heard while hidden
- a ward: for the party's enemies only, never seen by players
- triggered until switched off: stays active once set off
### packages/engine/tests/hiding.test.ts
- blind spots: the reachable cells no known watcher would see
### packages/engine/tests/interactables.test.ts
- interactable triggers within reach, for whom and as often as they allow
- players get a trigger without what it does or whom it has fired for
### packages/engine/tests/levelLinks.test.ts
- a token stands in a link when its centre is in the cells it covers
- only a step coming into a link enters it
- arrival is on the link leading back, else the same spot
### packages/engine/tests/roundPlan.test.ts
- moving at walking speed: 5 ft a second (30 ft a round)
- actions take their default seconds; gear actions their own
- timeline lays steps end to end
- a chase with no seconds set runs the rest of the round
- stepKind sorts movement, actions, bonus actions and reactions
- a bonus gear action takes the bonus action; free ones only take time
- cannotAdd: one action, bonus action and reaction a round
- cannotAdd: targeted actions need a target (or an aim, or 'all')
- cannotAdd: everything must fit the six seconds
- unavailable greys out buttons with a reason
- planEnd is the last move's square
- afterRefits swaps slots and empties the other hand for two-handed items
### packages/engine/tests/speed.test.ts
- old plain numbers are feet per round: 30 is 5 ft/s, 60 is 10 ft/s
- any distance over any time comes out in feet per second
- converting and showing speeds
- a speed change in its own units, in feet per round (unsaid: ft per round)
### packages/engine/tests/standing.test.ts
- follow: toward them, no further than they went, never onto them
- follow goes around a wall by the shortest way
- pursue: all the way to next to them
- evade: as far away as the distance they went allows
- gridless follow keeps to the distance they went
- along a route: the square (or point) so far along, a route cut short, and the time at each point
### packages/engine/tests/traps.test.ts
- inside a circle, a rectangle, or standing on a tripwire
- coming in: stepping onto it, passing through a small one, crossing a tripwire; starting inside doesn't count
- who it's for, and how often
- a step springs the traps it comes into that spring on entering
- standing in one at the start of a round, or at the end of a move
- descriptions in feet
- distance to a trap's edge
### packages/services/src/contracts/calendar.ts
- ${name}: the clock keeps what it's set to, and never goes below 0
- ${name}: timers come back by name, with the campaign; saving replaces them all
### packages/services/src/contracts/catalog.ts
- ${name}: an item is saved and read back as written, then updated
- ${name}: what only some kinds of item have stays as written (armour's defense, a stack's size, a container's slots)
- ${name}: items are listed by name
- ${name}: a creature is saved and read back as written (attributes, equipment, speeds), then updated
- ${name}: creatures are listed by name
- ${name}: a profession and its ranks are saved, listed by name, and updated (a rank keeps its profession)
- ${name}: ranks lead on to others; a rank can't lead to itself; links can be removed
- ${name}: moving a rank takes the ranks it leads to with it, and refuses to put it after itself or a later rank
- ${name}: deleting a rank joins the ranks before and after it; a profession goes only once its ranks have
- ${name}: a rank's modifiers are kept in the order added, and removed one by one
- ${name}: a rank's starting items, by name; granting twice keeps one; revoking removes it
- ${name}: an action is saved under who grants it and read back as written, then updated (its grantor stays)
- ${name}: an action's effects keep their own copy of the effect exactly (its lifecycle and modifiers)
- ${name}: each grantor sees only its own actions, by name; removing takes one away
- ${name}: an effect is saved and read back as written (rules, duration, lifecycle), then updated
- ${name}: effects are listed by name, and removed
### packages/services/src/contracts/characters.ts
- ${name}: a character comes back as written, by name, in the world, started from a creature
- ${name}: a character's player, rank and party are kept; a character goes
- ${name}: a character's health, attributes and tags are kept
- ${name}: stacks in a character's containers come back in order; topped up, taken from, gone when empty
### packages/services/src/contracts/gameSessions.ts
- ${name}: sessions are numbered as opened, listed most recent first; the open one is the one not ended
- ${name}: beginning closes the lobby, and beginning again keeps the first time
- ${name}: members are set, changed and cleared per player
- ${name}: presence keeps each player's latest check-in
- ${name}: the log keeps its lines in order, each with its game time
### packages/services/src/contracts/hazards.ts
- ${name}: hazards come back as written, on their level, in order, until they run out
- ${name}: a hazard is saved and removed
- ${name}: who's exposed on a level is kept, per level; levels with someone exposed are listed
### packages/services/src/contracts/journal.ts
- ${name}: an entry is written once per discovery or objective, newest first, with the campaign
- ${name}: entries written at the same game time come newest first; another character's journal is their own
- ${name}: the player's notes are saved on an entry
- ${name}: who a discovery has been revealed to
### packages/services/src/contracts/mapThings.ts
- ${name}: lights come back as placed, in order, switched on and named
- ${name}: a light is saved, renamed, switched and removed
- ${name}: VFX come back as placed, switched on and named; they move, change and go
- ${name}: notes come back as placed; their text and size change; they go
- ${name}: controls come back as added, with no script at first; a script is kept; they go
- ${name}: pings and things to draw come back newer than an id and after a time, and are forgotten before one
### packages/services/src/contracts/maps.ts
- ${name}: locations come back as saved, parents before their children, with the world
- ${name}: a location always has a level; new ones go on top; settings and hidden layers are kept
- ${name}: where the party starts, and the level the GM chose, are kept and cleared
### packages/services/src/contracts/scriptState.ts
- ${name}: variables are replaced as a whole; numbers, text and flags come back as saved; null removes one
- ${name}: a trigger waits as left, not held, never fired; listed oldest first
- ${name}: a check records whether it held and what it saw; firing keeps when it last went off
- ${name}: a failed trigger stops watching but is kept with why; deleting removes it
### packages/services/src/contracts/story.ts
- ${name}: a discovery is saved, read back as written, updated, found, and deleted
- ${name}: discoveries and objectives are listed by title
- ${name}: links are seen from both discoveries; replacing them replaces both sides; deleting one removes its links
- ${name}: an objective is saved with whom it's for, starts open, and its status and being known change on their own
- ${name}: deleting removes what points at it: a reward discovery from its objective, an objective from its discovery
### packages/services/src/contracts/structures.ts
- ${name}: structures come back as drawn, in the order added; doors start shut and unlocked
- ${name}: ends move, structures go one at a time or a whole level at once
- ${name}: a split line ends at the point and a like piece runs on to the old end
- ${name}: a door's state and lock are kept
- ${name}: tiles come back as placed, with their picture; they move and go
### packages/services/src/contracts/tokens.ts
- ${name}: tokens come back on their level, in the order placed, named for who they are
- ${name}: a token moves, to another level too, and goes
### packages/services/src/contracts/triggers.ts
- ${name}: a placed trigger comes back with its defaults, then as saved
- ${name}: whom it fired for and whether it's found are kept; triggers go
### packages/services/src/contracts/users.ts
- ${name}: the admin GM signs in with their password; non-GMs must change theirs first
- ${name}: users are listed by name, found by id, and renaming changes their username
- ${name}: the admin is never renamed or deleted here
- ${name}: logins: a token signs a user in until it's ended; deleting a user ends theirs
- ${name}: any set of roles is kept: a second GM, a GM who also plays, someone with none yet
### packages/services/tests/access.test.ts
- a GM authors only their own worlds, and sees only those as GM
- a GM runs only their own campaigns, in their own worlds
- players play where their character is; a GM with the player role too; GM alone doesn't imply player
- roles: GMs see users and grant gm and player; only an admin revokes gm, never their own
- admins: only an admin grants the admin role, up to three admins in all
### packages/services/tests/scope.test.ts
- today's world and campaign pass; any other is refused
# Server actions

### apps/web/app/(app)/_catalogue/bestiary/new/actions.ts
- submitCreature(id: number | null, formData: FormData) — Creates the creature when id is null, otherwise updates it.
### apps/web/app/(app)/_catalogue/effects/actions.ts
- submitEffect(id: number | null, formData: FormData) — Creates (id null) or saves a catalog effect from its form: its rules and its lifecycle arrive as the builders' filled blanks (JSON), each checked against the grammar and compiled to what the engine reads. A rule the engine can't run yet isn't saved (the builder says so as it's written). A built-in's rules stay; its lifecycle is the GM's.
- deleteEffect(id: number) 
### apps/web/app/(app)/_catalogue/items/new/actions.ts
- submitItem(id: number | null, formData: FormData) — Creates the item when id is null, otherwise updates it.
### apps/web/app/(app)/_catalogue/locations/actions.ts
- submitLocation(id: number | null, formData: FormData) 
- toggleLayer(locationId: number, levelId: number, layer: MapLayer, visible: boolean) 
- submitLevel(locationId: number, currentLevelId: number, formData: FormData) — Adds a named level above or below the current one.
- deleteLevel(locationId: number, levelId: number) 
- submitBackground(locationId: number, levelId: number, formData: FormData) 
- submitMapImage(locationId: number, levelId: number, formData: FormData) 
- submitGrid(locationId: number, levelId: number, formData: FormData) 
- submitTemplateColors(locationId: number, levelId: number, formData: FormData) 
- uploadTileAsset(locationId: number, formData: FormData) — Uploads an image into the asset library as a tile.
- addTileAsset(locationId: number, formData: FormData) — Adds the tile from the ImagePicker fields (upload, or an already generated image) and returns its asset id.
- placeTile(   locationId: number,   levelId: number,   tile: { assetId: number; col: number) — Places an asset over a rectangle of grid cells on a level.
- moveTileTo(locationId: number, tileId: number, col: number, row: number) 
- removeTile(locationId: number, tileId: number) 
- placeStructure(   locationId: number,   levelId: number,   piece: { kind: StructureKind; x1: nu) 
- removeStructure(locationId: number, id: number) 
- moveStructureEnds(locationId: number, id: number, e: { x1: number; y1: number; x2: number; y2: num) — A line's new ends (to 1/20 of a cell), e.g. a wall stretched along itself.
- breakStructure(locationId: number, id: number, at: { x: number; y: number }) — Breaks a line in two at a point on it (to 1/20 of a cell).
- removeAllStructures(locationId: number, levelId: number) 
- changeFigureHeight(locationId: number, levelId: number, cells: number) — Portrait maps: how many grid cells tall a 1.8 m figure stands (sizes side-on tokens to the art).
- placeCharacterTokenAt(locationId: number, levelId: number, characterId: number, col: number, row: numb) — GM's placement of a character's token (moving it here if it's already on a map).
- placeCreatureToken(locationId: number, levelId: number, creatureId: number, col: number, row: numbe) — GM's initial placement of a creature token in a grid cell.
- removeToken(locationId: number, id: number) 
- moveTokenTo(locationId: number, id: number, col: number, row: number) 
- submitAmbientSound(locationId: number, levelId: number, formData: FormData) 
- removeAmbientSound(locationId: number, soundId: number) 
- uploadAudioAsset(locationId: number, formData: FormData) — Uploads an audio file into the media library (audio · ambient).
- addClipToSound(locationId: number, soundId: number, assetId: number, mode: ClipMode) — Adds an audio asset from the media library to a sound's playlist.
- changeClipMode(locationId: number, clipId: number, mode: ClipMode) 
- removeAmbientClip(locationId: number, clipId: number) 
- placePositionalSound(locationId: number, levelId: number, assetId: number, x: number, y: number, radi) 
- placeVfx(   locationId: number,   levelId: number,   e: { kind: VfxKind; x: number | null) — Adds an effect: to the whole map (no area) or over the w × h cells from (x, y).
- renameThing(locationId: number, table: "light_sources" | "map_vfx" | "map_structures", id: n) — Renames a light, effect or door (scripts refer to them by name).
- switchThing(locationId: number, table: "light_sources" | "map_vfx", id: number, on: boolean) — Switches a light or effect on or off.
- moveVfxTo(locationId: number, id: number, x: number, y: number) — Moves a placed effect so its area's top-left is at (x, y).
- changeVfxIntensity(locationId: number, id: number, intensity: number) 
- removeVfx(locationId: number, id: number) 
- changePositionalLoop(locationId: number, id: number, loop: boolean) 
- movePositionalSoundTo(locationId: number, id: number, x: number, y: number) 
- changePositionalRadius(locationId: number, id: number, radius: number) 
- removePositionalSound(locationId: number, id: number) 
- changeSoundVolume(locationId: number, kind: "ambient" | "positional", id: number, volume: number) 
- setWallsHidden(locationId: number, levelId: number, hide: boolean) — The GM hides or shows wall lines on their own view; walls keep working either way.
- changeIllumination(locationId: number, levelId: number, illumination: number) 
- placeLight(   locationId: number,   levelId: number,   light: { kind: LightKind; x: number;) 
- removeLight(locationId: number, id: number) 
- lockDoor(locationId: number, id: number, locked: boolean) 
- changeLockDc(locationId: number, id: number, dc: number) 
- toggleDoor(locationId: number, id: number, open: boolean) 
- placeNote(locationId: number, levelId: number, x: number, y: number, text: string) 
- editNote(locationId: number, id: number, text: string) 
- removeNote(locationId: number, id: number) 
- changeNoteSize(locationId: number, id: number, w: number, h: number) 
- submitControl(locationId: number, levelId: number, formData: FormData) 
- changeControlScript(locationId: number, id: number, script: string) — Saves a button's script; returns the syntax error instead of saving if it doesn't parse.
- runControl(locationId: number, id: number, answers: ScriptAnswers = []) — Runs a button's script (a GM clicked it on the map).
- removeControl(locationId: number, id: number) 
- setPartyStart(locationId: number, levelId: number, a: { x: number; y: number; w: number; h: nu) — Marks the area on this level where the party's tokens start the campaign (replaces any earlier one).
- removePartyStart(locationId: number) 
- placeInStartArea(locationId: number, characterId: number, col: number, row: number) — First session: the GM places a player's character inside the party's start area.
- placeSecret(locationId: number, levelId: number, s: { x: number; y: number; name: string; te) — GM places a hidden thing on the map (optionally a story discovery).
- removeSecret(locationId: number, id: number) 
- revealSecret(locationId: number, id: number, revealed: boolean, discoveryId: number | null) — GM reveals (or hides again) a secret; revealing one that's a discovery also reveals the discovery to the party.
- placeArea(locationId: number, levelId: number, drawn: TrapArea) — The GM draws an area on the map (Areas layer): it does nothing until its settings are saved, and lasts until removed.
- setAreaAlight(locationId: number, id: number) — The GM sets a flammable area alight (a torch thrown in, a spark): it burns for a few rounds, then it's spent.
- switchArea(locationId: number, id: number, on: boolean) — The GM switches an area on (it catches whoever is in it, as if they'd just come in) or off (it does nothing, and isn't shown).
- removeArea(locationId: number, id: number) — The GM removes an area (its look with it).
- saveHazardAnswers(locationId: number, id: number, patchJson: string) — The hazard interview's answers (how it's set off, whom it catches, a preset's settings) saved onto the hazard; the rest of it is kept. Every field is checked: only these, of these kinds.
- rearmHazard(locationId: number, id: number) — The GM re-arms a dormant hazard: it forgets whom it has sprung on and waits again (a spent "once" one doesn't).
- placeTrigger(locationId: number, levelId: number, area: TrapArea) — GM places a map trigger (what it does is set on it afterwards).
- removeTrigger(locationId: number, id: number) 
- saveTriggerSettings(locationId: number, id: number, formData: FormData) — GM saves what a map trigger does: when it fires, for whom, how often, and its outcomes.
- rearmTrigger(locationId: number, id: number) — GM re-arms a map trigger: it forgets whom it has fired for.
- shareAmbient(levelId: number, play: { soundId: number; clipId?: number | null; volume: number) — The GM played, stopped or turned an ambient sound up or down: every player's browser on the level follows.
### apps/web/app/(app)/_catalogue/professions/actions.ts
- submitProfession(id: number | null, formData: FormData) — A profession (Law Enforcement): its name and description; a new one gets its starting rank, if named.
- addStartingRank(professionId: number, formData: FormData) — A new starting rank for a profession (one no other rank advances to).
- submitRank(id: number, formData: FormData) — A rank's name and description.
- addAdvancement(fromId: number, formData: FormData) — Links another rank of the same profession, or creates a new one by name, as a next rank after fromId.
- removeAdvancement(fromId: number, toId: number) — Unlinks a next rank that's also reached from another rank (an only route stays: move or remove the rank instead).
- addModifier(professionId: number, formData: FormData) 
- deleteModifier(professionId: number, modifierId: number) 
- addGrantedItem(professionId: number, formData: FormData) 
- removeGrantedItem(professionId: number, itemId: number) 
- moveRankTo(rankId: number, formData: FormData) — Moves a rank: after another rank ("r:ID") or as a starting rank of a profession ("start:ID").
- removeRank(rankId: number) — Removes a rank, then goes to the rank before it (or its profession).
- removeProfession(professionId: number) — Removes a profession with no ranks.
### apps/web/app/(app)/_catalogue/scripts/actions.ts
- submitLibraryScript(id: number | null, formData: FormData) — Saves a library script (checked to parse first).
- removeLibraryScript(id: number) 
### apps/web/app/(app)/campaign/actions.ts
- generateArtwork(   kind: ArtworkKind,   name: string,   description: string ) 
- submitAction(by: ActionGrantor, actionId: number | null, formData: FormData) — Creates the action when actionId is null, otherwise updates it.
- deleteAction(by: ActionGrantor, actionId: number) 
### apps/web/app/(app)/campaign/characters/actions.ts
- submitCharacter(id: number | null, creatureId: number | null, formData: FormData) — Creates the character from creatureId's template when id is null, otherwise updates it.
- removeCharacter(id: number) — Deletes a character (after the GM confirms on its page) and goes back to the list.
- setCharacterHealth(id: number, form: FormData) — The GM sets a character's current / maximum / temporary health, or (restore) puts current back to maximum.
- addContainerItem(characterId: number, containerId: number, form: FormData) — Puts items from the catalogue into one of the character's containers (what doesn't fit is left out).
- removeContainerStack(characterId: number, stackId: number) — Takes one off a stack in a container.
- restoreCampaignValue(bound: RunScope, id: number, field: string) — A run's copy of one of the campaign's characters: one field back to the campaign's value (P5b-7d-2b-3).
### apps/web/app/(app)/campaign/players/actions.ts
- invitePlayer(formData: FormData) — Invites a player: creates their account with a temporary password and emails them how to log in.
- savePlayer(id: number, formData: FormData) 
- removePlayer(id: number) — Removes a player's account; characters they played are kept, with no player.
### apps/web/app/(app)/campaign/standingActions.ts
- saveStandingEffects(owner: { item_id: number } | { creature_id: number }, formData: FormData) — Saves the effects an item gives while equipped, or a creature always has: each its own copy (backlog W), the one it had or the catalog's now; a tuned one sent from the form keeps only what a copy may change (retune).
### apps/web/app/(app)/campaign/story/actions.ts
- submitDiscovery(discoveryIdIn: number | null, formData: FormData) 
- removeDiscovery(discoveryId: number) 
- submitObjective(objectiveId: number | null, formData: FormData) 
- removeObjective(objectiveId: number) 
- checkObjective(objectiveId: number) — Evaluates an objective's success and failure checks against the game state (nothing is changed).
- settleObjective(objectiveId: number, status: ObjectiveStatus) — The GM settles an objective. Succeeding runs the reward script and the party finds the reward discovery; failing runs the penalty script. Returns what happened, for the GM.
### apps/web/app/(app)/character/actions.ts
- saveNotes(entryId: number, notes: string) — A player's own notes on a journal entry (the GM may edit them too).
- createPlayerCharacter(formData: FormData) — A player creates their own character, from the Human creature; it joins the party and they play it.
### apps/web/app/(app)/dashboardActions.ts
- newWorld(formData: FormData) — A GM starts a world (P5b-4a): theirs, alone (no campaign), then goes into it.
### apps/web/app/(app)/lobby/actions.ts
- checkIn() — A player's lobby page checking in, so they show as present.
- waitingSession() — The open session a player could join, if any and they haven't joined it (for the join prompt).
### apps/web/app/(app)/sessions/actions.ts
- runScript(source: string, answers: ScriptAnswers = []) — Runs a console script; `answers` are the GM's choices so far for its select() prompts.
- advanceTime(minutes: number) — Moves game time forward by this many minutes.
- takeRest(kind: "short" | "long") — A rest for everyone: an hour (short) or eight (long) passes, and strain drains (short: 1 point per attribute; long: all but 1).
- removeTrigger(id: number) — Cancels a waiting trigger, or clears one from the list.
- startSession() — Starts a new session (ending the running one) and opens it.
- beginSession(id: number) — The GM begins play: the lobby closes.
- endSession(id: number) — Ends a session; its summary is written from what changed during it.
- setMember(sessionId: number, userId: number, status: "gm" | "removed" | null) — The GM adds an absent player to the session to play for them ("gm"), keeps someone out ("removed"), or undoes it.
- actAs(tokenId: number | null) — In the game, the GM acts as a token (null: back to being the GM): a creature they play, an absent player's character (they play that player), or a present player's (they watch: see what that player sees, do nothing).
- playAs(playerId: number | null) — The GM plays as an absent player they added (everything as them, until they switch back).
### apps/web/app/(app)/world/[world]/campaign/[campaign]/(author)/characters/actions.ts
- submitCampaignCharacter(bound: CampaignScope, id: number | null, formData: FormData) — Saves one of the campaign's characters (new when `id` is null), as an instance of the creature chosen as its base.
### apps/web/app/(app)/world/versionActions.ts
- publishWorldVersion(worldId: number) — Publishes the world as it is now as its next version (P5b-7a; docs/work-areas.md, "Versions and pins").
- updateCampaignPin(campaignId: number, version: number) — Builds the campaign on a published version of its world: all of it (P5b-7a).
- publishCampaignVersion(campaignId: number) — Publishes the campaign's own entries and maps as they are now as its next version (P5b-7c).
- updateRunPin(bound: RunScope, version: number) — Plays the run from a published version of its campaign: all of it (P5b-7c; what the run's state keeps: P5b-8).
### apps/web/app/(play)/play/actions.ts
- pickLock(doorId: number) — A player asks to pick a locked door next to their character: they're prompted to roll sleight of hand against its DC.
- interactDoor(doorId: number) — Interact, out of an encounter: the player opens or closes a door within reach (a locked one has to be picked first).
- interactThing(triggerId: number) — Interact, out of an encounter: the player works a lever, switch or object within reach (an interactable map trigger): it fires now.
- assistNow(targetId: number) — Assist, out of an encounter: the player helps someone on their side within 5 ft whom they can see: advantage on that one's next roll.
- startHide() — Hide, out of an encounter, step one: whether an enemy they can see sees them now, and (if so) the blind spots they could reach with a round's walking. Unseen: they're asked for the Stealth roll straight away.
- hideAt(col: number, row: number) — Hide, out of an encounter, step two (they were seen): they walk to a blind spot they picked, then roll Stealth with disadvantage.
- search() — Search: the player is prompted for an Investigation check (DC 14); success reveals hidden things within 10 ft.
- submitRoll(requestId: number, thrown: number[][]) — The player's dice have landed: check they fit the roll, score it, and settle what it was for.
- closeRoll(requestId: number) 
- sendPing(levelId: number, x: number, y: number) — Points at a spot on the map for everyone in the session.
- pingsSince(levelId: number, afterId: number) — Recent pings on this level after `afterId` (the caller's own are marked, as it has already shown them).
- walksSince(levelId: number, afterId: number) — Walks out of encounters on a level since the last one this map saw (polled each second, with pings): `mine` ones this screen already played.
- fxSince(levelId: number, afterId: number) — Effects scripts played on a level since the last one this map saw (polled each second, with pings).
- moveMyToken(col: number, row: number) — Move: the player's character walks to (col, row) if their movement left reaches it: on grid maps a square in reach (costing 5 ft per step on the shortest route), on gridless maps a point in a clear straight line.
- freeMove(gx: number, gy: number, run = false) — Free movement (outside encounters): the player's character walks to any spot they've seen that they can get to, by the shortest route, without spending movement. It walks step by step and stops early where a map event happens (a trigger goes off). Returns the route walked (token corners, grid units) so the map can play it.
- takeLevelLink(linkId: number, go: boolean, back: Point) — The player answers the level link prompt: taking it moves their token to the level it leads to (onto the link there that leads back, else the same spot); declining steps them back off it to `back` (where they came from).
- setStanding(mode: "follow" | "pursue" | "evade" | null, targetId?: number) — Out of an encounter: the player's character follows, pursues or evades someone they can see, moving whenever that one moves, until they move on their own, stop it, or an encounter starts. `mode` null stops it.
- useItemNow(actionId: number, targetId?: number) — Use, out of an encounter: one of their items' actions (anything they carry, packs too) happens straight away, on themselves or someone they can see within its reach: its effects land (healing at once; a save as it lands, rolled by the server) and a consumable is used up. Attacks and areas need an encounter.
- hidePlanOptions() — Planning Hide in a round: seen (from where the plan leaves them, by an enemy they can see)? and the blind spots in reach in the time left.
- checkPlanClock() — A screen's planning countdown reached 0: settle it now (the last player goes without a plan) rather than on the next refresh.
- selectTarget(tokenId: number | null) — The player picks who's their target (clicking a token on the map): someone else they can see from where their plan has them; null lets it go.
- planStep(step: StepRequest) — Round planning: add an action, or a move to a square (reachable from where the plan leaves them, in the time left).
- dragMoveEnd(index: number, col: number, row: number) — A planned move's end dragged on the map: the move is that much shorter or longer (later steps kept, if they still fit).
- removeStep(index: number) 
- setPlanReady(ready: boolean) 
- rollPlan(rolling: boolean) — Roll (or cancel before throwing): the plan's dice prompt opens, and everyone sees them rolling.
- submitPlanDice(thrown: number[][][]) — The plan's dice have landed (per roll, per part): checked and kept on the plan, which is then set.
- improvise(intent: string) — Improvise: the acting token asks the GM to do something the rules don't cover (a line of intent); the GM is told.
- cancelImprovise() — Takes back an improvisation not yet settled.
- seenImprovise(id: number) — The player has seen how their improvisation went.
- placeImprovise(x: number, y: number) — Puts their improvisation's template down where they clicked (again, until the GM goes ahead).
### apps/web/app/(play)/play/gmActions.ts
- rollInitiative() — Starts an encounter on the party's map: every player character there is asked to roll initiative, and the GM's creatures roll theirs straight away. Movement turns restricted while it runs.
- endEncounter() 
- gmPlanStep(tokenId: number, step: StepRequest) — The GM plans a creature's round (same rules as players).
- gmRemoveStep(tokenId: number, index: number) — Takes a step out of a creature's plan (the ones after it move up).
- gmSetReady(tokenId: number, ready: boolean) 
- resolveRound() — Resolves the round: everyone's plan (ready or not) runs second by second (movement for now, initiative breaking ties), tokens end where it leaves them, and the next round begins with empty plans.
- decideContest(winner: number) — The GM settles a contested move (`winner` gets the spot): the round is worked out again with that call.
- rollOffContest() — The GM leaves a contested move to chance: a roll-off, d20 each. A player's character's player rolls their own (the round waits for them); the GM's creatures roll at once. Ties roll again.
- gmRollEffectSave() — The GM rolls a waiting effect save for its player (they're away, or slow).
- gmRollOffFor(tokenId: number) — The GM rolls a player's roll-off for them (they're away, or slow).
- loadLevel(levelId: number | null) — The GM loads a location's level on their map (null = back to the party's).
- setHealth(tokenId: number, form: FormData) — The GM sets a token's health, or restores it (a character token's is the character's).
- removeLasting(id: number) — The GM clears a lasting area (a fire wall) before it runs out.
- gmRollInitiativeFor(tokenId: number | null) — The GM rolls initiative for a player's character still waiting on it (they're away, or slow): rolled here, into the turn order, and their prompt closes. No token: everyone still rolling.
- gmSheet(tokenId: number) — A token's character sheet, for the GM (who may look at anyone's).
- gmSetAllegiance(tokenId: number, allegiance: string) — The GM sets whose side a token is on (party, hostile, neutral), for actions aimed at friendlies or enemies.
- gmHide(tokenId: number, hide: boolean) — Out of an encounter, the GM hides a token (one of theirs, say): the server rolls its Stealth; it fails if an enemy sees it. Or reveals it.
- gmHidePlanOptions(tokenId: number) — The GM planning Hide for one of theirs: seen? and the blind spots in reach in the time left.
- gmHiddenStealth(tokenId: number) — Whether a token is hidden (Hide), with its Stealth total.
- gmEffectCatalog() — The catalog effects that last a number of rounds, for putting one on a token by hand.
- gmApplyEffect(tokenId: number, effectId: number) — The GM puts a catalog effect on a token (again: by its rule for being put on again).
- gmRemoveEffectInstance(id: number) — The GM takes an effect off.
- gmDropImprovisation(id: number) — The GM turns an improvisation down (or it's been dealt with by hand).
- gmAgreeImprovisation(id: number, agreed: Agreed) — The GM settles an improvisation: how it plays out, what it costs, the roll; checked first (scripts must parse).
- gmPlaceImprovise(id: number, x: number, y: number) — The GM moves an improvisation's template (adjusting where the player put it).
- gmLandMiss(id: number, x: number, y: number) — The GM places where a missed improvisation lands: it plays out there.
- gmGoAheadImprovise(id: number) — The GM goes ahead with where the template was put: its roll is asked for (out of combat with no roll, it plays out now).
### apps/web/app/(play)/play/inventoryActions.ts
- changeCarried(characterId: number, op: InventoryOp) — Changes what a character carries (stow, equip, move between containers). A player may change their own character's, outside encounters (in one, swapping gear is the Refit action); the GM may change anyone's, any time, and also add items from the catalogue or take them out.
- catalogue() — The item catalogue, for the GM adding something to a character's container.