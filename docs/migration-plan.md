# Moving every rule onto the canvas

A plan for approval. No code is written yet. It brings together [What each rule needs](modeling-cleanup.md) and [the executable model plan](executable-model-plan.md). Where they disagree, Loren's newer decisions win.

## Summary

At the end, a GM draws a system's rules, conditions, filters and formulas on the canvas and saves it. A world that uses that system plays by what was drawn. There's one stored definition, and the engine runs it.

There are 21 slices. Each fixes only the domain model it needs, then its conditions, filters and formulas, then its rules. Each ends with something you can see happen in play, and is merged on its own.

**What the engine does today, checked in the code:**

- No rule drawn on the canvas runs yet. The canvas saves drawings of rules, but the engine ignores them. A proof of concept for the health rules works in tests, on a branch that isn't merged.
- Conditions and filters drawn on the canvas are already real: the drawing is read from the stored definition and written back to it. That's 10 conditions and 5 filters. The other 40 formulas have no canvas.
- 48 of the 54 rules load. Six are skipped, because the engine can't run a step or an input they use: `effect.landResult`, `hide.revealAdjacent`, `area.ignite`, `area.burning`, `trigger.reroll` and `progression.health`.
- In play, the app starts only the rules for health, gear, hazard damage, checks and saves.
- **The new app has no rounds, attacks, effects or hiding in play.** Only the old app has them. So the slices for those also build the smallest piece of play that lets you see the rule work.
- Every world plays by the Turn of the Century system built into the server, whatever system you've saved.

**Already done:** the canvas, the rules list, and conditions and filters as graphs. No rule is finished by this plan's measure.

## How every slice works

1. Fix the part of the domain model this slice needs.
2. Draw its conditions, filters and formulas.
3. Draw its rules, and delete the old ones from that system.
4. Save, reload, and play the scenario in a test world.
5. Show you. You say “merge it”.

A drawing that can't run yet can still be saved as a draft. The canvas says which block is the problem.

An effect's own rules are drawn on the same canvas as any other rule, starting from the effect.

## The slices

### 1. Going down

- **Rules:** “Going down” (`health.down`).
- **Conditions there today:** “Is down” (`isDown`).
- **Domain model:** Health changed carries health before and after, and what caused it.
- **On the canvas:** The rule “Going down”: Health changed, a check that health is 0 and wasn't before, then publish Went down. “Is down” is a block on it.
- **New for the engine and play:** Rules drawn on the canvas. The drawing is turned into the steps the engine already runs when the system loads, so there's one stored definition. A world runs the saved system it was given, instead of the one built into the server.
- **Publishes:** Went down.
- **Removes:** The old “Going down” steps in that system.
- **Needs first:** Merging `slice/enum-select`, and bringing over the health proof of concept's drawing-to-rule code.
- **Proof:** Ben has 5 health. The GM deals 5: the log says he went down. The GM gives him 3 temporary health: it doesn't say so again.

### 2. Health

- **Rules:** “Taking damage” (`damage.apply`); “Healing” (`heal.apply`); “Gaining temporary health” (`temporary.apply`); “Restoring to full health” (`restore.apply`).
- **Formulas there today:** `combineResist`, `resistLevel`, `afterResist`.
- **New pieces:** “Health after damage”, “Health after healing”.
- **Domain model:** Damage has parts, each with a type. The health events carry before, after and why. Formulas get their own tab, on the same canvas as conditions and filters.
- **On the canvas:** The four health rules, and the formulas as graphs.
- **New for the engine and play:** Formulas drawn on the canvas, and rules that publish more than one event in order.
- **Publishes:** Damage taken, Was hurt, Health changed.
- **Removes:** The four old rules, and the note and example that say temporary health doesn't add up.
- **Needs first:** Going down.
- **Proof:** Ben has 5 temporary health and the GM gives him 3 more: he has 8. Then the GM deals 10: his health drops by 2, and the log shows that temporary health took 8.

### 3. Gear

- **Rules:** “Putting an item somewhere” (`gear.place`).
- **Formulas there today:** `most`, `stackTooBig`, `sizeOf`, `nameOf`, `room`.
- **Domain model:** The event for a refused placement.
- **On the canvas:** “Putting an item somewhere”, with a branch for allowed and refused.
- **New for the engine and play:** The branch block, and refusing with a reason that's recorded.
- **Publishes:** Item placement allowed, Item placement refused.
- **Removes:** The old rule.
- **Needs first:** Health.
- **Proof:** Ada puts a lantern in a full pouch: it stays where it was, and the log says why. She puts it in her backpack: it moves.

### 4. Checks and saves

- **Rules:** “Asking for a check” (`check.ask`); “Asking for a save” (`save.ask`).
- **Conditions there today:** “Has a modifier” (`has`).
- **Filters there today:** “Modifiers that affect something” (`modifiersAffecting`).
- **Formulas there today:** `boosts`, `sets`, `caps`, `factors`, `tweaks`, `settle`, `mod`, `attrMod`, `skillMod`, `attributesOf`, `saveBonus`, `rollModes`, `combineModes`, `saveTotal`.
- **New pieces:** “Fails automatically”.
- **Domain model:** Modifier: one entity with a kind. The roll events carry the dice, the total, the difficulty and every reason.
- **On the canvas:** “Asking for a check” and “Asking for a save”, and the formulas behind the bonus.
- **New for the engine and play:** Waiting for a player's roll and carrying on after it, for any rule. Modifiers from worn gear reach the rules; today they get an empty list.
- **Publishes:** Check requested, Check rolled, Save requested, Save resolved.
- **Removes:** The two old rules, and the server's own d20 total.
- **Needs first:** Gear, for worn items.
- **Proof:** Ben wears a cloak that gives +1 to Stealth. The GM asks for a Stealth check, Ben's player rolls it, and the +1 is in the total and in the reasons.

### 5. Caught by a hazard

- **Rules:** “Being caught by a hazard” (`area.catch`).
- **Conditions there today:** “Zone stops” (`zoneStops`), “Zone fires once” (`zoneOnce`).
- **New pieces:** “Creatures in an area”, “Hazard catches now”.
- **Domain model:** Level, with its creatures, hazards and triggers. Hazard and Trigger each have an area. No Zone.
- **On the canvas:** “Being caught by a hazard”, its filter and its condition. The two Zone conditions become “Stops a walk” and “Goes off once”.
- **New for the engine and play:** The For each block. Rounds: the GM starts and ends a round, and that's an event rules can hear. The new app has no rounds today.
- **Publishes:** Entered hazard, Left hazard, Round started, Round ended, Caught by hazard.
- **Removes:** The old rule, and the server's own check of who a hazard catches.
- **Needs first:** Checks and saves.
- **Proof:** Ada stands in a gas cloud that catches whoever stays in it. The GM ends the round: Ada is caught, once.

### 6. Hurt by a hazard

- **Rules:** “Being hurt by a hazard” (`area.damage`).
- **Formulas there today:** `afterSave`.
- **New pieces:** “Damage inside”, “Damage after leaving”, “Still in that harm”.
- **Domain model:** Hazard says what it does, its save, the effects it puts on, and whether its harm lingers. A creature remembers harm that lingers on it.
- **On the canvas:** “Being hurt by a hazard” and its formulas.
- **New for the engine and play:** One damage throw shared by everyone caught, with a separate save for each. Lingering harm each round, as in the old app.
- **Publishes:** Damage dealt, Effect offered, Lingering harm changed.
- **Removes:** The old rule, and the server's own hazard damage code.
- **Needs first:** Caught by a hazard.
- **Proof:** Ada and a ghoul are caught by the same fire. The damage is thrown once; Ada's player rolls her save, and the server rolls the ghoul's. Ada steps out and still burns a little as the next round ends.

### 7. Effects landing

- **Rules:** “Putting an effect on someone” (`effect.offer`); “Saving against an effect as it lands” (`effect.landResult`).
- **Formulas there today:** `durationRounds`, `halved`.
- **Domain model:** Effect has rules of its own. “Effect on a creature” says which effect, on whom, who caused it, rounds left and where it came from.
- **On the canvas:** “Putting an effect on someone”, and on the effect itself, what a passed save does.
- **New for the engine and play:** Effects kept on creatures during a run, and an effect's own rules running while it's on someone. Modifiers from effects reach the rules.
- **Publishes:** Effect applied, Effect resisted.
- **Removes:** `effect.landResult`: each effect's own rule does it.
- **Needs first:** Hurt by a hazard.
- **Proof:** A gas cloud offers Stunned. Ben fails his save and has Stunned. The GM then asks him for an Agility save: it fails with no roll, and the log says “stunned”.

### 8. Effects each round

- **Rules:** “Running effects at the end of a round” (`effect.tick`); “Healing or hurting each round” (`effect.periodic`); “Losing health to an effect” (`effect.hurt`); “Counting an effect down” (`effect.countdown`); “Ending an effect because its holder is hurt” (`effect.endOnHurt`); “Shaking off an effect” (`effect.shakeOff`).
- **Formulas there today:** `count`, `savePct`.
- **New pieces:** “Lasts only while within”, “Effects that can be shaken off”.
- **Domain model:** The effect's dice, damage type, duration and save difficulty are plain values. Everything else is in its rules.
- **On the canvas:** The two general rules, and own rules for Burning, Regeneration and an effect someone can shake off.
- **New for the engine and play:** Running every effect's turn as a round ends, in order, then one Was hurt for each creature.
- **Publishes:** Effect's turn, Damage dealt, Healing given, Effect counted down, Effect ended, Was hurt, Shake-off failed.
- **Removes:** The four general rules for harm, being hurt and shaking off: each effect's own rules do it.
- **Needs first:** Effects landing.
- **Proof:** Ben has Burning for 2 rounds. The GM ends two rounds: he's hurt twice, then Burning ends.

### 9. Concentration

- **Rules:** “Going down breaks concentration” (`concentration.downed`); “Keeping concentration when hurt” (`concentration.check`); “Ending what concentration kept up” (`concentration.release`); “Keeping concentration through damage over time” (`concentration.afterTick`).
- **Formulas there today:** `concentrationDc`.
- **New pieces:** “Is concentrating”, “Effects kept up by”.
- **Domain model:** What someone is concentrating on belongs to Creature, so a GM's creature can concentrate too.
- **On the canvas:** Three rules, and the formula renamed “Concentration difficulty”.
- **New for the engine and play:** Nothing new.
- **Publishes:** Concentration broken, Effect ended.
- **Removes:** `concentration.afterTick`: Was hurt already covers it.
- **Needs first:** Effects each round.
- **Proof:** Ada keeps an effect going on Ben. She's hurt and her player fails the save: the effect on Ben ends.

### 10. Attacking

- **Rules:** “Rolling an attack” (`attack.mode`); “Letting the target react to an attack roll” (`attack.stands`); “Deciding whether an attack hits” (`attack.resolve`); “Dealing damage with a hit” (`attack.damage`).
- **Conditions there today:** “Is hidden” (`isHidden`), “Can see” (`canSee`).
- **Formulas there today:** `relation`, `sightModes`, `critRange`, `attackBonus`, `defense`, `damageDice`, `damage`.
- **New pieces:** “Is in range”, “Attack hits”, “Extra damage on a hit”.
- **Domain model:** Attack: bonus to hit, dice, damage type, range and effects, from a weapon, an ability or bare hands. Action, bonus action and reaction, and what each needs of its target. Sides: who is a friend or an enemy.
- **On the canvas:** “Rolling an attack”, “Deciding whether an attack hits” and “Dealing damage with a hit”.
- **New for the engine and play:** Attack as something a player or the GM can choose in the new app, which has no attacks today. Rules that wait for other rules to answer first.
- **Publishes:** Attack offered, Attack rolled, Attack hit, Damage dealt, Effect offered, Attack resolved.
- **Removes:** `attack.stands`: whatever roll counts is checked against the defense.
- **Needs first:** Effects landing.
- **Proof:** Ada's player picks a ghoul in range and rolls to hit, then rolls damage. The ghoul's health drops, and the log shows every roll and why.

### 11. Effects that answer an attack

- **Rules:** “When I'm attacked” (`effect.listen.attacked`); “When I'm hit” (`effect.listen.hit`); “When I hit someone” (`effect.listen.hitting`); “When I'm hurt” (`effect.listen.damaged`); “Damage or healing from an effect's rule” (`trigger.damage`); “Giving an effect from an effect's rule” (`trigger.applyEffect`).
- **Conditions there today:** “Has a trigger” (`hasTrigger`).
- **Filters there today:** “Triggers that apply” (`triggersThatApply`).
- **New pieces:** “Is a close-up attack”, “Amount with an attribute”.
- **Domain model:** No new entities. The hidden settings on these effects become rules of their own.
- **On the canvas:** An own rule on each effect in the system that answers being attacked, being hit, hitting or being hurt.
- **New for the engine and play:** Nothing new.
- **Publishes:** Roll influenced, Damage dealt, Healing given, Effect offered.
- **Removes:** All six general rules, and both old pieces: each effect listens for the event itself.
- **Needs first:** Attacking.
- **Proof:** A ghoul has an effect that burns whoever hits it up close. Ada hits it with a knife: she takes fire damage, and the log names the effect.

### 12. Reactions

- **Rules:** “When I'm about to be hit” (`effect.listen.would_hit`); “Using up the reaction” (`trigger.spendReaction`); “Making the attacker roll again” (`trigger.reroll`); “Dodge” (`dodge`).
- **New pieces:** “Has a reaction left”.
- **Domain model:** A creature's reaction is used or not this round. A Dodging effect that lasts 1 round.
- **On the canvas:** “Dodge”, and own rules for the effects that negate an attack or make it roll again.
- **New for the engine and play:** A negated attack never lands: the engine sees to it when it settles the round. The record of it stays.
- **Publishes:** Reaction used, Attack negated, Attack rerolled, Dodge failed.
- **Removes:** The three general rules: a reaction's own rule does it.
- **Needs first:** Effects that answer an attack.
- **Proof:** Ben has an effect that makes an attack that would hit roll again. A ghoul would hit him: it rolls again, the lower roll misses, and Ben's reaction is used.

### 13. Moving and round start effects

- **Rules:** “When I move” (`effect.listen.moves`); “At the start of the round” (`effect.listen.start`).
- **New pieces:** “First move this round”.
- **Domain model:** A creature remembers whether it has moved by choice this round.
- **On the canvas:** Own rules on the effects that answer a move or a round starting.
- **New for the engine and play:** Nothing new.
- **Publishes:** Damage dealt, Temporary health given.
- **Removes:** Both general rules.
- **Needs first:** Effects each round.
- **Proof:** Ben has an effect that gives 2 temporary health as each round starts. The GM starts a round: he has 2 more.

### 14. Assist

- **Rules:** “Assist” (`assist`).
- **New pieces:** “Is friendly to”.
- **Domain model:** An Assisted effect that gives advantage on the next roll and then ends.
- **On the canvas:** “Assist”, and Assisted's own rule for ending.
- **New for the engine and play:** Help as something a player can choose.
- **Publishes:** Effect applied, Help failed, Effect ended.
- **Removes:** The old rule.
- **Needs first:** Attacking.
- **Proof:** Ada's player helps Ben from 5 ft. His next attack has advantage, and then Assisted is gone.

### 15. Searching

- **Rules:** “Finding hidden things” (`search.find`).
- **New pieces:** “Hidden things near a spot”.
- **Domain model:** Discovery, Hazard and Trigger each have a place, can be hidden, and say how hard they are to find.
- **On the canvas:** “Finding hidden things”.
- **New for the engine and play:** Search as something a player can choose in play.
- **Publishes:** Hidden thing found, Search resolved.
- **Removes:** The old rule and its single difficulty of 14.
- **Needs first:** Checks and saves.
- **Proof:** A trap has difficulty 12. Ada's player searches next to it and gets 12: the trap appears on her map.

### 16. Hiding

- **Rules:** “Choosing where to hide” (`hide.plan`); “Hiding” (`hide.attempt`); “Setting how hard they are to find” (`hide.stealth`); “Finding someone hidden” (`hide.foundBySearch`).
- **Conditions there today:** “Seen by an enemy” (`seenByEnemy`).
- **Filters there today:** “Enemies” (`enemies`), “Enemy who can see someone hiding” (`enemyWatching`).
- **Formulas there today:** `worsen`.
- **New pieces:** “Is an enemy of”, “Known enemies”, “Passive perception”, “Enemies within visible distance”, “Hidden creatures near a spot”.
- **Domain model:** Being hidden, and the Stealth to match, belong to Creature.
- **On the canvas:** “Choosing where to hide”, “Hiding” and “Setting how hard they are to find”. “Finding someone hidden” joins “Finding hidden things”.
- **New for the engine and play:** Hide as something a player can choose, offering the spots their movement can reach. Real sight from the map reaches the rules; today they're told everyone sees everyone.
- **Publishes:** Hide planned, Hiding failed, Hidden, Revealed, Search resolved.
- **Removes:** `hide.foundBySearch` as a separate rule.
- **Needs first:** Searching, Attacking.
- **Proof:** Ben's player hides behind a wall and rolls 15 Stealth. The ghoul's passive perception is 11: Ben is hidden. The ghoul searches next to him and gets 15: he's found.

### 17. Being found

- **Rules:** “Being seen while moving” (`hide.revealOnMove`); “Being found up close” (`hide.revealAdjacent`); “Giving yourself away by acting” (`hide.revealOnActing`).
- **Conditions there today:** “Enemy is adjacent” (`enemyAdjacent`).
- **Filters there today:** “Enemy next to someone hiding” (`enemyBeside`).
- **New pieces:** “Hidden creatures on the level”.
- **Domain model:** Act finished: one event for any act someone completes.
- **On the canvas:** The three rules.
- **New for the engine and play:** Publishing Act finished after an attack, help or using an item.
- **Publishes:** Revealed.
- **Removes:** The old rules, and “Enemy is adjacent”, which nothing uses.
- **Needs first:** Hiding.
- **Proof:** Ben is hidden and attacks the ghoul. The attack counts as unseen, and then he's revealed.

### 18. Fire

- **Rules:** “Setting a hazard alight” (`area.ignite`); “Burning” (`area.burning`).
- **New pieces:** “Flammable hazards touched”.
- **Domain model:** Hazard says whether it's flammable, whether it's burning and how long it lasts.
- **On the canvas:** “Setting a hazard alight” and “Burning”.
- **New for the engine and play:** A rule changing a hazard on the map.
- **Publishes:** Fire landed, Hazard changed, Hazard spent.
- **Removes:** The old rule's step for swapping one hazard for another, which never worked.
- **Needs first:** Hurt by a hazard, Attacking.
- **Proof:** Ada fires a burning arrow into an oil slick. The slick burns on the map for 3 rounds, hurts whoever stays in it, and is gone.

### 19. Auras

- **Rules:** “Noticing who is in an aura” (`aura.listen`); “Coming into an aura” (`aura.apply`); “Leaving an aura” (`aura.leave`).
- **New pieces:** “Auras on a creature”, “Is within the aura”, “Has this effect”.
- **Domain model:** Aura is a kind of Modifier: its reach in feet, who it's for and whether it includes its holder.
- **On the canvas:** “Noticing who is in an aura”, and own rules on each effect with an aura.
- **New for the engine and play:** Nothing new.
- **Publishes:** Aura checked, Effect offered, Effect started counting down, Effect ended.
- **Removes:** `aura.apply` and `aura.leave`: each effect's own rules do it.
- **Needs first:** Effects each round, Attacking.
- **Proof:** Ada has an aura that reaches 10 ft. Ben walks in and gets its effect, then walks out and loses it.

### 20. Rewards

- **Rules:** “Progressing” (`progression.health`); “Gaining maximum health” (`progression.applyHealth`).
- **New pieces:** “Containers with room”, “Party members who can accept it”.
- **Domain model:** Objective and Reward. A reward is a list of grants. A discovery says who receives its objective, which can be shared.
- **On the canvas:** “Progressing” and “Gaining maximum health”.
- **New for the engine and play:** Giving each grant to its characters, using the objectives the app already has. A player can give an item they can't hold to someone picked from a list.
- **Publishes:** Objective completed, Reward granted, Objective shared, Max health raised, Health changed.
- **Removes:** The milestone rule.
- **Needs first:** Health, Gear.
- **Proof:** The GM completes an objective that grants 5 maximum health and a lantern. Ben's maximum and current health both go up by 5, and the lantern is in his backpack.

### 21. Movement, and turning off the old way

- **Conditions there today:** “Blocks walking” (`blocksWalking`).
- **Formulas there today:** `speedOf`, `walkingPace`, `traitProp`, `pointBuyCost`.
- **Domain model:** Movement and terrain facts used by those formulas.
- **On the canvas:** The last formulas and the condition “Blocks walking”, as graphs.
- **New for the engine and play:** Nothing new. The engine stops accepting rules that aren't drawn, except in systems saved before.
- **Publishes:** None.
- **Removes:** The old written steps, and the generated formulas nobody draws.
- **Needs first:** Every slice above.
- **Proof:** The GM changes walking speed on the canvas and saves. Ada walks faster on the map.

## Rules that are missing

They come after this plan, because no slice needs them:

- instant healing or damage as an effect lands
- a save at the start of a round
- effects that end when their holder attacks
- using an item, and abilities aimed at an area
- Stabilized
- overwatch
- sensing by hearing, smell or mind

## What needs your approval

- **This plan.** The code is frozen until you lift the freeze, so approving it lifts it for these slices.
- **Merging `slice/enum-select`** before slice 1. It's built and tested: enums, Select and Equals on the condition and filter canvas.
- **Merging each slice**, one at a time.
- **Database changes.** I expect none for slice 1: a world already stores which system it uses, and a system is saved as one document. Lingering harm, effects on creatures, used reactions and being hidden have to be kept during a run (slices 6, 7, 12 and 16). I'll use the run's existing event record if it can hold them. If a slice needs a database change, I'll stop and ask first.
- **Your saved systems.** Nothing changes in them by itself. Each finished slice goes into the shared Turn of the Century system, which existing worlds use. For a system you copied from it, I'll offer to bring the slice in, and I'll keep your drawings and anything you changed.

## Choices I made to keep it simple

- A world uses the latest saved version of its system. Releasing versions comes later.
- The engine we have stays. Drawings are turned into the steps it already runs.
- Rounds start and end when the GM presses a button. Turn order comes later.
- Nothing converts the old rules automatically. Each is drawn once, by its slice.
- A field of type “any” and map fields wait until a slice needs them. None does.

## Where the two documents disagree

- **The 16 open questions.** The executable model plan still lists them. You've answered most, and dropped the rest as corner cases.
- **Effects.** It leaves room to keep the general rules that answer events. You decided effects have rules of their own, so those general rules go.
- **Order.** It builds shared parts first: baseline, save flow, domain, formulas, statements, tests, then health. This plan builds each part in the first slice that needs it.
- **Where rules run.** It proves most rules in the sandbox first and connects worlds later. Here, slice 1 already runs in a world.
- **Importing.** It has a tool that imports old rules, released versions and adopting them. This plan has none of those.
- **Words.** It calls them “responses”. You call them reactions, and only when they're planned.

## Coverage

Counted by script from the stored Turn of the Century system and from “What each rule needs”. All 54 rules and all 55 existing pieces (10 conditions, 5 filters and 40 formulas) are in exactly one slice, and so are 33 new pieces. Of the rules, 33 are drawn as general rules and 21 are removed because something else does their work.

### Rules

| Rule | Slice | What happens to it |
|---|---|---|
| “Letting the target react to an attack roll” `attack.stands` | 10 | Removed. Whatever roll counts is checked against the defense |
| “Deciding whether an attack hits” `attack.resolve` | 10 | Redrawn |
| “Rolling an attack” `attack.mode` | 10 | Redrawn |
| “Dealing damage with a hit” `attack.damage` | 10 | Redrawn |
| “Taking damage” `damage.apply` | 2 | Redrawn |
| “Healing” `heal.apply` | 2 | Redrawn |
| “Gaining temporary health” `temporary.apply` | 2 | Redrawn |
| “Restoring to full health” `restore.apply` | 2 | Redrawn |
| “Putting an item somewhere” `gear.place` | 3 | Redrawn |
| “Going down” `health.down` | 1 | Redrawn |
| “Going down breaks concentration” `concentration.downed` | 9 | Redrawn |
| “Keeping concentration when hurt” `concentration.check` | 9 | Redrawn |
| “Ending what concentration kept up” `concentration.release` | 9 | Redrawn |
| “Putting an effect on someone” `effect.offer` | 7 | Redrawn |
| “Saving against an effect as it lands” `effect.landResult` | 7 | Removed. Each effect gets rules of its own instead |
| “Running effects at the end of a round” `effect.tick` | 8 | Redrawn |
| “Keeping concentration through damage over time” `concentration.afterTick` | 9 | Removed. Covered by “Keeping concentration when hurt” |
| “Healing or hurting each round” `effect.periodic` | 8 | Removed. Each effect gets rules of its own instead |
| “Losing health to an effect” `effect.hurt` | 8 | Removed. Covered by “Taking damage” |
| “Counting an effect down” `effect.countdown` | 8 | Redrawn |
| “Ending an effect because its holder is hurt” `effect.endOnHurt` | 8 | Removed. Each effect gets rules of its own instead |
| “Shaking off an effect” `effect.shakeOff` | 8 | Removed. Each effect gets rules of its own instead |
| “Dodge” `dodge` | 12 | Redrawn |
| “Assist” `assist` | 14 | Redrawn |
| “Finding hidden things” `search.find` | 15 | Redrawn |
| “Choosing where to hide” `hide.plan` | 16 | Redrawn |
| “Hiding” `hide.attempt` | 16 | Redrawn |
| “Setting how hard they are to find” `hide.stealth` | 16 | Redrawn |
| “Being seen while moving” `hide.revealOnMove` | 17 | Redrawn |
| “Being found up close” `hide.revealAdjacent` | 17 | Redrawn |
| “Giving yourself away by acting” `hide.revealOnActing` | 17 | Redrawn |
| “Finding someone hidden” `hide.foundBySearch` | 16 | Joined into “Finding hidden things” |
| “Being caught by a hazard” `area.catch` | 5 | Redrawn |
| “Being hurt by a hazard” `area.damage` | 6 | Redrawn |
| “Setting a hazard alight” `area.ignite` | 18 | Redrawn |
| “Burning” `area.burning` | 18 | Redrawn |
| “When I'm hit” `effect.listen.hit` | 11 | Removed. Each effect gets rules of its own instead |
| “When I hit someone” `effect.listen.hitting` | 11 | Removed. Each effect gets rules of its own instead |
| “When I'm hurt” `effect.listen.damaged` | 11 | Removed. Each effect gets rules of its own instead |
| “When I'm attacked” `effect.listen.attacked` | 11 | Removed. Each effect gets rules of its own instead |
| “When I'm about to be hit” `effect.listen.would_hit` | 12 | Removed. Each effect gets rules of its own instead |
| “When I move” `effect.listen.moves` | 13 | Removed. Each effect gets rules of its own instead |
| “At the start of the round” `effect.listen.start` | 13 | Removed. Each effect gets rules of its own instead |
| “Damage or healing from an effect's rule” `trigger.damage` | 11 | Removed. Each effect gets rules of its own instead |
| “Giving an effect from an effect's rule” `trigger.applyEffect` | 11 | Removed. Each effect gets rules of its own instead |
| “Using up the reaction” `trigger.spendReaction` | 12 | Removed. Each effect gets rules of its own instead |
| “Making the attacker roll again” `trigger.reroll` | 12 | Removed. Each effect gets rules of its own instead |
| “Noticing who is in an aura” `aura.listen` | 19 | Redrawn |
| “Coming into an aura” `aura.apply` | 19 | Removed. Each effect gets rules of its own instead |
| “Leaving an aura” `aura.leave` | 19 | Removed. Each effect gets rules of its own instead |
| “Progressing” `progression.health` | 20 | Redrawn |
| “Gaining maximum health” `progression.applyHealth` | 20 | Redrawn |
| “Asking for a check” `check.ask` | 4 | Redrawn |
| “Asking for a save” `save.ask` | 4 | Redrawn |

### Conditions, filters and formulas there today

| Piece | Kind | Slice | What happens to it |
|---|---|---|---|
| “Is hidden” (`isHidden`) | condition | 10 | Kept, checked on the canvas |
| “Can see” (`canSee`) | condition | 10 | Kept, checked on the canvas |
| `worsen` | formula | 16 | Drawn as a graph |
| `sightModes` | formula | 10 | Drawn as a graph |
| “Seen by an enemy” (`seenByEnemy`) | condition | 16 | Kept, checked on the canvas |
| “Enemy is adjacent” (`enemyAdjacent`) | condition | 17 | Removed: nothing uses it |
| “Enemy who can see someone hiding” (`enemyWatching`) | filter | 16 | Kept, checked on the canvas |
| “Enemy next to someone hiding” (`enemyBeside`) | filter | 17 | Kept, checked on the canvas |
| “Triggers that apply” (`triggersThatApply`) | filter | 11 | Removed: effects listen for events themselves |
| “Modifiers that affect something” (`modifiersAffecting`) | filter | 4 | Kept, checked on the canvas |
| “Enemies” (`enemies`) | filter | 16 | Kept, checked on the canvas |
| `combineModes` | formula | 4 | Drawn as a graph |
| `rollModes` | formula | 4 | Drawn as a graph |
| `boosts` | formula | 4 | Drawn as a graph |
| `sets` | formula | 4 | Drawn as a graph |
| `caps` | formula | 4 | Drawn as a graph |
| `factors` | formula | 4 | Drawn as a graph |
| `tweaks` | formula | 4 | Drawn as a graph |
| “Has a modifier” (`has`) | condition | 4 | Kept, checked on the canvas |
| `combineResist` | formula | 2 | Drawn as a graph |
| `resistLevel` | formula | 2 | Drawn as a graph |
| `settle` | formula | 4 | Drawn as a graph |
| “Is down” (`isDown`) | condition | 1 | Kept, checked on the canvas |
| `savePct` | formula | 8 | Drawn as a graph |
| `saveTotal` | formula | 4 | Drawn as a graph |
| `count` | formula | 8 | Drawn as a graph |
| `mod` | formula | 4 | Drawn as a graph |
| `attrMod` | formula | 4 | Drawn as a graph |
| `skillMod` | formula | 4 | Drawn as a graph |
| `speedOf` | formula | 21 | Drawn as a graph |
| `walkingPace` | formula | 21 | Drawn as a graph |
| `traitProp` | formula | 21 | Drawn as a graph |
| “Blocks walking” (`blocksWalking`) | condition | 21 | Kept, checked on the canvas |
| “Zone stops” (`zoneStops`) | condition | 5 | Redrawn as “Stops a walk” |
| “Zone fires once” (`zoneOnce`) | condition | 5 | Redrawn as “Goes off once” |
| `most` | formula | 3 | Drawn as a graph |
| `stackTooBig` | formula | 3 | Drawn as a graph |
| `sizeOf` | formula | 3 | Drawn as a graph |
| `nameOf` | formula | 3 | Drawn as a graph |
| `room` | formula | 3 | Drawn as a graph |
| `attributesOf` | formula | 4 | Drawn as a graph |
| “Has a trigger” (`hasTrigger`) | condition | 11 | Removed: effects listen for events themselves |
| `durationRounds` | formula | 7 | Drawn as a graph |
| `halved` | formula | 7 | Drawn as a graph |
| `critRange` | formula | 10 | Drawn as a graph |
| `attackBonus` | formula | 10 | Drawn as a graph |
| `saveBonus` | formula | 4 | Drawn as a graph |
| `defense` | formula | 10 | Drawn as a graph |
| `damageDice` | formula | 10 | Drawn as a graph |
| `damage` | formula | 10 | Drawn as a graph |
| `afterResist` | formula | 2 | Drawn as a graph |
| `afterSave` | formula | 6 | Drawn as a graph |
| `concentrationDc` | formula | 9 | Redrawn as “Concentration difficulty” |
| `pointBuyCost` | formula | 21 | Drawn as a graph |
| `relation` | formula | 10 | Drawn as a graph |

### New pieces

| Piece | Slice |
|---|---|
| “Health after damage” | 2 |
| “Health after healing” | 2 |
| “Fails automatically” | 4 |
| “Creatures in an area” | 5 |
| “Hazard catches now” | 5 |
| “Damage inside” | 6 |
| “Damage after leaving” | 6 |
| “Still in that harm” | 6 |
| “Lasts only while within” | 8 |
| “Effects that can be shaken off” | 8 |
| “Is concentrating” | 9 |
| “Effects kept up by” | 9 |
| “Is in range” | 10 |
| “Attack hits” | 10 |
| “Extra damage on a hit” | 10 |
| “Is a close-up attack” | 11 |
| “Amount with an attribute” | 11 |
| “Has a reaction left” | 12 |
| “First move this round” | 13 |
| “Is friendly to” | 14 |
| “Hidden things near a spot” | 15 |
| “Is an enemy of” | 16 |
| “Known enemies” | 16 |
| “Passive perception” | 16 |
| “Enemies within visible distance” | 16 |
| “Hidden creatures near a spot” | 16 |
| “Hidden creatures on the level” | 17 |
| “Flammable hazards touched” | 18 |
| “Auras on a creature” | 19 |
| “Is within the aura” | 19 |
| “Has this effect” | 19 |
| “Containers with room” | 20 |
| “Party members who can accept it” | 20 |
