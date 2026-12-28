# What each rule needs

This goes through the 54 rules in Turn of the Century, one section each: what the rule is for, what it does wrong today, what has to change in the system to make it right, and how it should work once it has. You can read any section by itself. Nothing here has been changed yet.

The app itself only runs the rules for health, gear, hazard damage, checks and saves today. What I say about the others today comes from reading them, and from running some of them on their own.

**What each part of the system is for**

- **Domain model:** what exists, the facts about it, and which events can happen.
- **Filter:** picks which ones.
- **Condition:** answers yes or no.
- **Formula:** works out a value.
- **Rule:** when an event happens, decides what happens next and publishes it.

**What you've decided, applied throughout**

- The platform records everything as it happened. Every outcome is published, with its reasons.
- Neutral creatures don't count against someone hiding.
- Temporary health adds up.
- Distance is measured between middles.
- Characters progress through rewards for objectives. Discoveries can grant objectives.
- A discovery defines who receives its objective. That objective can also be shared with party members who didn't receive it, because they were absent or weren't eligible.
- An item reward always goes into a compatible container of the player's. If there isn't one, the player is invited to give the item to another player who can accept it, chosen from a list.
- Being hit is an event. A trigger is something on the map with an area; a tripwire's area is a line. One trigger can set off several hazards.
- There are no zones. Modifier is one entity with a kind. Calculations are formulae.
- There are no forms, except when the system requires a value that cannot be derived from an entity. Effects have rules.
- The definition of an effect fully encapsulates the changes it makes directly to game state.
- There are two types of reaction: those that preempt an attack, and those that modify its efficacy. So people can react both before and after the roll. The engine doesn't have to run a preempting reaction before the attack, but it has to be able to negate the attack or roll it back if the reaction succeeds.
- The engine is responsible for ensuring that an attack never lands if a reaction prevents it. This happens in the reconciliation phase of an encounter round.
- “Reaction” is an element of planning, and it's triggered by a system event. A system implements actions, reactions and bonus actions without knowledge of how they'll be incorporated into gameplay.
- Stealth is rolled against the passive perception of the tokens within visible distance.
- People can react to any change in game state, not only to attacks. For example, overwatch: attack when a hostile target enters a designated area.
- The platform is gridless. Reach is the distance between middles, in any direction, and “diagonal” means nothing.
- When maximum health goes up, an injured creature's health goes up by the same amount. Otherwise it's like they'd been hit for that damage. It doesn't revive a creature that's down.
- A healing draught is an item, not an effect. It can grant effects, such as regeneration, and those can be put on someone who's down. Another effect, “stabilized”, can remove recurring damage from someone who's down.
- Damage that temporary health absorbs still counts as being hurt. It can break concentration and wake a sleeper.
- An attack that only puts on an effect is still rolled to hit.
- An exact tie finds something hidden, whether it's a thing or a creature, and whether by a search or by passive perception.
- A hazard's harm can linger, as burning does. It builds while someone stays in it, and keeps hurting them after they leave, less each round, until it's gone.
- Someone who's seen can pick a hiding spot as far away as their movement allows.
- An action says what it needs of its target. If they have to be next to each other, a wall between them rules it out, and usually the target has to be visible too. If the target only has to be sensed, by hearing, smell or mind, a wall might not matter.
- Keep to the simplest solution that could possibly work. If a “what if” becomes a problem at the table, deal with it then.
- Rules that are missing altogether come later.

**How to read “How it should work”**

- It describes each rule after the changes, not as it is today. For a general rule that goes away, it describes what replaces it.
- “Optional” means the fact may be missing. What happens then is right beside it.
- An effect's turn is what its own rule does as a round ends. “An effect's rule did it” means any other rule of an effect.
- Condition “…”, filter “…” and formula “…” are pieces the rule uses.
- In the scenarios, Ada, Ben and Cass are on the party's side, a ghoul is their enemy, and everyone starts with health 30 of 30 unless it says otherwise.

## Attacks

An attack goes: offered, rolled, hit or missed, damage, resolved.

### Rolling an attack

`attack.mode`

**Intent:** an attack is rolled with advantage or disadvantage, depending on the attacker, the target and who can see whom. One of each cancels out.

**Today:** the roll works, but the target's “when I'm attacked” effects only happen after the attack has landed, so they can't change the roll. Only the final result, such as “advantage”, is recorded, not what gave it. Nothing checks that the target is in range and still up, as the old app did.

**What needs to change:**

- **Domain model:** Add an Attack: its bonus to hit, damage dice, damage type, range and the effects it puts on. A weapon, an ability or bare hands gives one. The attack being made remembers its roll that counts now, whether it's been rolled again and the reactions used.
- **Events in the domain model:** New: Attack offered (the attacker, the target and the Attack); Attack negated (the attacker, the target, the Attack and what negated it); Attack resolved (the attacker, the target, the Attack, how it ended (hit, missed, negated or not made), the reason, every roll, the defense, the reactions used, and what the damage did). Needs to carry all of this: Attack declared (the attacker, the target, the Attack, and the advantage or disadvantage the GM gave); Attack rolled (the attacker, the target, the Attack, both dice, the kept die, the total and every reason for advantage or disadvantage).
- **Condition:** add “Is in range”, which takes the attacker, the target and the Attack. Range is measured between their middles.
- **Formula:** the one that combines advantage and disadvantage also gives the list of what caused each. The kept die counts rerolls and lowest dice. The attack bonus takes its bonus to hit from the Attack, not only from a weapon.
- **Filter:** nothing.
- **Rule:** when an attack is declared, check that the target is in range and not down. If not, publish Attack resolved as not made, with the reason. If so, publish Attack offered and let the target's own rules answer. If a reaction negates the attack, publish Attack resolved as negated, with the reaction as the reason. The engine makes sure a negated attack never lands, when it reconciles the round. Today that phase only settles where people end up when they move. If the attacker is still up, throw the dice and publish the roll, with its total and everything that gave advantage or disadvantage.

**How it should work**

**Triggered by:** **Attack declared**, when someone chooses to attack. The attacker makes the attack, the target is who it's aimed at, and the Attack is what they attack with.

**Reads:**

- Attacker: where they are, whether they're down, whom they can see, and modifiers that give advantage or disadvantage on their attacks.
- Target: where they are, whether they're down, whom they can see, and modifiers that give advantage or disadvantage to attacks against them.
- Attacker and target: modifiers that add to the attack roll, reroll a low die or set a lowest die.
- The Attack: its bonus to hit (optional: +0) and its range (optional: 5 ft).
- The GM's own advantage or disadvantage on this roll (optional: none).

**Decides and works out:**

1. Condition “Is down” on the target. If yes, the attack isn't made.
2. Condition “Is in range”: the distance between their middles is no more than the Attack's range. If no, it isn't made.
3. Offer the attack, and let the target's own rules answer. They can add advantage or disadvantage to this roll, or negate the attack. A negated attack ends here and never lands.
4. Condition “Is down” on the attacker, in case an answer dropped them. If yes, it isn't made.
5. Condition “Can see”, both ways. Not seeing the target gives disadvantage. Not being seen by them gives advantage.
6. Formula that combines advantage and disadvantage: first what the target's own modifiers give, then that with everything else. One of each cancels out, however many there are.
7. Throw two d20. Keep the higher with advantage, the lower with disadvantage, otherwise the first. Apply rerolls and lowest dice.
8. Formula “Attack bonus”: Might, the Attack's bonus and other modifiers. Add it to the kept die.

**Changes and publishes:**

- Every attack that gets past steps 1 and 2: **Attack offered**, with the attacker, the target and the Attack.
- Rolled: **Attack rolled**, with both dice, the kept die, the total and every reason for advantage or disadvantage.
- Not made: **Attack resolved**, saying it wasn't made and why: the target is already down, out of range, or the attacker went down first. No dice are thrown.
- Negated: **Attack resolved**, saying it was negated and by which reaction. The target loses no health and gets none of its effects. The offer, the reaction and any dice already thrown stay on the record.

**Scenarios:**

- *Normal:* Ada (Might 16, so +3) attacks a ghoul (defense 12) with a sword (+2 to hit, 1d8 slashing). She's 5 ft away and the dice are 10 and 4. Total 10 + 3 + 2 = 15. Attack offered, then Attack rolled with 15.
- *Boundary:* Exactly 5 ft away with a 5 ft range: in range.
- *Boundary:* The GM gives advantage, but Ada can't see the ghoul. They cancel out, so with dice 3 and 15 the first counts: total 8. Both reasons are recorded.
- *Boundary:* The ghoul uses its reaction to step out of the way, and passes its save: Attack resolved, negated, “stepped out of the way”. It has 30 health and still has 30.
- *Failure:* The ghoul is 6 ft away and the range is 5 ft: Attack resolved, not made, “out of range”.
- *Failure:* The ghoul is at health 0: Attack resolved, not made, “already down”.
- *Failure:* An answer to the offer drops Ada to 0: Attack resolved, not made, “Ada went down first”.

### Letting the target react to an attack roll

`attack.stands`

**Intent:** before a roll counts, the target can react to it, for example by making the attacker roll again.

**Today:** if the target has any effect that reacts to being about to be hit, the attack disappears: no hit, no miss, no message. The rule that should answer never runs.

**What needs to change:**

- **Domain model:** An effect or an ability can have rules of its own, which run while it's on someone. The attack being made remembers its roll that counts now, whether it's been rolled again and the reactions used. Creature says whether its reaction is used this round, and effects can stop someone reacting.
- **Events in the domain model:** New: Attack rerolled (the attacker, the target, both rolls, which one counts and what caused it); Reaction used (who used it, what for, and what it answered). Needs to carry all of this: Attack rolled (the attacker, the target, the Attack, both dice, the kept die, the total and every reason for advantage or disadvantage).
- **Condition:** add “Attack hits”, which takes the die, the total, the target's defense and the attacker's critical range. Add “Has a reaction left”, which takes a creature.
- **Filter and formula:** nothing.
- **Rule:** remove this one. An attack no longer waits for a special answer. The target's own rules react to the roll first; whatever roll then counts is checked against their defense.

**How it should work**

**Triggered by:** **Attack rolled**. The target is the one who can react, and the attacker is the one they react to. The Attack and the roll come with it. The example here is an effect on the target: “when I'm about to be hit, I use my reaction to make them roll again”.

**Reads:**

- The roll: its dice, its total and what gave advantage or disadvantage.
- Target: defense, whether they're down, and whether their reaction is used this round.
- Attacker: attack bonus and critical range (optional: 20).

**Decides and works out:**

1. Condition “Is down” on the target. If yes, nobody reacts.
2. Condition “Attack hits”. If no, there's nothing to react to.
3. Condition “Has a reaction left”. If no, the roll stands.
4. Use the reaction and throw the attack again in the same way. The lower total counts.
5. Deciding whether the attack hits comes after all the target's own rules, using whichever roll now counts.

**Changes and publishes:**

- Reacted: the target's reaction is used and the attack's roll is replaced if the new one is lower. **Reaction used**, then **Attack rerolled** with both rolls and which one counts.
- Not reacted: nothing changes. The attack carries on with its first roll.

**Scenarios:**

- *Normal:* The attack total is 15 against defense 12. The target reacts and the new total is 9. Attack rerolled says 15 and 9, and 9 counts, so the attack misses.
- *Boundary:* The new total is also 15: the first roll stays, and it still hits.
- *Boundary:* The new total is exactly 12 against defense 12: 12 counts, and it still hits.
- *Boundary:* The target has no effect that reacts: the attack goes straight on to being decided.
- *Failure:* Their reaction is already used: no second roll. 15 counts and hits.
- *Failure:* The first total is 11: it misses anyway, so the reaction isn't used.

### Deciding whether an attack hits

`attack.resolve`

**Intent:** a natural 1 misses, a critical always hits, and otherwise the total must reach the target's defense.

**Today:** hits and misses come out right for weapons. An ability's own bonus to hit is ignored, and so are effects that reroll or raise a low die. A miss doesn't record the weapon, and neither result records the defense it was compared with.

**What needs to change:**

- **Domain model:** Add an Attack: its bonus to hit, damage dice, damage type, range and the effects it puts on. A weapon, an ability or bare hands gives one. The attack being made remembers its roll that counts now, whether it's been rolled again and the reactions used.
- **Events in the domain model:** New: Attack resolved (the attacker, the target, the Attack, how it ended (hit, missed, negated or not made), the reason, every roll, the defense, the reactions used, and what the damage did). Needs to carry all of this: Attack rolled (the attacker, the target, the Attack, both dice, the kept die, the total and every reason for advantage or disadvantage); Attack hit (the attacker, the target, the Attack, the total, the defense and whether it's a critical).
- **Condition:** add “Attack hits”, which takes the die, the total, the target's defense and the attacker's critical range.
- **Filter and formula:** nothing.
- **Rule:** say on the rule itself that it runs after the target's own rules have answered the roll. Then ask “Attack hits”. If it does, publish Attack hit. If not, publish Attack resolved as a miss, with the reason.

**How it should work**

**Triggered by:** **Attack rolled**, after the target's own rules have answered it. The attacker, the target and the Attack take part.

**Reads:**

- The roll that counts now: its kept die and its total.
- Target: defense as it is now, including anything a reaction just added, and whether they're immune to criticals (optional: they aren't).
- Attacker: critical range (optional: 20).

**Decides and works out:**

1. If the kept die is 1, it misses.
2. If the kept die is in the critical range, it hits.
3. Otherwise, formula “Defense”, and it hits if the total is at least that. Steps 1 to 3 are the condition “Attack hits”.
4. A hit in the critical range is a critical, unless the target is immune to criticals.

**Changes and publishes:**

- Hit: **Attack hit**, with the total, the defense and whether it's a critical.
- Miss: **Attack resolved**, saying it missed, why (a natural 1, or below their defense), every roll, the defense and the reactions used. No damage.

**Scenarios:**

- *Normal:* Kept die 10, total 15 against defense 12: Attack hit, not a critical.
- *Normal:* Kept die 6, total 11 against defense 12: Attack resolved, missed, “11 against defense 12”.
- *Boundary:* Total exactly 12 against defense 12: hits.
- *Boundary:* A natural 20 with a total of 25 against defense 30: hits, and is a critical. If the target is immune to criticals, it still hits but isn't one.
- *Failure:* A natural 1 with a total of 6 against defense 5: misses, “a natural 1”.

### Dealing damage with a hit

`attack.damage`

**Intent:** a hit deals the weapon's or ability's damage. A critical throws the damage dice twice.

**Today:** it only knows weapons and bare hands (1d4). An ability's damage, extra damage from effects and effects that come with a hit are all lost. Only the total is recorded, not the dice.

**What needs to change:**

- **Domain model:** Add an Attack: its bonus to hit, damage dice, damage type, range and the effects it puts on. A weapon, an ability or bare hands gives one.
- **Events in the domain model:** New: Attack resolved (the attacker, the target, the Attack, how it ended (hit, missed, negated or not made), the reason, every roll, the defense, the reactions used, and what the damage did). Needs to carry all of this: Attack hit (the attacker, the target, the Attack, the total, the defense and whether it's a critical); Damage dealt (who or what dealt it, the target, each part's dice, amount and type, what a save took off, and whether it was an effect's turn or an effect's rule); Effect offered (who it's for, the effect, who caused it, where it came from, and whether another save has already decided it).
- **Filter:** add “Extra damage on a hit”: the attacker's and the target's modifiers that add damage to this attack.
- **Formula:** damage takes its dice from the Attack and adds the extra damage.
- **Condition:** nothing.
- **Rule:** when an attack hits, throw the damage dice and deal the damage as one hit, extra damage included. If the target is still up, offer the Attack's effects. Then publish Attack resolved, with the dice, what resistance took off and the health lost.

**How it should work**

**Triggered by:** **Attack hit**. The attacker deals the damage, the target takes it, and the Attack says how much.

**Reads:**

- The Attack: damage dice, damage type (optional: none, so no resistance applies) and the effects it puts on (optional: none).
- Attacker: Might, and modifiers that change their damage or add extra damage when they hit.
- Target: modifiers that add extra damage when they're hit, whether they come from this attacker or anyone.
- Whether the hit is a critical.

**Decides and works out:**

1. Throw the damage dice, twice for a critical.
2. Formula “Damage”: dice, Might and modifiers, at least 1. Then apply what sets, limits or multiplies it.
3. Filter “Extra damage on a hit”. Throw each one once, even on a critical. Each keeps its own damage type.
4. Deal all of it as one hit.
5. Condition “Is down” on the target. If no, offer each of the Attack's effects. Their saves share one throw.
6. Finish the attack, with what the target took.

**Changes and publishes:**

- **Damage dealt**, with each part's dice, amount and type.
- For each effect, unless the target is down: **Effect offered**, with who caused it and that it came from this Attack.
- Always, last: **Attack resolved**, saying it hit, every roll, the damage thrown, what resistance took off and the health lost.

**Scenarios:**

- *Normal:* Ada's sword (1d8, Might +3) rolls 5: 8 slashing. The ghoul goes from health 30 to 22. Attack resolved: hit, 8 damage.
- *Boundary:* A critical rolls 4 and 6: 4 + 6 + 3 = 13.
- *Boundary:* Bare hands (1d4) roll 1 with Might −2: −1 becomes 1.
- *Boundary:* The hit does 8 slashing plus 4 extra fire and the target is immune to fire: 8 gets through.
- *Boundary:* An Attack with no damage dice: Attack resolved says it hit with no damage, and its effects are still offered.
- *Failure:* The target is immune to slashing: 8 is dealt and 0 gets through. Attack resolved: hit, no damage, “immune to slashing”.

## Damage and health

### Taking damage

`damage.apply`

**Intent:** after resistance, damage comes off temporary health first, then health, and never goes below 0.

**Today:** the math is right. Only the new health is recorded, so what resistance and temporary health took off is lost.

**What needs to change:**

- **Domain model:** damage can have several parts, each with its own type, so that each meets its own resistance.
- **Events in the domain model:** New: Damage taken (the target, who or what dealt it, what was dealt, what resistance took off, what temporary health absorbed and what health was lost); Was hurt (who was hurt, by whom or what, how much got through, how much was healed back at the same moment, and whether an effect's rule did it). Needs to carry all of this: Damage dealt (who or what dealt it, the target, each part's dice, amount and type, what a save took off, and whether it was an effect's turn or an effect's rule); Health changed (the creature, health, temporary health and maximum health before and after, the cause, and what the maximum cut off).
- **Formula:** name the one that works out health after damage: temporary health first, then health, never below 0.
- **Filter and condition:** nothing.
- **Rule:** when damage is dealt, work out what's left of each part, change the creature's health and publish Health changed and Damage taken. If anything got through, publish Was hurt, unless an effect's turn did it: the round's end does that once for all of them.

**How it should work**

**Triggered by:** **Damage dealt**. The target takes it. Whoever or whatever dealt it is named if there is one (optional: a hazard with no owner has nobody).

**Reads:**

- Target: health, temporary health, and modifiers for resistance, weakness and immunity.
- The damage: each part's amount and type (optional: no type means no resistance applies).
- Whether it was an effect's turn, or an effect's rule, that dealt it (optional: neither).

**Decides and works out:**

1. For each part, formula “Resistance level”. Immune beats everything. Resistant and vulnerable cancel out.
2. Formula “Damage after resistance”: none if immune, half rounded down if resistant, double if vulnerable.
3. Add the parts together.
4. Formula “Health after damage”: temporary health first, then health, never below 0.
5. Say they were hurt if anything got through. An effect's turn at the end of a round waits, so that they're hurt once for all of them.

**Changes and publishes:**

- The target's health and temporary health change: **Health changed**, with both before and after and the cause.
- **Damage taken**, with what was dealt, what resistance took off, what temporary health absorbed and what health was lost.
- If anything got through, except in an effect's turn: **Was hurt**, with how much and from what.

**Scenarios:**

- *Normal:* Health 5, temporary health 3, damage 8: temporary health 0, health 0. All three events are published. Damage taken says 3 absorbed and 5 lost.
- *Boundary:* Health 5, temporary health 3, damage 7: temporary health 0, health 1.
- *Boundary:* Resistant to fire, 7 fire: 3 gets through. With 1 fire, 0 gets through, so Was hurt isn't published.
- *Boundary:* Health already 0, damage 4: health stays 0. Damage taken says 4 got through and 0 health was lost.
- *Failure:* Immune to fire, 40 fire: health stays 30. Damage taken says 40 dealt and 40 taken off, “immune to fire”. Was hurt isn't published.

### Healing

`heal.apply`

**Intent:** healing raises health up to the maximum and leaves temporary health alone.

**Today:** it works. The record doesn't say that healing caused the change, or that the maximum cut it short.

**What needs to change:**

- **Domain model:** only the events below.
- **Events in the domain model:** Needs to carry all of this: Healing given (the target, the amount, its dice, and who or what gave it); Health changed (the creature, health, temporary health and maximum health before and after, the cause, and what the maximum cut off).
- **Filter, condition and formula:** nothing.
- **Rule:** fill those in when publishing it.

**How it should work**

**Triggered by:** **Healing given**. The target is healed. The healer is named if there is one (optional: an effect or the GM may be the cause instead).

**Reads:**

- Target: health and maximum health.
- The amount, and what caused it.

**Decides and works out:**

1. Formula “Health after healing”: health plus the amount, no more than the maximum.
2. What's over the maximum is cut off and recorded.

**Changes and publishes:**

- The target's health changes: **Health changed**, with health before and after, the cause and how much was cut off. Temporary health stays as it is.

**Scenarios:**

- *Normal:* Health 20 of 30, healing 8: health 28, nothing cut off.
- *Boundary:* Health 22 of 30, healing 8: exactly 30, nothing cut off.
- *Boundary:* Health 25 of 30, healing 8: health 30, 3 cut off.
- *Boundary:* Health 0, healing 4: health 4, and they're no longer down.
- *Failure:* Health already 30 of 30, healing 8: health stays 30. Health changed says 8 were cut off.
- *Failure:* An amount below 0: the app turns it away with “Give a whole number, 0 or more.” before the rule runs.

### Gaining temporary health

`temporary.apply`

**Intent:** new temporary health is added to what they already have.

**Today:** it replaces what they have, even with less. The system's own notes and example say that's correct, so they're wrong too.

**What needs to change:**

- **Domain model:** only the events below.
- **Events in the domain model:** Needs to carry all of this: Temporary health given (the target, the amount, and who or what gave it); Health changed (the creature, health, temporary health and maximum health before and after, the cause, and what the maximum cut off).
- **Filter, condition and formula:** nothing.
- **Rule:** add the new amount to their temporary health. Correct the note and the example that say it doesn't add up.

**How it should work**

**Triggered by:** **Temporary health given**. The target gains it. The giver is named if there is one (optional: an effect or the GM may be the cause instead).

**Reads:**

- Target: temporary health.
- The amount, and what caused it.

**Decides and works out:**

1. Formula: temporary health now, plus the amount. There's no maximum.

**Changes and publishes:**

- The target's temporary health changes: **Health changed**, with temporary health before and after and the cause. Health stays as it is.

**Scenarios:**

- *Normal:* Temporary health 4, given 3: temporary health 7.
- *Boundary:* Temporary health 0, given 3: 3.
- *Boundary:* Given 0: nothing is added, and Health changed says so.
- *Boundary:* Health 0, given 3: temporary health 3. They're still down, and aren't announced as going down again.
- *Failure:* An amount below 0: the app turns it away with “Give a whole number, 0 or more.” before the rule runs.

### Restoring to full health

`restore.apply`

**Intent:** restoring brings health back to the maximum.

**Today:** it works. The record doesn't say what caused it or how much was restored.

**What needs to change:**

- **Domain model:** only the events below.
- **Events in the domain model:** Needs to carry all of this: Health restored (the target and what caused it); Health changed (the creature, health, temporary health and maximum health before and after, the cause, and what the maximum cut off).
- **Filter, condition and formula:** nothing.
- **Rule:** fill those in when publishing it.

**How it should work**

**Triggered by:** **Health restored**. The target is brought back to full health.

**Reads:**

- Target: health and maximum health.
- What caused it.

**Decides and works out:**

1. Set health to the maximum.

**Changes and publishes:**

- The target's health changes: **Health changed**, with health before and after and the cause. Temporary health stays as it is.

**Scenarios:**

- *Normal:* Health 12 of 30, temporary health 2: health 30, temporary health 2.
- *Boundary:* Health already 30 of 30: stays 30, and Health changed says 0 were restored.
- *Boundary:* Health 0: health 30, and they're no longer down.
- *Failure:* None. Nothing can stop it, and it has no amount to get wrong.

### Going down

`health.down`

**Intent:** someone whose health reaches 0 is down.

**Today:** it announces that they're down again every time their health changes at 0, for example when they're given temporary health.

**What needs to change:**

- **Domain model:** only the events below.
- **Events in the domain model:** Needs to carry all of this: Health changed (the creature, health, temporary health and maximum health before and after, the cause, and what the maximum cut off).
- **Filter, condition and formula:** nothing.
- **Rule:** when health changes, publish that they're down only if health is now 0 and wasn't before.

**How it should work**

**Triggered by:** **Health changed**. The creature whose health changed takes part.

**Reads:**

- Health before and after the change, both from the event.

**Decides and works out:**

1. If health is 0 now and was more than 0 before, they've just gone down.

**Changes and publishes:**

- They went down: **Went down**, with who.
- Otherwise nothing changes and nothing is published.

**Scenarios:**

- *Normal:* Health goes from 5 to 0: Went down.
- *Boundary:* Health goes from 5 to 1: nothing.
- *Boundary:* Health was 0 and still is, because they were given 3 temporary health: nothing.
- *Boundary:* Healed from 0 to 4 and then hurt to 0 again: Went down a second time, because it's a new fall.
- *Failure:* None. It only notices what has already happened.

## Gear

### Putting an item somewhere

`gear.place`

**Intent:** an item can go somewhere only if it fits, and if it can't, the first reason is given.

**Today:** the checks are right, and the first reason is given to whoever asked. The refusal itself isn't recorded, so it breaks the principle that everything is recorded.

**What needs to change:**

- **Domain model:** only the events below.
- **Events in the domain model:** New: Item placement refused (the item, where it was meant to go and the reason).
- **Filter, condition and formula:** nothing.
- **Rule:** publish the refusal, with its reason. Nothing else changes.

**How it should work**

**Triggered by:** **Item placement asked**, when someone tries to put an item somewhere. The owner's gear, the item and the place take part.

**Reads:**

- The owner's gear: what's in each slot and container, and which slots their body has.
- The item: the slots it fits, how many hands it takes, how many make a stack, its size, and whether it's a container.
- How many of it, and where it should go: a slot, or a container in one.
- Where it comes from (optional: missing means it isn't in their gear yet).

**Decides and works out:**

1. Is it an item in this campaign?
2. Does their body have that slot?
3. Would it go inside itself?
4. For a slot: does the item fit that slot, is the slot empty, is the stack small enough, and are enough hands free?
5. For a container: is it there, is it a container, is a container going in smaller than it, and formula “Room”: do they all fit?
6. The first “no” is the answer. The rest aren't checked.

**Changes and publishes:**

- Allowed: **Item placement allowed**, with the item, how many and where. The platform then moves it.
- Refused: **Item placement refused**, with the item, where, and the first reason. Nothing moves.

**Scenarios:**

- *Normal:* A torch into an empty off hand: allowed.
- *Boundary:* A belt pouch holds 2 stacks of 20 coins and has 15 in it. 25 more is exactly 40: allowed.
- *Failure:* 26 more coins: refused, “The Belt pouch is full.”
- *Failure:* A two-handed great axe into the main hand with a torch in the off hand: refused, “Both hands are full.”
- *Failure:* An item that isn't in the campaign: refused, “That item isn't in this campaign.”

## Concentration

### Going down breaks concentration

`concentration.downed`

**Intent:** someone who goes down stops concentrating.

**Today:** it works for characters. The model doesn't let a GM's creature concentrate.

**What needs to change:**

- **Domain model:** What someone is concentrating on belongs to Creature. Today only characters have it, so a GM's creature can't concentrate.
- **Events in the domain model:** Needs to carry all of this: Concentration broken (the caster, why, the effects they were keeping up, and the new effect they're turning to, if any).
- **Condition:** add “Is concentrating”, which takes a creature.
- **Filter and formula:** nothing.
- **Rule:** when someone goes down, ask “Is concentrating”. If they are, publish that their concentration broke because they went down.

**How it should work**

**Triggered by:** **Went down**. The creature who went down takes part.

**Reads:**

- Creature: what they're concentrating on (optional: nothing).

**Decides and works out:**

1. Condition “Is concentrating”. If no, nothing happens.

**Changes and publishes:**

- They stop concentrating: **Concentration broken**, with who, “they went down”, and every effect they were keeping up.

**Scenarios:**

- *Normal:* Cass keeps up Bless and goes from health 5 to 0: Concentration broken, “went down”, naming Bless. No save.
- *Boundary:* She keeps up the same Bless on two people: one Concentration broken, naming both.
- *Boundary:* She isn't concentrating: nothing.
- *Failure:* None. Going down always breaks it, with no roll.

### Keeping concentration when hurt

`concentration.check`

**Intent:** someone hurt while concentrating makes a Fortitude save or loses it. The DC is 10, or half the damage if that's higher.

**Today:** it uses the damage before resistance, so someone immune to the damage still has to save. The server also rolls for a player who's there.

**What needs to change:**

- **Domain model:** What someone is concentrating on belongs to Creature. Today only characters have it, so a GM's creature can't concentrate.
- **Events in the domain model:** New: Was hurt (who was hurt, by whom or what, how much got through, how much was healed back at the same moment, and whether an effect's rule did it). Needs to carry all of this: Concentration broken (the caster, why, the effects they were keeping up, and the new effect they're turning to, if any); Save asked (who has to save, the attribute, the difficulty, what it's about, and the attack or hazard it came from).
- **Condition:** add “Is concentrating”, which takes a creature.
- **Formula:** add “Concentration difficulty”: half of what got through, less what was healed back, and at least 10.
- **Filter:** nothing.
- **Rule:** listen for Was hurt instead of damage dealt. If they're concentrating and aren't down, ask for the save in the way that waits for a present player. On a fail, publish that their concentration broke and why. This one rule also covers the end of a round.

**How it should work**

**Triggered by:** **Was hurt**. The creature who was hurt takes part.

**Reads:**

- Creature: what they're concentrating on (optional: nothing), whether they're down, and their Fortitude save.
- How much got through, and how much was healed back at the same moment (optional: none).

**Decides and works out:**

1. Condition “Is concentrating”. If no, nothing happens.
2. Condition “Is down”. If yes, nothing happens here: going down has already broken it.
3. What got through, less what was healed back. If none is left, nothing happens.
4. Formula “Concentration difficulty”: half of that, rounded down, and at least 10.
5. Ask for a Fortitude save against it.

**Changes and publishes:**

- Asked: **Save asked**, with Fortitude, the difficulty and “keeping concentration”.
- Pass: nothing more changes. The save's own result is the record.
- Fail: they stop concentrating. **Concentration broken**, with who, “failed the save”, the total and the difficulty, and every effect they were keeping up.

**Scenarios:**

- *Normal:* Cass (Fortitude +2) is hurt for 9, so the difficulty is 10. She rolls 12: total 14, and keeps concentrating.
- *Boundary:* She rolls 8: total exactly 10. She keeps it.
- *Boundary:* Hurt for 21: difficulty 10. Hurt for 22: difficulty 11.
- *Boundary:* Resistant to fire and dealt 40: 20 gets through, so the difficulty is 10, not 20.
- *Boundary:* Temporary health absorbs all 9: she still saves.
- *Boundary:* A reaction negates the attack that would have hurt her: it never lands, so she's still concentrating.
- *Failure:* She rolls 7: total 9 against 10. Concentration broken, “failed the save”.
- *Failure:* An effect makes her fail Fortitude saves: no roll. Concentration broken, naming that effect.

### Ending what concentration kept up

`concentration.release`

**Intent:** when concentration breaks, everything it kept up ends, on everyone.

**Today:** the rule is right, but it relies on a hidden list from the platform that the canvas can't show.

**What needs to change:**

- **Domain model:** Add “effect on a creature”: which effect, who it's on, who caused it, how many rounds are left, and the aura or hazard it came from. What someone is concentrating on belongs to Creature. Today only characters have it, so a GM's creature can't concentrate. Add Level, with the creatures on it. Today the app hands rules an empty list of creatures.
- **Events in the domain model:** Needs to carry all of this: Concentration broken (the caster, why, the effects they were keeping up, and the new effect they're turning to, if any).
- **Filter:** add “Effects kept up by”: every effect that needs concentration and was caused by this creature, whoever it's on.
- **Condition and formula:** nothing.
- **Rule:** when concentration breaks, end each of those effects, except one they're turning to now.

**How it should work**

**Triggered by:** **Concentration broken**. The caster is the one who stopped, and everyone who has one of the effects takes part.

**Reads:**

- Caster: who they are.
- Every effect on a creature on the level: who caused it, and whether it needs concentration.
- Why it broke, and the new effect they're turning to (optional: none).

**Decides and works out:**

1. Filter “Effects kept up by” the caster. It leaves out effects that last only while someone is within an aura or a hazard.
2. If they're turning to a new effect, leave that one out.

**Changes and publishes:**

- Each of those effects comes off whoever has it: **Effect ended** for each, with who had it, the effect and “concentration broke”.

**Scenarios:**

- *Normal:* Cass's Bless is on Ada and Ben. Her concentration breaks: Effect ended for Ada and Effect ended for Ben.
- *Boundary:* Her Bless on Ben has already run out: only Ada's ends.
- *Boundary:* Someone else's Bless on Ada stays.
- *Failure:* None. Once concentration breaks, nothing can keep the effects on. If there are none left, nothing is published.

### Keeping concentration through damage over time

`concentration.afterTick`

**Intent:** effects that hurt someone at the end of a round lead to one concentration save, for all the health lost at once.

**Today:** the server rolls for a player who's there. The health they had before the effects is kept only for characters.

**What needs to change:**

- **Domain model:** What someone is concentrating on belongs to Creature. Today only characters have it, so a GM's creature can't concentrate. Health as the round ends belongs to Creature too.
- **Events in the domain model:** New: Was hurt (who was hurt, by whom or what, how much got through, how much was healed back at the same moment, and whether an effect's rule did it). Needs to carry all of this: Concentration broken (the caster, why, the effects they were keeping up, and the new effect they're turning to, if any); Save asked (who has to save, the attribute, the difficulty, what it's about, and the attack or hazard it came from).
- **Condition:** add “Is concentrating”, which takes a creature.
- **Formula:** add “Concentration difficulty”: half of what got through, less what was healed back, and at least 10.
- **Filter:** nothing.
- **Rule:** remove this one. When everyone's effects have had their turn, each creature that was hurt gets one Was hurt for all of it. The rule for keeping concentration when hurt answers that, so there's one save and never two.

**How it should work**

**Triggered by:** **Was hurt**, which is published once for each creature after everyone's effects have had their turn at the end of a round. The rule for keeping concentration when hurt hears it, so this one isn't needed.

**Reads:**

- Creature: what they're concentrating on (optional: nothing), whether they're down, and their Fortitude save.
- How much all their effects did together, and how much they healed back (optional: none).

**Decides and works out:**

1. Condition “Is concentrating”, then “Is down”. Stop if they aren't concentrating or are down.
2. What got through, less what was healed back. If none is left, there's no save.
3. Formula “Concentration difficulty”: half of that, rounded down, and at least 10.
4. Ask for one Fortitude save.

**Changes and publishes:**

- Asked: **Save asked**, once, with Fortitude, the difficulty and “keeping concentration”.
- Pass: nothing more changes.
- Fail: they stop concentrating. **Concentration broken**, with “failed the save” and every effect they were keeping up.

**Scenarios:**

- *Normal:* Burning does 5 to Cass and Poisoned does 6: 11 in all, so one save against 10. With Fortitude +2 she rolls 9: total 11, and keeps it.
- *Boundary:* 22 in all: difficulty 11.
- *Boundary:* 5 done and 5 healed back in the same round: no save.
- *Failure:* She rolls 7: total 9 against 10. Concentration broken.
- *Failure:* The effects take her to 0: going down breaks it, with no save.

## Effects on creatures

### Putting an effect on someone

`effect.offer`

**Intent:** an effect lands at once, unless it allows a save first.

**Today:** it works up to asking for the save. The save doesn't carry which effect it's about, except inside a piece of text, so the result can't be matched to it.

**What needs to change:**

- **Domain model:** Effect lists its landing save's difficulty, whether it needs concentration, and what happens when it's put on again (start over, stack up to a limit, or no change). Add “effect on a creature”: which effect, who it's on, who caused it, how many rounds are left, and the aura or hazard it came from. What someone is concentrating on belongs to Creature. Today only characters have it, so a GM's creature can't concentrate.
- **Events in the domain model:** Needs to carry all of this: Concentration broken (the caster, why, the effects they were keeping up, and the new effect they're turning to, if any); Effect offered (who it's for, the effect, who caused it, where it came from, and whether another save has already decided it); Effect applied (who has it, the effect, who caused it, its rounds, where it came from and whether a save halved it); Effect resisted (who resisted it, the effect, where it came from and why); Save asked (who has to save, the attribute, the difficulty, what it's about, and the attack or hazard it came from).
- **Filter, condition and formula:** nothing.
- **Rule:** when an effect is offered, put it on if it allows no save or another save has already decided it. Otherwise ask for the save. The effect's own rule says what a pass and a fail do. If they already have it, do what the effect says. If it needs concentration, end what the caster was keeping up before.

**How it should work**

**Triggered by:** **Effect offered**. The creature it's for takes part, and whoever caused it (optional: nobody, such as from a trap).

**Reads:**

- Effect: the save as it lands (optional: none, so it lands), its difficulty, its duration, whether it needs concentration, and what happens when it's put on again (start over, stack up to a limit, or no change).
- Creature: the effects already on them.
- Whoever caused it: what they're concentrating on (optional: nothing).
- Where it came from: an Attack, an aura or a hazard (optional: none of them).
- Whether another save has already decided it (optional: it hasn't).

**Decides and works out:**

1. If it allows a save as it lands and no other save has decided it, ask for that save and wait. A pass goes to “Saving against an effect as it lands”.
2. If it's already on them, do what the effect says: start its rounds over, add another, or make no change. At the stacking limit, the new one replaces the one with the fewest rounds left.
3. Formula “Duration in rounds”: rounded up. A permanent effect has none, and an instant one doesn't stay.
4. If it needs concentration and whoever caused it is keeping up a different effect, that one ends first.

**Changes and publishes:**

- Save needed: **Save asked**, with the attribute, the difficulty and which effect it's about.
- It lands: the effect is on them. **Effect applied**, with who, who caused it, the effect, its rounds and where it came from.
- It takes over someone's concentration: **Concentration broken**, with “now concentrating on” the new effect.
- No change: **Effect resisted**, with “already on them”.

**Scenarios:**

- *Normal:* Poisoned lasts 3 rounds and allows no save: Effect applied to Ben, 3 rounds.
- *Boundary:* It allows a Fortitude save against 12 and Ben (+0) rolls 11: it lands.
- *Boundary:* 1 minute is 10 rounds. 10 seconds is 2 rounds, rounded up.
- *Boundary:* Ben has 1 round of Poisoned left and it starts over: 3 rounds, not 4.
- *Boundary:* Ben is down and gets Regeneration from a healing draught: it still lands.
- *Failure:* Ben is already poisoned and the effect says “no change”: Effect resisted, “already on them”. His rounds stay as they were.

### Saving against an effect as it lands

`effect.landResult`

**Intent:** failing the save puts the effect on. Passing avoids it, or halves its duration if the effect says so.

**Today:** it never runs, so nothing happens when the save comes in. It also looks for a “part on a save” field that no effect has.

**What needs to change:**

- **Domain model:** An effect has rules of its own. What passing its save does is in one of them.
- **Events in the domain model:** New: Save resolved (who saved, pass or fail, the dice, the total, the difficulty, what it's about, every reason, and what made it fail automatically). Needs to carry all of this: Effect applied (who has it, the effect, who caused it, its rounds, where it came from and whether a save halved it); Effect resisted (who resisted it, the effect, where it came from and why).
- **Filter, condition and formula:** nothing.
- **Rule:** remove this general rule. Each effect that allows a save as it lands gets its own rule, which listens for Save resolved. On a fail, it puts the effect on. On a pass, it publishes that it was resisted, or puts it on for half as long.

**How it should work**

**Triggered by:** **Save resolved**, for a save about an effect landing. The creature who saved takes part, and whoever caused the effect (optional: nobody).

**Reads:**

- The save: pass or fail, its total, its difficulty and which effect it's about.
- Effect: its duration.

**Decides and works out:**

1. On a fail, put it on for its full duration.
2. On a pass, an effect whose rule avoids it doesn't land.
3. On a pass, an effect whose rule halves it uses formula “Half duration”: half its rounds, rounded down, and at least 1. A permanent effect stays permanent.

**Changes and publishes:**

- Fail: the effect is on them. **Effect applied**, with its full rounds.
- Pass, avoided: nothing changes. **Effect resisted**, with the total, the difficulty and “passed the save”.
- Pass, halved: the effect is on them. **Effect applied**, with half its rounds and that a save halved it.

**Scenarios:**

- *Normal:* Poisoned (3 rounds, Fortitude 12, passing avoids it). Ben totals 9: Effect applied, 3 rounds.
- *Normal:* Ben totals 15: Effect resisted.
- *Boundary:* Ben totals exactly 12: a pass.
- *Boundary:* Passing halves it: 3 rounds become 1, and 1 round stays 1.
- *Failure:* An effect makes Ben fail Fortitude saves: no roll. Effect applied, 3 rounds, and the save says why it failed.

### Running effects at the end of a round

`effect.tick`

**Intent:** at the end of each round, every creature's effects take their turn.

**Today:** the rule is right, but in play the app gives it no creatures and no effects, so nothing happens.

**What needs to change:**

- **Domain model:** Add Level, with the creatures on it. Today the app hands rules an empty list of creatures. Add “effect on a creature”: which effect, who it's on, who caused it, how many rounds are left, and the aura or hazard it came from. Health and temporary health as the round ends belong to Creature.
- **Events in the domain model:** New: Was hurt (who was hurt, by whom or what, how much got through, how much was healed back at the same moment, and whether an effect's rule did it).
- **Filter, condition and formula:** nothing.
- **Rule:** when a round ends, go through the creatures on the level, and each one's effects. Then publish Was hurt once for each creature the effects hurt.

**How it should work**

**Triggered by:** **Round ended**. Every creature on the level with an effect takes part.

**Reads:**

- Level: the creatures on it.
- Each creature: the effects on them (optional: none), and their health and temporary health as the round ends.

**Decides and works out:**

1. Remember each creature's health and temporary health.
2. Go through the creatures, and each one's effects, one at a time.
3. When all are done, find who was hurt by them, how much got through in all, how much was healed back, and which effects did it.

**Changes and publishes:**

- For each effect: **Effect's turn**, with who has it and the effect on them.
- After all of them, for each creature that was hurt: **Was hurt**, once, with the totals and the effects that did it.

**Scenarios:**

- *Normal:* Ben has Burning (does 5) and Regrowth (heals 2). Each gets its turn: health 30 to 25 to 27. Then one Was hurt: 5 got through, 2 healed back.
- *Boundary:* The first effect takes Ben to 0: his other effects still have their turn. If one heals 2, he's at 2 and no longer down.
- *Boundary:* An effect that's worn off this round has had its turn first.
- *Failure:* None. If nobody has an effect, nothing is published.

### Healing or hurting each round

`effect.periodic`

**Intent:** each round an effect heals or damages. Its damage can allow a save (DC 12 unless set) that leaves part of it.

**Today:** the server rolls the save for a player who's there. Healing isn't recorded as healing, or as coming from the effect. The damage dice aren't recorded.

**What needs to change:**

- **Domain model:** An effect has rules of its own. Only plain values stay on the effect, such as its dice, its damage type and its save's difficulty.
- **Events in the domain model:** Needs to carry all of this: Damage dealt (who or what dealt it, the target, each part's dice, amount and type, what a save took off, and whether it was an effect's turn or an effect's rule); Healing given (the target, the amount, its dice, and who or what gave it); Save asked (who has to save, the attribute, the difficulty, what it's about, and the attack or hazard it came from).
- **Formula:** the amount left after a save: what a pass leaves, rounded down.
- **Filter and condition:** nothing.
- **Rule:** remove this general rule. Each effect that heals or hurts each round gets its own rule, which listens for Effect's turn. For healing, publish healing. For damage, ask for the save in the way that waits for a present player. Then deal what's left as ordinary damage, with the dice and the save recorded.

**How it should work**

**Triggered by:** **Effect's turn**. The creature who has the effect takes part, and whoever caused it (optional: nobody).

**Reads:**

- Effect: its dice, its damage type (optional: none), its save (optional: none) and the save's difficulty (optional: 12). Whether it heals or hurts, and how much a pass leaves, is in its own rule.
- Creature: whether they're down, and their save.

**Decides and works out:**

1. Throw the effect's dice, never less than 0.
2. An effect that heals: heal that much, even if they're down.
3. An effect that hurts and has a save: condition “Is down”. If no, ask for the save. On a pass, formula “Damage after a save”: what the pass leaves, rounded down.
4. Deal what's left as ordinary damage. If it's 0, deal none.

**Changes and publishes:**

- Healing: **Healing given**, with the effect as its cause.
- Damage with a save: **Save asked**, with which effect it's about.
- Damage: **Damage dealt**, with the dice, the type, what the save took off, the effect, and that it was the effect's turn.
- The dice come to 0: nothing.

**Scenarios:**

- *Normal:* Burning rolls 5 fire with no save: Damage dealt, 5. Ben goes from 30 to 25.
- *Boundary:* Fortitude 12, total exactly 12: 5 becomes 2. Health 28.
- *Boundary:* A pass leaves none: 5 becomes 0, and no damage is dealt.
- *Boundary:* It heals 3 at health 29 of 30: health 30, 2 cut off.
- *Boundary:* Ben is down and has Regeneration, which heals 2: health 2, and he's no longer down.
- *Failure:* Fortitude 12, total 11: all 5.

### Losing health to an effect

`effect.hurt`

**Intent:** damage from an effect takes temporary health first, like any other damage.

**Today:** it works, but it repeats the ordinary damage rule. Other rules that listen for damage don't hear this kind.

**What needs to change:**

- **Domain model:** only the events below.
- **Events in the domain model:** New: Damage taken (the target, who or what dealt it, what was dealt, what resistance took off, what temporary health absorbed and what health was lost). Needs to carry all of this: Damage dealt (who or what dealt it, the target, each part's dice, amount and type, what a save took off, and whether it was an effect's turn or an effect's rule); Health changed (the creature, health, temporary health and maximum health before and after, the cause, and what the maximum cut off).
- **Filter, condition and formula:** nothing.
- **Rule:** remove this one. Effects deal ordinary damage, and the ordinary damage rule applies it.

**How it should work**

**Triggered by:** **Damage dealt**, when an effect's turn dealt it. The creature who has the effect takes the damage. The ordinary damage rule hears it, so this one isn't needed.

**Reads:**

- Creature: health, temporary health and resistances.
- The damage: its amount and type (optional: none), and that it was an effect's turn.

**Decides and works out:**

1. Formula “Damage after resistance”.
2. Formula “Health after damage”: temporary health first, then health, never below 0.

**Changes and publishes:**

- Their health and temporary health change: **Health changed**, with both before and after, and the effect as the cause.
- **Damage taken**, with what was dealt, taken off, absorbed and lost.
- They're said to be hurt later, once, when every effect has had its turn.

**Scenarios:**

- *Normal:* Burning does 5. Ben has health 30 and temporary health 3: temporary health 0, health 28.
- *Boundary:* Temporary health 5 against 5: temporary health 0, health 30.
- *Boundary:* Health 5 with no temporary health against 5: health 0, and he goes down.
- *Failure:* Ben is immune to fire: health stays 30. Damage taken says 5 dealt and 5 taken off, “immune to fire”.

### Counting an effect down

`effect.countdown`

**Intent:** an effect loses a round at each round's end and stops at none. Until then, one successful save ends it if it allows one.

**Today:** the server rolls the save for a player who's there.

**What needs to change:**

- **Domain model:** An effect has rules of its own. Add “effect on a creature”: which effect, who it's on, who caused it, how many rounds are left, and the aura or hazard it came from.
- **Events in the domain model:** Needs to carry all of this: Save asked (who has to save, the attribute, the difficulty, what it's about, and the attack or hazard it came from).
- **Condition:** add “Lasts only while within”: yes if the effect came from an aura or hazard and ends on leaving it. Those don't count down.
- **Filter and formula:** nothing.
- **Rule:** say on the rule itself that it runs after the effect has healed or hurt. When an effect takes its turn, count it down and end it at none. This part stays a general rule, because it works the same for every effect. The save isn't part of it: an effect that allows one gets its own rule, which runs after the countdown, asks for the save in the way that waits for a present player, and ends the effect on a pass.

**How it should work**

**Triggered by:** **Effect's turn**, after the effect has healed or hurt. The creature who has it takes part.

**Reads:**

- Effect on a creature: rounds left (optional: none means permanent), and whether it came from an aura or a hazard.
- Effect: its save's difficulty, if its own rule asks for one at the end of each round (optional: none does).
- Creature: whether they're down, and their save.

**Decides and works out:**

1. Condition “Lasts only while within”. If yes, stop: it doesn't count down.
2. Take a round off, unless it's permanent.
3. At 0 it ends, with no save.
4. Otherwise the effect's own rule, if it has one for this, asks for its save, unless they're down. A pass ends it.

**Changes and publishes:**

- Ran out: it comes off. **Effect ended**, with “ran out”.
- Save needed: **Save asked**, with which effect it's about.
- Passed: it comes off. **Effect ended**, with “passed the save”.
- Still on: its rounds change. **Effect counted down**, with how many are left.

**Scenarios:**

- *Normal:* Slowed has 3 rounds left and allows no save: Effect counted down, 2 left.
- *Boundary:* 1 round left: it ends as “ran out”, with no save.
- *Boundary:* Wisdom 12, total exactly 12: it ends.
- *Boundary:* A permanent effect with a save each round: no rounds come off, but they still get the save.
- *Boundary:* The holder is down: it counts down, with no save.
- *Failure:* Wisdom 12, total 11: it stays, 2 rounds left.

### Ending an effect because its holder is hurt

`effect.endOnHurt`

**Intent:** being hurt ends some effects, and gives a save against others.

**Today:** only damage from other effects does this. An attack or a hazard never does. The server also rolls for a player who's there.

**What needs to change:**

- **Domain model:** An effect has rules of its own. What being hurt does to it is in one of them.
- **Events in the domain model:** New: Was hurt (who was hurt, by whom or what, how much got through, how much was healed back at the same moment, and whether an effect's rule did it). Needs to carry all of this: Save asked (who has to save, the attribute, the difficulty, what it's about, and the attack or hazard it came from).
- **Condition:** use “Lasts only while within”, from counting an effect down.
- **Filter and formula:** nothing.
- **Rule:** remove this general rule. Each effect that ends or allows a save when its holder is hurt gets its own rule, which listens for Was hurt, whatever caused it. It checks that this effect didn't do the hurting. Then it ends the effect, or asks for the save in the way that waits for a present player and ends the effect on a pass.

**How it should work**

**Triggered by:** **Was hurt**. The creature who was hurt takes part.

**Reads:**

- Creature: whether they're down, and their save.
- Effect: its save's difficulty (optional: none, because being hurt just ends it), and whether it came from an aura or a hazard.
- Which effects did the hurting (optional: none did).

**Decides and works out:**

1. If this effect did any of the hurting, stop.
2. Condition “Lasts only while within”. If yes, stop.
3. An effect whose rule ends it when hurt: end it.
4. An effect whose rule allows a save: condition “Is down”. If no, ask for the save. A pass ends it.

**Changes and publishes:**

- Ends when hurt: it comes off. **Effect ended**, with “hurt”.
- Save needed: **Save asked**, with which effect it's about.
- Passed: it comes off. **Effect ended**, with “passed the save”.
- Failed: it stays, and the save's own result is the record.

**Scenarios:**

- *Normal:* Ben is asleep, and being hurt ends it. An attack does 4: Effect ended, “hurt”.
- *Boundary:* Held allows a Wisdom save against 13. Ben (+1) rolls 12, exactly 13: it ends.
- *Boundary:* Resistance stops all the damage: he isn't hurt, so he stays asleep.
- *Boundary:* Two effects that both end when hurt hurt him in the same round end: neither ends the other.
- *Failure:* He rolls 11, total 12 against 13: Held stays.
- *Failure:* The hit takes him to 0: he stops being asleep, but gets no save against Held.

### Shaking off an effect

`effect.shakeOff`

**Intent:** someone can spend their action on a save against each effect that allows it.

**Today:** it works on any effect that has a save, even ones not meant to be shaken off, and handles one effect only. The server rolls for a player who's there. If there's nothing to shake off, nothing says so.

**What needs to change:**

- **Domain model:** An effect has rules of its own. Being shaken off is in one of them.
- **Events in the domain model:** New: Shake-off failed (who tried, the effect if there was one, and why). Needs to carry all of this: Shake-off tried (who is trying); Save asked (who has to save, the attribute, the difficulty, what it's about, and the attack or hazard it came from).
- **Filter:** add “Effects that can be shaken off”: the creature's effects with a rule of their own for it, leaving out any that last only while within an aura or hazard.
- **Condition and formula:** nothing.
- **Rule:** each effect that can be shaken off gets its own rule, which listens for Shake-off tried. It asks for the save in the way that waits for a present player. On a pass, it ends the effect. On a fail, it publishes that it failed and why. All that's left of this general rule is to say so when there's nothing to shake off.

**How it should work**

**Triggered by:** **Shake-off tried**, when someone spends their action on it. Only they take part.

**Reads:**

- Creature: the effects on them and their saves.
- Each effect: whether it has a rule for being shaken off (optional: it doesn't), and its save's difficulty.

**Decides and works out:**

1. Filter “Effects that can be shaken off”. If there are none, it fails.
2. Each one's own rule asks for its save.
3. A pass ends that effect.

**Changes and publishes:**

- For each effect: **Save asked**, with which effect it's about.
- Passed: it comes off. **Effect ended**, with “shaken off”.
- Failed: it stays. **Shake-off failed**, with the effect, the total and the difficulty.
- None to shake off: **Shake-off failed**, with “nothing to shake off”.

**Scenarios:**

- *Normal:* Restrained needs Might 12. Ben (+2) rolls 14, total 16: Effect ended.
- *Boundary:* He rolls 10, total exactly 12: it ends.
- *Boundary:* Restrained and Webbed can both be shaken off: a save for each, and he can end one and not the other.
- *Failure:* He rolls 9, total 11: Shake-off failed, “11 against 12”.
- *Failure:* He only has an aura's effect: Shake-off failed, “nothing to shake off”.

## Dodging and helping

### Dodge

`dodge`

**Intent:** someone who beats DC 12 with d20 + Agility gives attacks against them disadvantage for the rest of the round. It uses their reaction.

**Today:** bonuses and advantage on the roll are ignored, even from someone's help. Nothing ends it when the round does. A failed dodge isn't recorded, and doesn't use the reaction as it did in the old app.

**What needs to change:**

- **Domain model:** Add a Dodging effect that lasts 1 round and gives attacks against its holder disadvantage. Creature says whether its reaction is used this round, and effects can stop someone reacting.
- **Events in the domain model:** New: Reaction used (who used it, what for, and what it answered); Dodge failed (who tried and why). Needs to carry all of this: Effect applied (who has it, the effect, who caused it, its rounds, where it came from and whether a save halved it); Save asked (who has to save, the attribute, the difficulty, what it's about, and the attack or hazard it came from).
- **Condition:** add “Has a reaction left”, which takes a creature.
- **Filter and formula:** nothing.
- **Rule:** when someone dodges, check they have a reaction left and use it. Then ask for the save in the way that waits for a present player. It's an Agility save against 12, as in the old app, so everything that helps Agility saves counts. On a pass, put Dodging on them for 1 round. Otherwise publish that it failed and why.

**How it should work**

**Triggered by:** **Dodge declared**. The one dodging takes part.

**Reads:**

- Creature: whether they're down, whether their reaction is used this round, whether an effect stops them reacting, and their Agility save.

**Decides and works out:**

1. Condition “Has a reaction left”. If no, it fails.
2. Use the reaction.
3. Ask for an Agility save against 12.
4. On a pass, put Dodging on them for 1 round. Effects count down at the end of the round, so it ends then.

**Changes and publishes:**

- Tried: their reaction is used. **Reaction used**, then **Save asked** with Agility 12 and “dodge”.
- Pass: they have Dodging. **Effect applied**, for 1 round.
- Fail: **Dodge failed**, with the total and the difficulty. The reaction stays used.
- No reaction: **Dodge failed**, with why. No roll.

**Scenarios:**

- *Normal:* Ben (Agility +2) rolls 14, total 16: Dodging until the round ends.
- *Boundary:* He rolls 10, total exactly 12: Dodging.
- *Boundary:* Someone helped him, so he has advantage: with 4 and 11 he keeps 11, total 13.
- *Failure:* He rolls 9, total 11: Dodge failed, “11 against 12”. His reaction is used.
- *Failure:* He's already reacted this round: Dodge failed, “no reaction left”.

### Assist

`assist`

**Intent:** helping someone on your side within 5 ft gives them advantage on their next d20 roll.

**Today:** it only helps attack rolls, it never wears off, and if the help fails nothing says so.

**What needs to change:**

- **Domain model:** Add an Assisted effect that gives advantage on any d20 roll. Allegiance belongs to Creature (today only characters have it), and which sides are friends or enemies is a table the GM can see and edit.
- **Events in the domain model:** New: Help failed (the helper, the one helped and why); Save resolved (who saved, pass or fail, the dice, the total, the difficulty, what it's about, every reason, and what made it fail automatically). Needs to carry all of this: Attack rolled (the attacker, the target, the Attack, both dice, the kept die, the total and every reason for advantage or disadvantage); Effect applied (who has it, the effect, who caused it, its rounds, where it came from and whether a save halved it); Search rolled (the searcher, the spot, the dice, and every reason for advantage or disadvantage); Check rolled (who checked, the skill, both dice, the kept die, the total, what it's for and every reason).
- **Condition:** add “Is friendly to”, which takes two creatures.
- **Filter and formula:** nothing.
- **Rule:** when help is given, check that they're friendly and within 5 ft. If so, put Assisted on them. If not, publish that the help failed, and why.
- **New rule:** when someone with Assisted makes a d20 roll of any kind, end it.

**How it should work**

**Triggered by:** **Help given**. The helper and the one helped take part. A second rule ends the help, and hears any d20 roll the one helped makes: **Attack rolled**, **Check rolled**, **Save resolved** or **Search rolled**.

**Reads:**

- Helper and helped: where they are and their allegiances.
- The table of sides: whether they're friendly.
- Helped, for the second rule: whether they have Assisted (optional: no).

**Decides and works out:**

1. Condition “Is friendly to”. If no, it fails.
2. The distance between their middles is 5 ft or less. If no, it fails.
3. Put Assisted on them, with no time limit: advantage on their next d20 roll.
4. When they next make a d20 roll, it has advantage, and Assisted ends.

**Changes and publishes:**

- Helped: they have Assisted. **Effect applied**, with who helped.
- Not helped: **Help failed**, with “not on their side” or “too far away”.
- They rolled: Assisted comes off. **Effect ended**, with “used”.

**Scenarios:**

- *Normal:* Ada helps Ben from 5 ft. Ben's next attack rolls 3 and 15: 15 counts, and Assisted ends.
- *Boundary:* Exactly 5 ft: it works.
- *Boundary:* Ben's next roll also has disadvantage: they cancel out, and Assisted is still used up.
- *Failure:* They're 6 ft apart: Help failed, “too far away”.
- *Failure:* Ada helps a neutral innkeeper: Help failed, “not on their side”.

## Searching

### Finding hidden things

`search.find`

**Intent:** a search finds hidden things within 10 ft of where they searched, if the roll reaches each one's difficulty.

**Today:** it only finds discoveries, all at DC 14, and measures from where the searcher is now. Hidden hazards and triggers are never found. Bonuses to Investigation are ignored, and a search that finds nothing has no result.

**What needs to change:**

- **Domain model:** Discovery, Hazard and Trigger each say who may see them (everyone, whoever finds them, or only the GM), whether they've been found and how hard they are to find. Each has a place on the level. A Level has the creatures, hazards, triggers and discoveries on it.
- **Events in the domain model:** New: Search resolved (the searcher, the spot, the total and everything and everyone found, or that nothing was). Needs to carry all of this: Search rolled (the searcher, the spot, the dice, and every reason for advantage or disadvantage); Hidden thing found (who found it, and the discovery, hazard or trigger).
- **Filter:** add “Hidden things near a spot”: hidden discoveries, hazards and triggers not found yet, within 10 ft of it.
- **Formula:** the skill bonus counts bonuses to the skill itself.
- **Condition:** nothing.
- **Rule:** when a search is rolled, compare the total with each of those things' own difficulty and mark the ones it reaches as found. Then look for hidden creatures in this same rule, and publish one Search resolved for everything.

**How it should work**

**Triggered by:** **Search rolled**. The searcher takes part, and every hidden thing near the spot they searched.

**Reads:**

- Searcher: Intellect, and modifiers to Investigation.
- The roll: its dice, and what gave advantage or disadvantage.
- The spot they searched (optional: missing means where they are now).
- Each hidden discovery, hazard and trigger: its place, whether it's been found, and how hard it is to find (optional: 14). One that only the GM may see is never found.

**Decides and works out:**

1. Formula “Skill bonus” for Investigation. Add it to the kept die.
2. Filter “Hidden things near a spot”: hidden, not found yet, and within 10 ft of the spot.
3. Each one is found if the total is at least its difficulty.
4. Then look for hidden creatures in the same search, and publish one result.

**Changes and publishes:**

- For each one found: it's marked as found. **Hidden thing found**, with who found it and what.
- Always, last: **Search resolved**, with the searcher, the spot, the total and everything found, or that nothing was.

**Scenarios:**

- *Normal:* Ada (Intellect +2) rolls 13, total 15. A letter with difficulty 14 is 6 ft away: found.
- *Boundary:* She rolls 12, total exactly 14: found.
- *Boundary:* The letter is exactly 10 ft from the spot: it counts. At 10.5 ft it doesn't.
- *Boundary:* A tripwire with difficulty 16 is also there: the letter is found and the tripwire isn't. The players aren't told about it.
- *Failure:* She rolls 11, total 13: Search resolved, “nothing found”.
- *Failure:* Nothing hidden is near: Search resolved, “nothing found”, the same words, so it gives nothing away.

### Finding someone hidden

`hide.foundBySearch`

**Intent:** a search reveals someone hidden within 10 ft of where they searched, if it reaches their Stealth and they aren't on the searcher's side.

**Today:** it works, but it reaches 12.5 ft, an exact tie finds no one, bonuses to Investigation are ignored, and a search that finds no one has no result.

**What needs to change:**

- **Domain model:** Being hidden, and the Stealth to match, belong to Creature. Today only characters have them. Allegiance belongs to Creature (today only characters have it), and which sides are friends or enemies is a table the GM can see and edit. Add Level, with the creatures on it. Today the app hands rules an empty list of creatures.
- **Events in the domain model:** New: Search resolved (the searcher, the spot, the total and everything and everyone found, or that nothing was). Needs to carry all of this: Search rolled (the searcher, the spot, the dice, and every reason for advantage or disadvantage).
- **Filter:** add “Hidden creatures near a spot”: hidden creatures within 10 ft of it who aren't friendly to the searcher.
- **Condition:** add “Is friendly to”, which takes two creatures.
- **Formula:** the skill bonus counts bonuses to the skill itself.
- **Rule:** make this the second half of the rule that finds hidden things, so one search gives one result. Reveal each creature whose Stealth the total reaches, then publish Search resolved.

**How it should work**

**Triggered by:** **Search rolled**. The searcher takes part, and every hidden creature near the spot they searched. It's the same search that finds hidden things.

**Reads:**

- Searcher: Intellect, modifiers to Investigation, and allegiance.
- The spot they searched (optional: missing means where they are now).
- Each hidden creature: where they are, their allegiance, and the Stealth to match.
- The table of sides.

**Decides and works out:**

1. Formula “Skill bonus” for Investigation. Add it to the kept die.
2. Filter “Hidden creatures near a spot”: hidden, within 10 ft of the spot, and not friendly to the searcher.
3. Each one is found if the total is at least their Stealth.

**Changes and publishes:**

- For each one found: they're no longer hidden. **Revealed**, with who found them and “found by a search”.
- Always, last: **Search resolved**, once for creatures and things together, with everything and everyone found, or that nothing was.

**Scenarios:**

- *Normal:* Ada (Intellect +2) rolls 14, total 16. A ghoul with Stealth 15 is 8 ft away: Revealed.
- *Boundary:* Total 15 against Stealth 15: found. An exact tie finds them.
- *Boundary:* Exactly 10 ft away: it counts.
- *Boundary:* Ada's passive perception of 12 didn't notice the ghoul when it hid. A search is a roll of its own, so a total of 16 still finds it.
- *Failure:* Total 12 against Stealth 15: Search resolved, “nothing found”.
- *Failure:* Her friend Ben is hidden there: he's left out, and nothing says so.

## Hiding

### Choosing where to hide

`hide.plan`

**Intent:** someone who isn't seen by any enemy they know about hides where they are. Otherwise they pick a spot in reach that's out of sight, and hide with disadvantage. With no such spot, they can't.

**Today:** it counts every enemy, so being refused can give away one they hadn't noticed. It picks the nearest spot itself, where the old app let the player choose.

**What needs to change:**

- **Domain model:** Allegiance belongs to Creature (today only characters have it), and which sides are friends or enemies is a table the GM can see and edit. Add Level, with the creatures on it. Today the app hands rules an empty list of creatures. Neutrals are never enemies here.
- **Events in the domain model:** New: Hide chosen (who wants to hide); Hide planned (who is hiding, where, and whether they're hurrying). Needs to carry all of this: Hiding failed (who tried, who saw or noticed them if anyone did, and why).
- **Filter:** add “Known enemies”: enemies on the level that this creature can see.
- **Condition:** add “Is an enemy of”, which takes two creatures. Change “Seen by an enemy” so it only counts enemies the hider can see.
- **Formula:** nothing.
- **Rule:** when someone plans to hide, ask “Seen by an enemy”. If no, they hide where they are. If yes, offer them the spots in reach that no known enemy can see, and move them to the one they pick, with disadvantage on the Stealth roll. If there are none, refuse and say why.

**How it should work**

**Triggered by:** **Hide chosen**, when someone picks Hide for their turn. Only the one hiding takes part, with the enemies they know about.

**Reads:**

- Hider: where they are, whom they can see, and how far they can still move this round.
- Level: the creatures on it, where they are and their allegiances.
- The table of sides.

**Decides and works out:**

1. Filter “Known enemies”: enemies on the level the hider can see and who aren't down.
2. Condition “Seen by an enemy”, for those enemies only. If no, they hide where they are.
3. If yes, find the spots they can reach with the movement they have left that none of those enemies can see.
4. If there are none, refuse.
5. Otherwise the one who plays them picks a spot. They'll be hurrying, which gives disadvantage on Stealth.

**Changes and publishes:**

- They can hide: **Hide planned**, with where, and whether they're hurrying. The platform moves them there, and the hide finishes after that.
- They can't: **Hiding failed**, with “nowhere to get out of sight”. Their plan isn't changed.

**Scenarios:**

- *Normal:* Ada can see one ghoul, and it can see her. A pillar 15 ft away hides her from it, and she can move 30 ft. She picks it: Hide planned, hurrying.
- *Boundary:* No enemy she knows about can see her: Hide planned where she is, not hurrying.
- *Boundary:* The pillar is exactly 30 ft away: she can reach it.
- *Boundary:* An archer she hasn't noticed can see her: that isn't counted here, so nothing gives the archer away.
- *Boundary:* A neutral innkeeper can see her: that never counts.
- *Failure:* No spot in reach is out of the ghoul's sight: Hiding failed, “nowhere to get out of sight”.

### Hiding

`hide.attempt`

**Intent:** when the hide finishes, it fails if any enemy can plainly see them, even one they didn't know about. Otherwise they roll Stealth, and the roll decides whether they're hidden.

**Today:** it mostly works. Having to hurry ignores anything else that gives advantage or disadvantage on Stealth. It hides them before anyone has rolled, with a made-up Stealth of 10.

**What needs to change:**

- **Domain model:** Being hidden, and the Stealth to match, belong to Creature. Today only characters have them. Allegiance belongs to Creature (today only characters have it), and which sides are friends or enemies is a table the GM can see and edit. Add Level, with the creatures on it. Today the app hands rules an empty list of creatures.
- **Events in the domain model:** Needs to carry all of this: Hiding failed (who tried, who saw or noticed them if anyone did, and why); Check asked (who has to check, the skill, what it's for, hurrying or the GM's advantage or disadvantage, and whether it's hidden from the player).
- **Filter:** “Enemy watching” looks through the enemies on the level who aren't down and can see the hider.
- **Condition:** add “Is an enemy of”, which takes two creatures. Neutrals never count.
- **Formula:** nothing.
- **Rule:** when a hide finishes, look for an enemy watching. If there is one, publish that it failed and who saw them. If not, ask for the Stealth roll, with hurrying counted alongside anything else that affects it. They aren't hidden until the roll has been compared.

**How it should work**

**Triggered by:** **Hide attempted**, when the hide finishes. The one hiding takes part, and every enemy on the level.

**Reads:**

- Hider: where they are and their allegiance.
- Level: the creatures on it, where they are, whether they're down, their allegiances, and what each can see.
- The table of sides.
- Whether the hider hurried (optional: they didn't).

**Decides and works out:**

1. Filter “Enemy watching”: enemies who aren't down and can see the hider, whether or not the hider knew about them.
2. If there is one, it fails, with no roll.
3. If not, ask for a Stealth roll now. They aren't hidden yet.
4. Hurrying counts as disadvantage, alongside anything else that affects the roll.

**Changes and publishes:**

- Nobody can see them: **Check asked**, for Stealth and “hiding”, with whether they hurried. Nothing else changes until the roll.
- Somebody can: **Hiding failed**, with who saw them. No roll.

**Scenarios:**

- *Normal:* Nobody can see the ghoul: Check asked for Stealth. It isn't hidden until the roll.
- *Boundary:* It hurried and an effect gives it advantage on Stealth: they cancel out, so it rolls normally.
- *Boundary:* The only enemy who can see it is down: it rolls.
- *Boundary:* A neutral innkeeper is watching: it rolls.
- *Boundary:* There are no enemies on the level: it still rolls, because the total is what a later search has to match.
- *Failure:* Ada can see the ghoul, and it never noticed her: Hiding failed, “Ada can see them”.

### Setting how hard they are to find

`hide.stealth`

**Intent:** the Stealth roll decides whether they're hidden, against the passive perception of the enemies within visible distance. It then sets how hard they are to find.

**Today:** it only sets the number. Nothing compares it with anyone's passive perception, which neither the system nor the old app has. Bonuses to Stealth are ignored, and so are effects that raise a low die.

**What needs to change:**

- **Domain model:** Being hidden, and the Stealth to match, belong to Creature. Today only characters have them. Add Level, with the creatures on it. Allegiance belongs to Creature, and which sides are friends or enemies is a table the GM can see and edit. Perception is already a skill, so passive perception needs no new field.
- **Events in the domain model:** Needs to carry all of this: Check rolled (who checked, the skill, both dice, the kept die, the total, what it's for and every reason); Hidden (who is hidden, whether they hurried, the Stealth total, and each enemy it was compared with and their passive perception); Hiding failed (who tried, who saw or noticed them if anyone did, and why).
- **Formula:** add “Passive perception”: 10 plus the creature's Perception bonus. The skill bonus counts bonuses to the skill itself, and the kept die counts rerolls and minimum rolls.
- **Filter:** add “Enemies within visible distance”: enemies on the level who aren't down and are close enough to see that spot if nothing hid it.
- **Condition:** add “Is an enemy of”, which takes two creatures. Neutrals never count.
- **Rule:** when the Stealth roll comes in, compare it with the passive perception of each enemy within visible distance. If none of them reaches it, hide them, and remember the total as the Stealth to match. If one does, publish that hiding failed and who noticed them.

**How it should work**

**Triggered by:** **Check rolled**, for a Stealth roll about hiding. The one hiding takes part, and every enemy within visible distance.

**Reads:**

- Hider: where they are, their allegiance, Agility, and modifiers to Stealth.
- The roll: its dice, and what gave advantage or disadvantage.
- Each enemy: where they are, whether they're down, how far they can see in the light there, Wisdom, and modifiers to Perception.
- The table of sides.

**Decides and works out:**

1. Formula “Skill bonus” for Stealth. Add it to the kept die, after rerolls and lowest dice.
2. Filter “Enemies within visible distance”.
3. Formula “Passive perception” for each of them.
4. If any of those is at least the Stealth total, hiding fails. The highest one is named.
5. Otherwise they're hidden from everyone.

**Changes and publishes:**

- Nobody noticed: they're hidden, and the total is the Stealth to match. **Hidden**, with the total and each passive perception it was compared with.
- Somebody noticed: they aren't hidden. **Hiding failed**, with who noticed them, the total and that passive perception.

**Scenarios:**

- *Normal:* Ben (Agility +2) rolls 11, total 13. A ghoul with Perception +1 is within visible distance, so its passive perception is 11: Hidden, 13 to match.
- *Boundary:* The ghoul's Perception is +3, so 13 against 13: a tie, so it notices him.
- *Boundary:* Only a neutral innkeeper with 16 is close enough: Hidden.
- *Boundary:* He rolls 1, total 3, with no enemy within visible distance: Hidden, but only 3 to match. A natural 1 isn't special here.
- *Failure:* He rolls 8, total 10 against 11: Hiding failed, “the ghoul noticed him, 10 against 11”.

### Being seen while moving

`hide.revealOnMove`

**Intent:** someone hidden who moves is revealed if an enemy can plainly see them, or if an enemy within visible distance has a passive perception that reaches their Stealth.

**Today:** being seen works, but nothing compares passive perception, and in play the app gives it no creatures to check, so no one is ever seen.

**What needs to change:**

- **Domain model:** Being hidden, and the Stealth to match, belong to Creature. Today only characters have them. Add Level, with the creatures on it. Today the app hands rules an empty list of creatures. Allegiance belongs to Creature (today only characters have it), and which sides are friends or enemies is a table the GM can see and edit.
- **Events in the domain model:** Needs to carry all of this: Creature moved (who moved, from where, to where, and whether they chose to).
- **Filter:** “Enemy watching” looks through the enemies on the level who aren't down and can see the hider. Add “Enemies within visible distance”: enemies on the level who aren't down and are close enough to see that spot if nothing hid it.
- **Condition:** add “Is an enemy of”, which takes two creatures. Neutrals never count.
- **Formula:** add “Passive perception”: 10 plus the creature's Perception bonus.
- **Rule:** when someone hidden moves, look for an enemy watching. If there is one, reveal them and say who saw them. If not, compare the Stealth they already rolled with the passive perception of each enemy within visible distance, and reveal them if one reaches it.

**How it should work**

**Triggered by:** **Creature moved**. The one who moved takes part, and every enemy on the level.

**Reads:**

- Mover: whether they're hidden, the Stealth to match, where they are now, and their allegiance.
- Level: the creatures on it, where they are, whether they're down, their allegiances, what each can see, and their passive perception.
- The table of sides.

**Decides and works out:**

1. Condition “Is hidden” on the mover. If no, nothing happens.
2. Filter “Enemy watching”, from where the mover is now. The first one found is named.
3. If there's none, filter “Enemies within visible distance”. If the passive perception of one is at least the Stealth to match, they notice the mover. There's no new roll.

**Changes and publishes:**

- Seen or noticed: they're no longer hidden. **Revealed**, with who it was, and “seen moving” or “noticed moving” with both numbers.
- Not seen: they stay hidden, and nothing is published.

**Scenarios:**

- *Normal:* A hidden ghoul steps out where Ada can see it: Revealed, “Ada saw them moving”.
- *Boundary:* Its Stealth is 13 and it stays behind crates near Ada, whose passive perception is 12: still hidden. At exactly 13, she notices it.
- *Boundary:* Ada's passive perception is 14: Revealed, “Ada noticed them moving, 13 against 14”.
- *Boundary:* Ada moves and the ghoul stands still in her view: this rule says nothing, because the hidden one didn't move.
- *Boundary:* Only a neutral innkeeper sees it: still hidden.
- *Boundary:* Ada could see it but is down: still hidden.
- *Failure:* None. If nobody sees them, staying hidden is the result.

### Being found up close

`hide.revealAdjacent`

**Intent:** an enemy right next to someone hidden reveals them, whoever moved.

**Today:** it never runs, so walking up to someone hidden doesn't reveal them.

**What needs to change:**

- **Domain model:** Being hidden, and the Stealth to match, belong to Creature. Today only characters have them. Add Level, with the creatures on it. Today the app hands rules an empty list of creatures. Allegiance belongs to Creature (today only characters have it), and which sides are friends or enemies is a table the GM can see and edit.
- **Events in the domain model:** Needs to carry all of this: Creature moved (who moved, from where, to where, and whether they chose to).
- **Filter:** add “Hidden creatures on the level”. “Enemy beside” looks through the enemies on the level who aren't down and are within 5 ft.
- **Condition:** add “Is an enemy of”, which takes two creatures. Neutrals never count.
- **Formula:** nothing.
- **Rule:** when anyone moves, go through the hidden creatures. If an enemy is beside one, reveal them and say who found them.

**How it should work**

**Triggered by:** **Creature moved**, whoever moved. Every hidden creature on the level takes part, and the enemies near them.

**Reads:**

- Level: the creatures on it, where they are and whether they're down.
- Each creature: whether they're hidden, and their allegiance.
- The table of sides.

**Decides and works out:**

1. Filter “Hidden creatures on the level”.
2. For each, filter “Enemy beside”: enemies who aren't down and whose middle is within 5 ft of theirs, with no wall between them. The first one found is named.

**Changes and publishes:**

- Found: they're no longer hidden. **Revealed**, with who found them and “right next to them”.
- Nobody beside them: they stay hidden, and nothing is published.

**Scenarios:**

- *Normal:* Ada walks to 5 ft from a hidden ghoul: Revealed, “Ada is right next to them”.
- *Boundary:* Exactly 5 ft: found. At 6 ft, not found.
- *Boundary:* Ada is 5 ft away on the other side of a wall: she isn't next to it, so it's still hidden.
- *Boundary:* A neutral innkeeper is beside it: still hidden.
- *Failure:* None. If nobody is close enough, staying hidden is the result.

### Giving yourself away by acting

`hide.revealOnActing`

**Intent:** acting on someone else reveals someone hidden, but only afterward, so the act itself still counts as unseen.

**Today:** it works, but only because of where it sits in the list of rules. Moving it would break it. It also stops with an error when someone uses an item on nobody in particular.

**What needs to change:**

- **Domain model:** Being hidden, and the Stealth to match, belong to Creature. Today only characters have them.
- **Events in the domain model:** New: Act finished (who acted, what they did, and whom or what area they aimed at).
- **Filter, condition and formula:** nothing.
- **Rule:** listen for one event, Act finished, instead of four different ones. It comes after the act is done, so the act itself still counts as unseen. Reveal them if they acted on someone else or aimed at an area.

**How it should work**

**Triggered by:** **Act finished**, after an attack, an item, some help or an aimed area has done everything it does. The one who acted takes part, and whoever or wherever they acted on.

**Reads:**

- The one who acted: whether they're hidden.
- The act: what it was, and whom or what area it was aimed at (optional: nobody).

**Decides and works out:**

1. Condition “Is hidden”. If no, nothing happens.
2. Did they act on someone else, or aim at an area? If no, nothing happens.

**Changes and publishes:**

- They're no longer hidden: **Revealed**, with “they acted” and what they did.
- Otherwise they stay hidden, and nothing is published.

**Scenarios:**

- *Normal:* Ada is hidden and attacks the ghoul. The ghoul can't see her, so she has advantage. When the attack is over: Revealed, “they acted”.
- *Boundary:* The attack misses: still revealed.
- *Boundary:* She drinks her own potion: still hidden.
- *Boundary:* She aims an area where nobody is: revealed.
- *Boundary:* Her target turns out to be out of range, so the attack isn't made: she's still revealed for trying, as in the old app.
- *Failure:* None. If they didn't act on anyone, staying hidden is the result.

## Hazards

A hazard has an area and does harm. A trigger is a different thing: it also has an area, and can set off one or more hazards.

### Being caught by a hazard

`area.catch`

**Intent:** a hazard catches someone at the moments it says: coming in, starting or ending a round in it, staying in it, or leaving.

**Today:** it never catches anyone at the start or end of a round, and “staying in it” never matches. Someone can be caught more than once in a round. The app skips this rule and goes straight to the damage.

**What needs to change:**

- **Domain model:** Hazard has an area, says whether it's switched on, and remembers whom it has caught this round. A Level has the hazards, creatures and walls on it.
- **Events in the domain model:** Needs to carry all of this: Entered hazard (who came in and which hazard); Left hazard (who left and which hazard); Caught by hazard (the hazard, everyone caught and the moment).
- **Filter:** add “Creatures in an area”: those on the level inside it who aren't down, with no wall between them and where the area starts.
- **Condition:** add “Hazard catches now”, which takes the hazard, the creature and the moment. “Staying in it” means coming in, and each round's end. It says no if they were already caught this round.
- **Formula:** nothing.
- **Rule:** when someone enters or leaves, ask “Hazard catches now” for them. When a round starts or ends, ask it for each creature in each hazard on the level. Publish everyone a hazard catches at one moment together.

**How it should work**

**Triggered by:** Any of four moments: **Entered hazard**, **Left hazard**, **Round started** or **Round ended**. The hazard takes part, with whoever moved, or everyone inside it when a round starts or ends.

**Reads:**

- Hazard: its area, whether it's switched on, the moments it catches someone (optional: a round's end), and whom it has caught this round.
- Creatures: where they are, and whether they're down.
- Level: its hazards, creatures and walls.

**Decides and works out:**

1. Is the hazard switched on? If no, nothing happens.
2. For entering or leaving, take the one who moved. For a round's start or end, filter “Creatures in an area”: those inside who aren't down, with no wall between them and where the area starts.
3. For each, condition “Hazard catches now”. “Staying in it” means coming in, and each round's end. It says no if they've been caught this round already. Leaving counts separately.

**Changes and publishes:**

- Caught: the hazard remembers whom it caught this round. **Caught by hazard**, once, with the hazard, everyone caught and the moment.
- Nobody caught: nothing is published.

**Scenarios:**

- *Normal:* Fire catches whoever ends a round in it. Ada and Ben are inside when the round ends: one Caught by hazard, naming both.
- *Boundary:* The area has a 10 ft radius and Ada's middle is exactly 10 ft from its center: she's inside.
- *Boundary:* It catches whoever stays in it. Ben walks in, and is still there at the round's end: caught once this round, coming in.
- *Boundary:* He leaves a hazard that catches both coming in and leaving: caught twice, once for each.
- *Failure:* The hazard is switched off: nothing.
- *Failure:* Ben is down inside it: he's left out.

### Being hurt by a hazard

`area.damage`

**Intent:** whoever is caught can save if the hazard allows it. A pass halves the damage or avoids it, as the hazard says. Some harm lingers, such as fire: it builds while they stay in it, and keeps hurting them for a while after they leave.

**Today:** the save and the damage work. The hazard's effects, such as poison, are never put on. The dice, and what the save took off, aren't recorded. Each person gets their own damage roll, where the old app rolled once for everyone caught together. Harm that lingers, which the old app had, is missing.

**What needs to change:**

- **Domain model:** Hazard lists the effects it puts on and says who made it, if anyone. It says whether its harm lingers, how much it builds and how fast it fades. A creature remembers each kind of harm that lingers on it: which hazard it came from, what it adds and what it did last.
- **Events in the domain model:** New: Lingering harm changed (who it's on, the hazard, the kind of harm, what it did, what it does next, and whether it's over). Needs to carry all of this: Damage dealt (who or what dealt it, the target, each part's dice, amount and type, what a save took off, and whether it was an effect's turn or an effect's rule); Effect offered (who it's for, the effect, who caused it, where it came from, and whether another save has already decided it); Caught by hazard (the hazard, everyone caught and the moment); Save asked (who has to save, the attribute, the difficulty, what it's about, and the attack or hazard it came from).
- **Formula:** the amount left after a save: half or none, as the hazard says. Add “Damage inside”: the hazard's damage plus what has built up. Add “Damage after leaving”: what it did last, less how fast it fades, never less than 0.
- **Filter:** nothing.
- **Condition:** add “Still in that harm”: whether they're in a hazard whose harm is the same kind and lingers.
- **Rule:** when a hazard catches people, throw its damage once for all of them. Ask each for their save, deal the damage, and put on the hazard's effects if the save failed or only halved it. Do this for a hazard that only puts on effects too: today the rule needs damage. If its harm lingers, build it up.
- **New rule:** when a round ends, harm that lingers on someone who has left it hurts them again, less each time, until it's gone.

**How it should work**

**Triggered by:** **Caught by hazard**. The hazard takes part, with everyone it caught. A second rule hears **Round ended**, for everyone with harm that lingers on them.

**Reads:**

- Hazard: damage dice (optional: none), damage type (optional: none), the save it allows and its difficulty (optional: none, so it always lands), whether a pass halves or avoids the damage, its effects (optional: none), who made it (optional: nobody), whether its harm lingers (optional: no), how much it builds each round (optional: 1) and how much it fades each round (optional: 2).
- Each creature: their save, and any harm that lingers on them (optional: none).

**Decides and works out:**

1. Throw the damage once, for everyone.
2. If it allows a save, ask each creature for theirs.
3. For each, if its harm lingers, formula “Damage inside”. Then formula “Damage after a save”: all of it on a fail, half rounded down on a pass that halves, none on a pass that avoids.
4. Deal the damage.
5. Put on its effects if the save failed, there was no save, or a pass still let some damage through. A save against the damage also decides the effects. With no such save, each effect asks for its own.
6. If its harm lingers and it hurt them, remember what it did, and add what it builds to the next round inside. Harm of the same kind counts once a round, so a second fire doesn't add more.
7. For the second rule: for each kind of harm that lingers on someone, condition “Still in that harm”. If yes, or if it already hurt them this round, stop.
8. Otherwise formula “Damage after leaving”. Deal that. When the next one would be 0, it's over.

**Changes and publishes:**

- **Save asked**, for each creature, with the hazard it's about.
- **Damage dealt**, for each creature, with the dice, the type, what the save took off, the hazard and who made it.
- **Effect offered**, for each effect that applies, with whether a save has already decided it.
- Harm that lingers builds, fades or is over: **Lingering harm changed**. After they leave, each round's harm is **Damage dealt**, with the hazard it came from.

**Scenarios:**

- *Normal:* 2d6 fire rolls 4 and 5: 9. Agility 13, a pass halves. Ada totals 12: 9 damage, health 30 to 21.
- *Boundary:* Ben totals exactly 13: a pass, so 9 becomes 4. The same 9 counts for both.
- *Boundary:* It allows no save: 9 damage, with no roll.
- *Boundary:* It deals no damage and puts Poisoned on: Poisoned asks for its own save.
- *Normal:* Ada stays in a fire that does 1d6 and builds by 1. It rolls 4, 3 and 5 over three rounds, so she takes 4, then 4, then 7.
- *Normal:* She leaves before the next round ends. It still does 5, then 3, then 1, and it's over.
- *Boundary:* She stands where two fires overlap: only one hurts her that round.
- *Boundary:* She takes the stairs to another level: it goes with her.
- *Boundary:* She goes back into a fire while it's still fading: it builds again from where it was.
- *Boundary:* Out of combat, it does the same every 6 seconds.
- *Failure:* A pass avoids it and Ben totals 13: Damage dealt says 9 thrown, 9 taken off by the save, 0 left. No effects.
- *Failure:* Ben is stunned and fails Agility saves: no roll, 9 damage, and the effects land.

### Setting a hazard alight

`area.ignite`

**Intent:** fire that reaches something flammable sets it alight.

**Today:** it never runs. As written, it also needs a creature to be hurt by fire, where the old app only needed fire to land there.

**What needs to change:**

- **Domain model:** Hazard has an area, and says whether it's flammable and whether it's burning. A Level has the hazards on it. Add an Attack, with its damage type and range.
- **Events in the domain model:** New: Attack resolved (the attacker, the target, the Attack, how it ended (hit, missed, negated or not made), the reason, every roll, the defense, the reactions used, and what the damage did); Fire landed (the spot or area, and where the fire came from). Needs to carry all of this: Area aimed (who aimed it, the area, and the damage type).
- **Filter:** add “Flammable hazards touched”: flammable hazards on the level that the spot or area touches.
- **Condition and formula:** nothing.
- **Rule:** when fire lands somewhere, set each of those alight.
- **New rule:** say when fire lands: where an attack with fire damage was aimed, hit or miss; in the whole of an aimed area with fire damage; and, when a round ends, wherever a burning hazard is. On a natural 1 from a distance, it goes astray half the time.

**How it should work**

**Triggered by:** **Fire landed**. Every flammable hazard it touches takes part. More rules say when fire lands: they hear **Attack resolved**, **Area aimed** and **Round ended**.

**Reads:**

- Where the fire landed: a spot, or an area.
- Each hazard on the level: its area, whether it's flammable, whether it's burning, and its damage type.
- For an attack: the Attack's damage type and range, the target's spot, and whether it was a natural 1.

**Decides and works out:**

1. An attack whose damage is fire lands at its target's spot, whether it hit or missed. On a natural 1 with a range over 5 ft, it goes astray: half the time it lands in one flammable hazard in range, picked at random.
2. An aimed area whose damage is fire lands in that whole area.
3. At a round's end, each burning hazard's area counts as fire.
4. Filter “Flammable hazards touched”: flammable hazards on the level that the spot or area touches.
5. Set each of those alight, once.

**Changes and publishes:**

- Fire lands: **Fire landed**, with the spot or area and where it came from.
- For each hazard touched: **Hazard lit**, with the hazard and what lit it.
- At a round's end, for each flammable hazard a burning one touches: **Fire landed**, then **Hazard lit**.
- Nothing flammable there: only Fire landed.

**Scenarios:**

- *Normal:* A burning arrow hits a ghoul standing in spilled oil: Fire landed, then Hazard lit for the oil.
- *Boundary:* The arrow misses with a total of 11: it still lands there, and the oil still catches.
- *Boundary:* The ghoul's spot is exactly on the oil's edge: it counts as inside.
- *Boundary:* The oil is already burning: it isn't flammable any more, so it isn't lit again.
- *Failure:* A natural 1, and the coin toss says no: no Fire landed, and the oil stays as it is.
- *Failure:* The attack was never made, or a reaction negated it: no fire lands, and nothing is lit.

### Burning

`area.burning`

**Intent:** a hazard on fire does 1d6 fire damage each round to whoever is inside, for three rounds, and then is spent. Its harm lingers: it builds while they stay, and keeps hurting them for a while after they leave.

**Today:** it never runs, because the platform doesn't know how to swap one hazard for another.

**What needs to change:**

- **Domain model:** Hazard says whether it's burning and how long it lasts.
- **Events in the domain model:** New: Hazard changed (the hazard, what it was and what it is now); Hazard's time ran out (the hazard); Hazard spent (the hazard and why).
- **Filter, condition and formula:** nothing.
- **Rule:** when a hazard is set alight, change that hazard: burning, 1d6 fire, no save, catches whoever stays in it, no longer flammable, lasts three rounds. Its harm lingers, building by 1 and fading by 2 unless the hazard says otherwise.
- **New rule:** when a hazard's time runs out, it's spent.

**How it should work**

**Triggered by:** **Hazard lit**. Only that hazard takes part. A second rule hears **Hazard's time ran out**.

**Reads:**

- Hazard: its area and name.
- The time now, to know when it burns out.

**Decides and works out:**

1. Change the hazard: burning, 1d6 fire, no save, catches whoever stays in it, no longer flammable, its old effects gone, and three rounds left. Its harm lingers, building by 1 a round and fading by 2, unless the hazard already says how much.
2. When its time runs out, it's spent.

**Changes and publishes:**

- Lit: the hazard has changed. **Hazard changed**, with what it was and what it is now.
- Burned out: the hazard is gone from the level. **Hazard spent**, with “burned out”.

**Scenarios:**

- *Normal:* Spilled oil is lit in round 2: whoever comes in or ends a round in it takes 1d6 fire. It burns for rounds 2, 3 and 4, then Hazard spent.
- *Normal:* Ben ends a round in it, takes 5, and leaves: he takes 3 the next round and 1 the round after, then it's over. “Being hurt by a hazard” does that.
- *Boundary:* Lit partway through a round: it lasts 18 seconds from then, which is three rounds.
- *Boundary:* Poisonous oil that did 1d4 poison: once lit, it does 1d6 fire and no poison.
- *Failure:* None. A hazard that isn't flammable is never lit, so it never gets here.

## Effects that respond to an event

Some effects do something when an event happens to the one who has them, such as “when I'm hit, the attacker takes 1d6 fire”. Today that's a form filled in on the effect, and general rules read the form. What the effect does is a rule, so it should be drawn as one.

### “When I'm hit”

`effect.listen.hit`

**Intent:** when someone is hit, their effects that respond to it happen, usually to the attacker.

**Today:** it runs, but it judges a close-up attack by where people stand, not by the attack. Effects that should only answer the one who caused them never do, and those that should end after responding don't.

**What needs to change:**

- **Domain model:** An effect or an ability can have rules of its own, which run while it's on someone. An Attack says its range.
- **Events in the domain model:** Needs to carry all of this: Attack hit (the attacker, the target, the Attack, the total, the defense and whether it's a critical); Damage dealt (who or what dealt it, the target, each part's dice, amount and type, what a save took off, and whether it was an effect's turn or an effect's rule).
- **Condition:** add “Is a close-up attack”, which takes the Attack.
- **Filter and formula:** nothing.
- **Rule:** remove this general rule. Each effect that does something when its holder is hit gets its own rule, which listens for Attack hit and says on itself that it runs after the damage has been dealt. The attacker, the target and the Attack are its inputs. For example: when I'm hit by a close-up attack, the attacker takes 1d6 fire, then this effect ends.

**How it should work**

**Triggered by:** **Attack hit**, after its damage has been dealt. The holder of the effect is the target, and the other creature is the attacker. The example here is an effect: “when a close-up attack hits me, the attacker takes 1d6 fire, then this ends”.

**Reads:**

- The Attack: its range (optional: 5 ft).
- The one who caused the effect (optional: anyone). Only an effect that answers just that creature reads it.

**Decides and works out:**

1. Condition “Is a close-up attack”: the Attack's range is 5 ft or less. If no, stop.
2. Throw 1d6.
3. Deal it to the attacker, marked as done by the effect's rule.
4. End this effect.

**Changes and publishes:**

- The attacker takes damage: **Damage dealt**, with the holder, this effect, the dice, fire, and that the effect's rule did it.
- The effect is used up: **Effect ended**, with “its rule ran”.

**Scenarios:**

- *Normal:* The ghoul hits Ada with its claws, and 1d6 rolls 4: Damage dealt, 4 fire to the ghoul. Then Effect ended.
- *Boundary:* The hit takes Ada to 0: it still responds, as in the old app.
- *Boundary:* The ghoul attacks from 5 ft with a 10 ft spear: that isn't a close-up attack, so nothing happens.
- *Boundary:* The ghoul also has “when I'm hurt”: that doesn't answer, because an effect's rule did this damage.
- *Boundary:* A reaction negates the ghoul's attack: Ada was never hit, so this never happens and the effect isn't used up.
- *Failure:* The ghoul is immune to fire: 4 dealt, 0 gets through. The effect is still used up.

### “When I hit someone”

`effect.listen.hitting`

**Intent:** when someone hits, their effects that respond to it happen, usually to the one they hit.

**Today:** it runs, but it judges a close-up attack by where people stand, not by the attack. Effects that should end after responding don't.

**What needs to change:**

- **Domain model:** An effect or an ability can have rules of its own, which run while it's on someone. An Attack says its range.
- **Events in the domain model:** Needs to carry all of this: Attack hit (the attacker, the target, the Attack, the total, the defense and whether it's a critical); Effect offered (who it's for, the effect, who caused it, where it came from, and whether another save has already decided it).
- **Condition:** add “Is a close-up attack”, which takes the Attack.
- **Filter and formula:** nothing.
- **Rule:** remove this general rule. Each effect that does something when its holder hits gets its own rule, which listens for Attack hit and says on itself that it runs after the damage has been dealt. The attacker, the target and the Attack are its inputs. For example: when I hit someone, they're poisoned.

**How it should work**

**Triggered by:** **Attack hit**, after its damage has been dealt. The holder of the effect is the attacker, and the other creature is the target. The example here is an effect: “when I hit someone, they're poisoned”.

**Reads:**

- The target: whether they're down.
- The effect to give: Poisoned, with its own save as it lands (optional: none).
- The Attack: its range (optional: 5 ft). Only an effect that's for close-up attacks reads it.

**Decides and works out:**

1. Condition “Is down” on the target. If yes, stop.
2. Offer Poisoned to them, caused by the holder.

**Changes and publishes:**

- **Effect offered**, with the target, Poisoned and the holder. It then lands, asks for its save or is resisted.

**Scenarios:**

- *Normal:* Ada hits the ghoul: Effect offered. Poisoned allows no save, so the ghoul is poisoned for 3 rounds.
- *Boundary:* The ghoul is immune to the weapon, so no damage gets through: it was still hit, so it's still offered.
- *Boundary:* The ghoul is already poisoned: it's offered again, and Poisoned says what happens then.
- *Failure:* The hit takes the ghoul to 0: nothing is offered.
- *Failure:* The attack misses: there's no Attack hit, so nothing happens.
- *Failure:* A reaction negates the attack: the ghoul was never hit, so it isn't poisoned.

### “When I'm hurt”

`effect.listen.damaged`

**Intent:** when someone takes damage, their effects that respond to it happen, unless another such effect did the damage.

**Today:** it responds even if resistance stopped all the damage. Two people with such effects set each other off until the rules stop with an error.

**What needs to change:**

- **Domain model:** An effect or an ability can have rules of its own, which run while it's on someone.
- **Events in the domain model:** New: Was hurt (who was hurt, by whom or what, how much got through, how much was healed back at the same moment, and whether an effect's rule did it). Needs to carry all of this: Effect offered (who it's for, the effect, who caused it, where it came from, and whether another save has already decided it).
- **Filter, condition and formula:** nothing.
- **Rule:** remove this general rule. Each effect that does something when its holder is hurt gets its own rule, which listens for Was hurt. It checks that the hurt didn't come from another effect's rule. For example: when I'm hurt, I have advantage on attacks for 1 round.

**How it should work**

**Triggered by:** **Was hurt**. The holder of the effect is the one who was hurt, and the other creature is whoever did it (optional: nobody, such as an effect or a hazard). The example here is an effect: “when I'm hurt, I have advantage on attacks for 1 round”.

**Reads:**

- Holder: whether they're down.
- How much got through.
- Whether an effect's rule did it (optional: no).

**Decides and works out:**

1. If an effect's rule did it, stop. That keeps two such effects from setting each other off.
2. Condition “Is down” on the holder. If yes, stop.
3. Offer the new effect to the holder.

**Changes and publishes:**

- **Effect offered**, with the holder as both the one it's for and the one who caused it.

**Scenarios:**

- *Normal:* A ghoul hurts Ada for 4: Effect offered, and she has advantage on attacks for 1 round.
- *Boundary:* Resistance stops all of it: she isn't hurt, so nothing happens.
- *Boundary:* Temporary health absorbs all 4: it got through resistance, so she was hurt.
- *Boundary:* Two effects hurt her in the same round's end: it happens once.
- *Failure:* The hit takes her to 0: nothing happens.
- *Failure:* Another effect's rule did the damage: nothing happens.

### “When I'm attacked”

`effect.listen.attacked`

**Intent:** when someone is attacked, their effects that respond to it happen before the roll and count for it.

**Today:** it happens after the attack has landed, so it changes nothing. It also happens for someone who's down.

**What needs to change:**

- **Domain model:** An effect or an ability can have rules of its own, which run while it's on someone. An Attack says its range.
- **Events in the domain model:** New: Attack offered (the attacker, the target and the Attack); Roll influenced (whose roll, which roll, advantage or disadvantage, and why).
- **Filter, condition and formula:** nothing.
- **Rule:** remove this general rule. Each effect that does something when its holder is attacked gets its own rule, which listens for Attack offered. The attacker, the target and the Attack are its inputs. It checks that the holder isn't down. For example: when I'm attacked, the attacker has disadvantage on this roll.

**How it should work**

**Triggered by:** **Attack offered**, before the roll. The holder of the effect is the target, and the other creature is the attacker. The example here is an effect: “when I'm attacked, the attacker has disadvantage on this roll”.

**Reads:**

- Holder: whether they're down.
- The Attack: its range (optional: 5 ft). Only an effect that's for close-up attacks reads it.

**Decides and works out:**

1. Condition “Is down” on the holder. If yes, stop.
2. Give this one roll disadvantage.

**Changes and publishes:**

- This attack roll has disadvantage: **Roll influenced**, with the attacker, this roll, disadvantage and the effect that gave it. Their other rolls don't change.

**Scenarios:**

- *Normal:* The ghoul attacks Ada with dice 15 and 6: 6 counts. Attack rolled names her effect as the reason.
- *Boundary:* The ghoul already had advantage: they cancel out, so 15, the first die, counts.
- *Boundary:* Two effects like this on Ada: it's still just disadvantage.
- *Failure:* Ada is out of range: the attack is never offered, so nothing happens.

### “When I'm about to be hit”

`effect.listen.would_hit`

**Intent:** when an attack roll would hit someone, their effects that respond to it happen before it counts.

**Today:** it happens on misses too, which wastes the reaction, and then the attack disappears.

**What needs to change:**

- **Domain model:** An effect or an ability can have rules of its own, which run while it's on someone. The attack being made remembers its roll that counts now, whether it's been rolled again and the reactions used. Creature says whether its reaction is used this round, and effects can stop someone reacting.
- **Events in the domain model:** New: Reaction used (who used it, what for, and what it answered). Needs to carry all of this: Attack rolled (the attacker, the target, the Attack, both dice, the kept die, the total and every reason for advantage or disadvantage); Effect offered (who it's for, the effect, who caused it, where it came from, and whether another save has already decided it).
- **Condition:** add “Attack hits”, which takes the die, the total, the target's defense and the attacker's critical range. Add “Has a reaction left”, which takes a creature.
- **Filter and formula:** nothing.
- **Rule:** remove this general rule. Each effect that does something when its holder is about to be hit gets its own rule, which listens for Attack rolled. The attacker, the target, the Attack and the roll are its inputs. It asks “Attack hits” first, so a miss doesn't use anything up. This is the kind of reaction that changes how effective an attack is. For example: when I'm about to be hit, use my reaction to raise my defense.

**How it should work**

**Triggered by:** **Attack rolled**, before it's decided. The holder of the effect is the target, and the other creature is the attacker. The example here is an effect: “when I'm about to be hit, I use my reaction to raise my defense by 5 for this round”.

**Reads:**

- The roll: its kept die and total.
- Holder: defense, whether they're down, whether their reaction is used this round, and whether an effect stops them reacting.
- Attacker: critical range (optional: 20).

**Decides and works out:**

1. Condition “Is down” on the holder. If yes, stop.
2. Condition “Attack hits”. If no, stop.
3. Condition “Has a reaction left”. If no, stop.
4. Use the reaction.
5. Put the defense bonus on the holder for 1 round. The attack is then decided against the new defense.

**Changes and publishes:**

- **Reaction used**, with the holder, this effect and the attack it answered.
- **Effect offered**, with the defense bonus, for 1 round. It allows no save, so it lands at once.

**Scenarios:**

- *Normal:* Total 15 against defense 12: defense becomes 17, and the attack misses.
- *Boundary:* Total exactly 17 against the new defense of 17: it still hits, and the reaction is used.
- *Boundary:* A natural 20: it would hit, so the reaction is used, but it still hits.
- *Failure:* Total 11 against 12: it misses anyway, so the reaction isn't used.
- *Failure:* The reaction is already used this round: no bonus, and 15 hits.

### “When I move”

`effect.listen.moves`

**Intent:** the first time someone moves by choice in a round, their effects that respond to it happen to them.

**Today:** it stops with an error for anyone who has such an effect. As written, it would also happen on every move.

**What needs to change:**

- **Domain model:** An effect or an ability can have rules of its own, which run while it's on someone. Creature remembers whether it has moved by choice this round.
- **Events in the domain model:** Needs to carry all of this: Damage dealt (who or what dealt it, the target, each part's dice, amount and type, what a save took off, and whether it was an effect's turn or an effect's rule); Creature moved (who moved, from where, to where, and whether they chose to).
- **Condition:** add “First move this round”, which takes a creature.
- **Filter and formula:** nothing.
- **Rule:** remove this general rule. Each effect that does something when its holder moves gets its own rule, which listens for Creature moved. It checks that this is their first move this round and that they chose it. For example: when I move, I take 1d8 lightning.

**How it should work**

**Triggered by:** **Creature moved**. Only the holder of the effect takes part: they're the one who moved. The example here is an effect: “when I move, I take 1d8 lightning”.

**Reads:**

- The move: whether they chose it.
- Holder: whether they've already moved this round, and whether they're down.

**Decides and works out:**

1. Did they choose to move? If no, stop.
2. Condition “First move this round”. If no, stop.
3. Throw 1d8 and deal it to the holder, marked as done by the effect's rule.

**Changes and publishes:**

- **Damage dealt**, with this effect, the dice, lightning, and that the effect's rule did it. The holder is remembered as having moved this round.

**Scenarios:**

- *Normal:* Ben walks 10 ft, and 1d8 rolls 6: Damage dealt, 6 lightning. Health 30 to 24.
- *Boundary:* He walks again in the same round: nothing more.
- *Boundary:* He's pushed first and walks later: only the walk counts.
- *Boundary:* The damage takes him to 0: he goes down where he is.
- *Failure:* He's pushed 10 ft: nothing.
- *Failure:* He's immune to lightning: 6 dealt, 0 gets through.

### “At the start of the round”

`effect.listen.start`

**Intent:** at the start of each round, everyone's effects that respond to it happen to them.

**Today:** it also happens for someone who's down. In play the app gives it no creatures, so it never happens at all.

**What needs to change:**

- **Domain model:** An effect or an ability can have rules of its own, which run while it's on someone. Add Level, with the creatures on it. Today the app hands rules an empty list of creatures.
- **Events in the domain model:** Needs to carry all of this: Temporary health given (the target, the amount, and who or what gave it).
- **Filter, condition and formula:** nothing.
- **Rule:** remove this general rule. Each effect that does something at the start of the round gets its own rule, which listens for Round started. It checks that the holder isn't down. For example: at the start of the round, I gain 2 temporary health.

**How it should work**

**Triggered by:** **Round started**. Only the holder of the effect takes part. The example here is an effect: “at the start of the round, I gain 2 temporary health”.

**Reads:**

- Holder: whether they're down.

**Decides and works out:**

1. Condition “Is down”. If yes, stop.
2. Give the holder 2 temporary health.

**Changes and publishes:**

- **Temporary health given**, with the holder, 2 and this effect. It's added to what they have.

**Scenarios:**

- *Normal:* Ada has no temporary health: she has 2.
- *Boundary:* She keeps the effect for three rounds without being hurt: 2, then 4, then 6, because temporary health adds up.
- *Boundary:* She got the effect partway through this round: it starts next round.
- *Failure:* She's down: nothing, and her temporary health stays as it was.

## What those effects do

These general rules read a form on the effect to find out what it does. Each effect has its own rule instead, and that rule says it directly.

### Damage or healing from an effect's rule

`trigger.damage`

**Intent:** an effect that responds to an event can damage or heal its holder or the other creature. Damage can allow a save.

**Today:** healing does damage instead. A save is asked for even when there isn't one. A passed save always removes all the damage, because of a misspelled field. Amounts that add an attribute are ignored. The dice aren't recorded.

**What needs to change:**

- **Domain model:** An effect or an ability can have rules of its own, which run while it's on someone. How much it does, to whom and with what save isn't stored in the model.
- **Events in the domain model:** Needs to carry all of this: Attack hit (the attacker, the target, the Attack, the total, the defense and whether it's a critical); Damage dealt (who or what dealt it, the target, each part's dice, amount and type, what a save took off, and whether it was an effect's turn or an effect's rule); Healing given (the target, the amount, its dice, and who or what gave it); Save asked (who has to save, the attribute, the difficulty, what it's about, and the attack or hazard it came from).
- **Formula:** add “Amount with an attribute”: the dice plus someone's attribute modifier, never below 0.
- **Filter and condition:** nothing.
- **Rule:** remove this general rule. The effect's own rule throws the dice, asks for a save if it wants one, and deals damage or heals.

**How it should work**

**Triggered by:** The event the effect's own rule listens for. The example here is an effect: “when I'm hit, the attacker takes 1d6 plus my Fortitude modifier in poison, and an Agility save against 12 halves it”. It hears **Attack hit**, after its damage has been dealt. The holder is the target, and the attacker takes the poison.

**Reads:**

- Holder: Fortitude.
- Attacker: whether they're down, and their Agility save.

**Decides and works out:**

1. Condition “Is down” on the attacker. If yes, stop.
2. Formula “Amount with an attribute”: the dice plus the holder's Fortitude modifier, never below 0.
3. Ask the attacker for an Agility save against 12.
4. Formula “Damage after a save”: half, rounded down, on a pass.
5. Deal it to the attacker, marked as done by the effect's rule. An effect that heals would heal them here instead, with no save.

**Changes and publishes:**

- **Save asked**, with Agility, 12 and this effect.
- Damaging: **Damage dealt**, with the holder, this effect, the dice, poison, what the save took off, and that the effect's rule did it.
- Healing instead: **Healing given**, with this effect as the cause.

**Scenarios:**

- *Normal:* Ada (Fortitude +2) is hit and 1d6 rolls 5: 7 poison. The ghoul totals 9 on its save: 7.
- *Boundary:* The ghoul totals exactly 12: a pass, so 7 becomes 3.
- *Boundary:* Fortitude −2 and a roll of 1: −1 counts as 0, so nothing is dealt.
- *Boundary:* It asks for no save: the ghoul takes all 7, with no roll.
- *Failure:* The ghoul is immune to poison: 7 dealt, 0 gets through.
- *Failure:* The attacker is already down: nothing.

### Giving an effect from an effect's rule

`trigger.applyEffect`

**Intent:** an effect that responds to an event can put another effect on its holder or on the other creature.

**Today:** it works, but who gets which effect is hidden in the form.

**What needs to change:**

- **Domain model:** An effect or an ability can have rules of its own, which run while it's on someone.
- **Events in the domain model:** Needs to carry all of this: Attack hit (the attacker, the target, the Attack, the total, the defense and whether it's a critical); Effect offered (who it's for, the effect, who caused it, where it came from, and whether another save has already decided it).
- **Filter, condition and formula:** nothing.
- **Rule:** remove this general rule. The effect's own rule offers the new effect to whoever should get it.

**How it should work**

**Triggered by:** The event the effect's own rule listens for. The example here is an effect: “when I'm hit, the attacker is frightened”. It hears **Attack hit**, after its damage has been dealt. The holder is the target, and the attacker gets Frightened.

**Reads:**

- Attacker: whether they're down.
- The effect to give: Frightened, with its own Wisdom save against 13 as it lands (optional: none).

**Decides and works out:**

1. Condition “Is down” on the attacker. If yes, stop.
2. Offer Frightened to the attacker, caused by the holder. To give it to the holder instead, the rule names the holder here.

**Changes and publishes:**

- **Effect offered**, with the attacker, Frightened and the holder. It then asks for its save.

**Scenarios:**

- *Normal:* The ghoul hits Ada and totals 10 on its save against 13: it's frightened.
- *Boundary:* It totals exactly 13: it resists.
- *Boundary:* It's already frightened: Frightened says whether its rounds start over, stack or don't change.
- *Failure:* The attacker is down: nothing is offered.

### Using up the reaction

`trigger.spendReaction`

**Intent:** some effects' rules use up their holder's reaction, so they happen once a round.

**Today:** it works, but nothing records that the reaction was used, or on what.

**What needs to change:**

- **Domain model:** Creature says whether its reaction is used this round, and effects can stop someone reacting. An effect or an ability can have rules of its own, which run while it's on someone.
- **Events in the domain model:** New: Attack offered (the attacker, the target and the Attack); Reaction used (who used it, what for, and what it answered); Attack negated (the attacker, the target, the Attack and what negated it). Needs to carry all of this: Save asked (who has to save, the attribute, the difficulty, what it's about, and the attack or hazard it came from).
- **Condition:** add “Has a reaction left”, which takes a creature.
- **Filter and formula:** nothing.
- **Rule:** remove this general rule. The effect's own rule asks “Has a reaction left”, does what it does, then uses the reaction and publishes it. There are two kinds. One preempts an attack and can negate it, like the example here. The other changes how effective the attack is, such as raising defense once the roll is known.

**How it should work**

**Triggered by:** The event the effect's own rule listens for. The example here is an effect: “when someone attacks me, I use my reaction to step out of the way”. It takes an Agility save against 12, and passing it stops the attack. It hears **Attack offered**. The holder reacts, and the attacker is the one they react to.

**Reads:**

- Holder: whether they're down, whether their reaction is used this round, and whether an effect stops them reacting (optional: nothing does).

**Decides and works out:**

1. Condition “Has a reaction left”. It's no if they're down, have used it, or can't react. If no, stop.
2. Use the reaction.
3. Do what the effect says: here, ask for an Agility save against 12. On a pass, the attack is negated. On a fail, it carries on.

**Changes and publishes:**

- Their reaction is used until the next round starts: **Reaction used**, with who, this effect and what it answered.
- **Save asked**, with Agility, 12 and what it's for.
- Pass: **Attack negated**, with the attacker, the holder, the Attack and this effect. The attack ends as negated and never lands. The offer, the reaction and the save stay on the record.

**Scenarios:**

- *Normal:* Ada (Agility +2) is attacked, with her reaction left. She rolls 14, total 16: Reaction used, Save asked, then Attack negated.
- *Boundary:* She's attacked again in the same round: nothing, because her reaction is used.
- *Boundary:* She rolls 10, total exactly 12: the attack is negated.
- *Boundary:* The ghoul's roll would have hit her for 8, and she passes: the attack never lands, so she stays at 30. Both rolls stay on the record.
- *Failure:* She rolls 9, total 11: the attack carries on as usual, and her reaction is used.
- *Boundary:* The next round starts: she can react again.
- *Boundary:* Two of her effects could react to the same attack: only the first does.
- *Failure:* She dodged this round, which used her reaction: nothing.
- *Failure:* She's stunned and can't react: nothing, and her reaction isn't used.

### Making the attacker roll again

`trigger.reroll`

**Intent:** someone about to be hit can make the attacker roll again, and the lower roll counts.

**Today:** it never runs, and because the attack waits for it, the attack disappears. If it did run, two such effects would make one attack land twice.

**What needs to change:**

- **Domain model:** An effect or an ability can have rules of its own, which run while it's on someone. The attack being made remembers its roll that counts now, whether it's been rolled again and the reactions used. Creature says whether its reaction is used this round, and effects can stop someone reacting.
- **Events in the domain model:** New: Attack rerolled (the attacker, the target, both rolls, which one counts and what caused it); Reaction used (who used it, what for, and what it answered). Needs to carry all of this: Attack rolled (the attacker, the target, the Attack, both dice, the kept die, the total and every reason for advantage or disadvantage).
- **Condition:** add “Attack hits”, which takes the die, the total, the target's defense and the attacker's critical range. Add “Has a reaction left”, which takes a creature.
- **Filter and formula:** nothing.
- **Rule:** make this the own rule of the effect that has it. When an attack roll would hit its holder, use their reaction if it needs one, throw again and keep the lower roll. It can happen once per attack.

**How it should work**

**Triggered by:** **Attack rolled**, before it's decided. The holder of the effect is the target, and the attacker rolls again. The example here is an effect: “when I'm about to be hit, I use my reaction and they roll again; the lower roll counts”.

**Reads:**

- The attack's roll: its kept die, its total, how it was thrown, and whether it's been rolled again already.
- Holder: defense, whether they're down, whether their reaction is used this round, and whether an effect stops them reacting.
- Attacker: attack bonus and critical range (optional: 20).

**Decides and works out:**

1. Has this attack been rolled again already? If yes, stop.
2. Condition “Is down” on the holder. If yes, stop.
3. Condition “Attack hits”. If no, stop.
4. Condition “Has a reaction left”. If no, stop. An effect that doesn't need a reaction skips this step and the next.
5. Use the reaction.
6. Throw again with the same advantage or disadvantage, and add the attack bonus. The lower total counts.

**Changes and publishes:**

- **Reaction used**, with the holder, this effect and the attack.
- The attack's roll is replaced if the new one is lower. **Attack rerolled**, with both rolls, which counts and why.

**Scenarios:**

- *Normal:* Total 15 against defense 12. The new roll totals 9: 9 counts, and the attack misses.
- *Boundary:* The new roll totals 18: 15 still counts, and it hits.
- *Boundary:* The new roll totals exactly 12: 12 counts, and it hits.
- *Boundary:* The first roll was a natural 20 (total 25) and the new one totals 14: 14 counts. It hits, but isn't a critical.
- *Failure:* Total 11: it misses anyway, so nothing is used.
- *Failure:* A second effect like this one: no third roll, because an attack is rolled again only once.

## Auras

An aura is an effect that spreads from the one who has it to those nearby. The effect's own rules say what happens to someone coming in and leaving.

### Noticing who is in an aura

`aura.listen`

**Intent:** an aura gives its effect to those it's for within its reach. It moves with its holder and doesn't go through walls.

**Today:** it never works. A move doesn't say whose aura to check, and the rule compares feet with squares and ignores walls.

**What needs to change:**

- **Domain model:** Add Modifier: one entity with a kind. The aura kind has how far it reaches in feet, who it's for and whether it includes its holder. Add Level, with the creatures on it. Today the app hands rules an empty list of creatures. Allegiance belongs to Creature (today only characters have it), and which sides are friends or enemies is a table the GM can see and edit.
- **Events in the domain model:** Needs to carry all of this: Creature moved (who moved, from where, to where, and whether they chose to); Aura checked (the aura, its holder, the other creature and whether they're inside).
- **Filter:** add “Auras on a creature”: the aura modifiers from its effects and gear.
- **Condition:** add “Is within the aura”, which takes the aura, its holder and the other creature. It's yes if the other is within reach, no wall is between them, the aura is for them, and neither of them is down.
- **Formula:** nothing.
- **Rule:** keep this one general, because it changes nothing: it only says who is in and who is out. When anyone moves, a round starts, someone goes down or an effect with an aura ends, go through each aura on the level and each creature, ask “Is within the aura”, and publish who is in and who is out.

**How it should work**

**Triggered by:** Any of four events: **Creature moved**, **Round started**, **Went down** or **Effect ended**. Each aura's holder takes part, with every creature on the level.

**Reads:**

- Level: its creatures, where they are and whether they're down, and its walls and closed doors.
- Each holder: the auras from their effects and gear, and their allegiance.
- Each aura: how far it reaches, who it's for, and whether it includes its holder.
- The table of sides.

**Decides and works out:**

1. Filter “Auras on a creature”, for each creature on the level. Leave out an effect they only have from someone else's aura.
2. For each aura and each creature, condition “Is within the aura”: within reach between middles, nothing blocking, and it's for them. It's no if either of them is down.
3. An aura that has just ended has nobody inside it.

**Changes and publishes:**

- For each aura and creature: **Aura checked**, with the holder, the creature, the aura and whether they're inside. No facts change.

**Scenarios:**

- *Normal:* Cass has a 10 ft aura for allies. Ben walks to 8 ft from her: Aura checked, inside.
- *Boundary:* Exactly 10 ft: inside. At 10.5 ft, outside.
- *Boundary:* Cass moves and Ben stands still: it's checked just the same.
- *Boundary:* It includes its holder: Cass is inside her own aura.
- *Failure:* A wall is between them at 8 ft: outside.
- *Failure:* Cass goes down: everyone is outside.
- *Failure:* A ghoul is 5 ft away: outside, because the aura is for allies.

### Coming into an aura

`aura.apply`

**Intent:** coming within an aura puts its effect on, once. Someone who passes the save is safe until they leave.

**Today:** it offers the effect again every time. Someone who passed the save is asked again.

**What needs to change:**

- **Domain model:** An effect has rules of its own. Which effect an aura gives is in one of them. Add “effect on a creature”: which effect, who it's on, who caused it, how many rounds are left, and the aura or hazard it came from. An aura remembers who passed its save until they leave.
- **Events in the domain model:** Needs to carry all of this: Effect offered (who it's for, the effect, who caused it, where it came from, and whether another save has already decided it); Aura checked (the aura, its holder, the other creature and whether they're inside).
- **Condition:** add “Has this effect”, which takes the creature, the effect and, if it matters, which aura it came from.
- **Filter and formula:** nothing.
- **Rule:** remove this general rule. Each effect with an aura gets its own rule, which listens for Aura checked. When someone is inside, it offers them the effect it gives, if they don't have it from any aura and haven't passed this one's save.

**How it should work**

**Triggered by:** **Aura checked**, saying someone is inside. The aura's holder takes part, and the creature inside.

**Reads:**

- The aura: who has passed its save (optional: nobody). Which effect it gives is in its own rule.
- Creature: the effects on them from auras.

**Decides and works out:**

1. Condition “Has this effect” from any aura. If yes, stop: the same effect from two auras counts once.
2. Have they passed this aura's save since they came in? If yes, stop.
3. Offer the effect, caused by the holder and from this aura.

**Changes and publishes:**

- **Effect offered**, with the creature, the effect, the holder and the aura.
- If they pass its save, it's resisted, and the aura remembers them until they leave.
- If it lands, it doesn't count down while they're inside.

**Scenarios:**

- *Normal:* Ben comes into Cass's aura of Courage, which allows no save: Effect offered, and he has Courage.
- *Boundary:* He moves about inside it: he has it already, so nothing more happens.
- *Boundary:* He walks from one Courage aura into another with the same effect: he has it once.
- *Boundary:* A ghoul passed the save against an aura of fear and moves about inside it: it isn't asked again.
- *Failure:* The ghoul passes the save against an aura of fear: Effect resisted, “passed the save”. When it leaves and comes back, it's asked again.

### Leaving an aura

`aura.leave`

**Intent:** leaving an aura ends its effect, or lets it run out by itself, as the aura says.

**Today:** it never ends anything, because it can't tell whether they have the effect. Letting it run out isn't handled.

**What needs to change:**

- **Domain model:** Add “effect on a creature”: which effect, who it's on, who caused it, how many rounds are left, and the aura or hazard it came from. An effect has rules of its own, and what happens on leaving its aura is in one of them. An aura remembers who passed its save until they leave.
- **Events in the domain model:** New: Effect started counting down (who has it, the effect and its rounds). Needs to carry all of this: Aura checked (the aura, its holder, the other creature and whether they're inside).
- **Condition:** add “Has this effect”, which takes the creature, the effect and, if it matters, which aura it came from.
- **Filter and formula:** nothing.
- **Rule:** remove this general rule. Each effect with an aura gets its own rule, which listens for Aura checked. When someone is outside and has the effect it gives, it ends that effect or starts counting it down. Forget that they passed the save.

**How it should work**

**Triggered by:** **Aura checked**, saying someone is outside. The aura's holder takes part, and the creature outside.

**Reads:**

- Creature: the effects on them, and which aura each came from.
- The aura: who has passed its save. What happens on leaving is in its own rule.
- The effect: its duration.

**Decides and works out:**

1. Forget that they passed this aura's save.
2. Condition “Has this effect” from this aura. If no, stop.
3. An aura whose rule ends it: end it. An instant effect always ends.
4. An aura whose rule lets it run out by itself: start its full duration now.

**Changes and publishes:**

- Ends: it comes off. **Effect ended**, with “left the aura”.
- Runs out by itself: it stays, no longer tied to the aura. **Effect started counting down**, with its rounds.

**Scenarios:**

- *Normal:* Ben walks from 8 ft to 15 ft from Cass, and Courage ends on leaving: Effect ended.
- *Boundary:* It runs out by itself and lasts 3 rounds: it stays, with 3 rounds left from now.
- *Boundary:* A permanent effect that runs out by itself: it stays for good.
- *Boundary:* Someone never had the effect: nothing is published.
- *Failure:* None. Leaving always works. If Cass goes down or the aura ends, everyone inside counts as having left.

## Progression

### Progressing

`progression.health`

**Intent:** characters progress through rewards for completing objectives. A reward can grant any number of things.

**Today:** it never runs. As written, it listens for a milestone and always gives more maximum health (1d8 + Fortitude).

**What needs to change:**

- **Domain model:** add Objective, with who it's for, whether it's complete and its rewards. Add Reward: a list of grants, each an attribute change, an item, currency, a new objective, knowledge, more maximum health and so on. A Discovery can grant an objective, and says who receives it: whoever found it, everyone who learns it, or the whole party.
- **Events in the domain model:** New: Objective completed (the objective); Objective given (the objective, who it's for, and what gave it or who shared it); Reward granted (who got it, the objective and everything received); Reward refused (the objective and why); Objective shared (the objective, who shared it and with whom); Item offered (the item, whose reward it is and who can accept it); Item given on (the item, who gave it and to whom). Needs to carry all of this: Hidden thing found (who found it, and the discovery, hazard or trigger); Max health raised (who it's for, how much, the dice and what caused it).
- **Filter:** add “Containers with room”, which looks through someone's gear for containers the item can go in. Add “Party members who can accept it”: those in the party with at least one.
- **Condition:** nothing.
- **Formula:** use “Room”, from putting an item somewhere.
- **Rule:** replace this one. When an objective is completed, give each of its grants to the characters it's for, and publish what each received. More maximum health is one possible grant, not automatic. An item goes into a container with room, or the player chooses who to give it to.
- **New rule:** when a discovery that grants an objective is found, give that objective to those the discovery says.
- **New rule:** when someone shares an objective, add the party members they chose to those it's for.

**How it should work**

**Triggered by:** **Objective completed**. The objective takes part, with the characters it's for. A second rule hears **Hidden thing found**, for a discovery that grants an objective. A third hears **Objective shared**, with who shared it and the party members they chose.

**Reads:**

- Objective: who it's for, whether it's already complete, and its rewards (optional: none).
- Each reward: its grants, and what each one is and how much.
- Discovery, for the second rule: the objective it grants (optional: none), and who receives it.
- For an item: the containers in their gear and what's in them. If none has room, the same for the rest of the party.

**Decides and works out:**

1. Is it already complete? If yes, stop.
2. Mark it complete.
3. Go through the characters it's for, and each grant in its rewards. If a grant uses dice, the player rolls them.
4. Give each grant that isn't an item.
5. For an item, filter “Containers with room” on their gear. If there's one, it goes in the first.
6. If there isn't, filter “Party members who can accept it”. The player picks one of them from a list, and it goes in that character's container.
7. For the second rule: if the discovery grants an objective, give it to those the discovery says.
8. For the third rule: add each party member they chose who doesn't have the objective yet.

**Changes and publishes:**

- The objective is complete. For each character: **Reward granted**, with everything they received.
- A grant of maximum health: **Max health raised**, with how much and the dice.
- A grant of a new objective: **Objective given**. A discovery's objective and a shared one are given the same way.
- An item with no room: **Item offered**, with who can accept it. Once the player picks someone: **Item given on**.
- Already complete: **Reward refused**, with “already complete”.

**Scenarios:**

- *Normal:* “Find the ledger” is for Ada and Ben, and grants 50 crowns and +1 Wisdom. Each gets both: two Reward granted.
- *Normal:* A discovery says its objective is for whoever found it. Ada finds it and gets the objective. She shares it with Ben, who was absent, and he has it too.
- *Normal:* A discovery says its objective is for the whole party: everyone gets it.
- *Boundary:* It has no rewards: it's complete, and Reward granted says nothing was granted.
- *Boundary:* It grants 1d8 maximum health and Ada rolls 5: Max health raised by 5. Fortitude isn't added.
- *Boundary:* Ben is down when it's completed: he still gets it.
- *Boundary:* A letter grants no objective: finding it gives nothing here.
- *Boundary:* Ada's reward is a lantern and her pack is full. Ben and Cass have room, so she picks from those two and gives it to Ben.
- *Boundary:* Ada shares it with Ben, who already has it: nothing changes for him.
- *Failure:* The GM completes it twice: the second time gives Reward refused, “already complete”.

### Gaining maximum health

`progression.applyHealth`

**Intent:** when maximum health goes up, current health goes up by the same amount, so nobody ends up looking hurt because of it. It doesn't revive someone who's down.

**Today:** it raises current health. It would also revive someone who's down. Raising the maximum itself is left to code, and the record doesn't say what caused the change.

**What needs to change:**

- **Domain model:** only the events below.
- **Events in the domain model:** Needs to carry all of this: Health changed (the creature, health, temporary health and maximum health before and after, the cause, and what the maximum cut off); Max health raised (who it's for, how much, the dice and what caused it).
- **Filter, condition and formula:** nothing.
- **Rule:** when a reward raises maximum health, raise both the maximum and current health by that amount. If they're down, raise only the maximum.

**How it should work**

**Triggered by:** **Max health raised**. The creature whose maximum goes up takes part.

**Reads:**

- Creature: maximum health, health, and whether they're down.
- How much it goes up, and what caused it.

**Decides and works out:**

1. Add the amount to the maximum.
2. Condition “Is down”. If no, add it to their health too.

**Changes and publishes:**

- Their maximum and health change: **Health changed**, with both before and after and the cause. Temporary health stays as it is.

**Scenarios:**

- *Normal:* Ben has 20 of 25 and gains 5: 25 of 30.
- *Boundary:* He has 25 of 25: 30 of 30.
- *Boundary:* He's down at 0 of 25: 0 of 30, still down.

## Asking for rolls

### Asking for a check

`check.ask`

**Intent:** a player who's there is asked to roll the check. For anyone else, the server rolls at once.

**Today:** asking works. An effect that changes all checks, such as Fear, has no effect on a skill check.

**What needs to change:**

- **Domain model:** only the events below.
- **Events in the domain model:** Needs to carry all of this: Check asked (who has to check, the skill, what it's for, hurrying or the GM's advantage or disadvantage, and whether it's hidden from the player); Check requested (who has to check, the skill, the bonus, what it's for and every reason); Check rolled (who checked, the skill, both dice, the kept die, the total, what it's for and every reason).
- **Formula:** advantage and disadvantage on a check counts effects on that skill, on all checks and on the skill's attribute.
- **Filter and condition:** nothing.
- **Rule:** nothing, beyond recording those reasons.

**How it should work**

**Triggered by:** **Check asked**. The creature who has to make the check takes part.

**Reads:**

- Creature: the attributes the skill uses, modifiers to the skill, and whether a player who's there plays them.
- The check: the skill, what it's for, and whether the result is hidden from the player (optional: it isn't).
- The GM's own advantage or disadvantage (optional: missing means the system's own).

**Decides and works out:**

1. If the GM chose, use that. If not, combine what modifiers give on this skill, on all checks and on the skill's attribute. One of each cancels out.
2. Is there a player to roll? If yes, ask them and wait. If no, the server rolls now.
3. Formula “Skill bonus”: the best of the skill's attributes, plus modifiers.
4. Work out the total.

**Changes and publishes:**

- A player rolls: **Check requested**, with the skill, the bonus and every reason.
- Rolled: **Check rolled**, with both dice, the kept die, the total, every reason and what it's for. It has no pass or fail: whoever asked decides that.

**Scenarios:**

- *Normal:* Ada (Intellect +2) is asked for Investigation. She clicks Roll and gets 11: Check rolled, 13.
- *Boundary:* Medicine uses Intellect or Fortitude: with +2 and +0, +2 counts.
- *Boundary:* Fear gives disadvantage on all checks and an effect gives advantage on Stealth: they cancel out.
- *Boundary:* The GM gives advantage while she has Fear: advantage counts, because the GM chose.
- *Failure:* The player never rolls: it stays asked, and the GM can roll it for them.

### Asking for a save

`save.ask`

**Intent:** a player who's there is asked to roll the save. For anyone else, the server rolls at once.

**Today:** asking works. Effects that make someone fail a save automatically are ignored.

**What needs to change:**

- **Domain model:** add Modifier: one entity with a kind, including “fails this save”.
- **Events in the domain model:** New: Save resolved (who saved, pass or fail, the dice, the total, the difficulty, what it's about, every reason, and what made it fail automatically). Needs to carry all of this: Save asked (who has to save, the attribute, the difficulty, what it's about, and the attack or hazard it came from); Save requested (who has to save, the attribute, the difficulty, what it's about and every reason).
- **Condition:** add “Fails automatically”, which takes the creature and the attribute.
- **Filter and formula:** nothing.
- **Rule:** ask “Fails automatically” first. If yes, publish the failure and why, with no roll. If they've already thrown a save for the same attack or hazard, use that throw again, as in the old app. Otherwise ask for the save as today.

**How it should work**

**Triggered by:** **Save asked**. The creature who has to save takes part.

**Reads:**

- Creature: the attribute, modifiers to that save and to all saves, “fails this save” modifiers (optional: none), and whether a player who's there plays them.
- The save: the attribute, the difficulty, what it's about, and whether the result is hidden from the player (optional: it isn't).
- The attack or hazard it came from, and this creature's earlier throw for it (optional: none).
- The GM's own advantage or disadvantage (optional: missing means the system's own).

**Decides and works out:**

1. Condition “Fails automatically”. If yes, it's a fail, with no roll.
2. If they've already thrown a save for the same attack or hazard, use that die again.
3. Otherwise, use the GM's choice, or combine what their modifiers give. A player who's there is asked to roll. For anyone else the server rolls now.
4. Formula “Save bonus”: the attribute and its modifiers. Add it to the die.
5. It's a pass if the total is at least the difficulty.

**Changes and publishes:**

- A player rolls: **Save requested**, with the attribute, the difficulty, what it's about and every reason.
- Decided: **Save resolved**, with pass or fail, the dice, the total, the difficulty, every reason and what it's about. The rule that asked then carries on.
- Fails automatically: **Save resolved**, a fail, with the effect that caused it and no dice.

**Scenarios:**

- *Normal:* Ben (Agility +2) needs 13 and rolls 14: Save resolved, pass, 16.
- *Boundary:* He rolls 11: total exactly 13, a pass.
- *Boundary:* A natural 1 or 20 isn't special: with +2, a 20 is 22.
- *Boundary:* One hazard asks for Agility, then its effect asks for Fortitude: the same die counts for both, each with its own bonus.
- *Failure:* He rolls 10: total 12 against 13, a fail.
- *Failure:* He's stunned and fails Agility saves: a fail, “stunned”, with no dice.
- *Failure:* The player never rolls: it stays asked, and the GM can roll it for them.

## The domain model changes together

This is the same list of changes as above, in the order they'd need doing.

1. **Creature.** Allegiance, being hidden, concentration, used reaction and first move belong to every creature, not only characters. A character is made from a creature.
2. **Level.** It has the creatures, hazards, triggers and discoveries on it.
3. **Sides.** Which sides are friends or enemies is a table the GM can see and edit.
4. **Modifier.** One entity with a kind, such as a bonus, advantage, resistance, an aura's reach, or fails this save.
5. **Effect.** It has rules of its own, and they say everything it changes: as it lands, each round, when an event happens, when its holder is hurt, when it's shaken off, and to anyone in its aura. Only plain values stay on it: its duration, its dice, its save's difficulty, whether it needs concentration, and what happens when it's put on again. Add Dodging and Assisted.
6. **Effect on a creature.** Which effect, on whom, who caused it, rounds left, and where it came from.
7. **Attack.** Bonus to hit, damage, range and effects, from a weapon, an ability or bare hands.
8. **Action, bonus action and reaction.** What a system defines that someone can do. A reaction names the event that triggers it. Each says what it needs of its target: next to them, visible, or only sensed, and by which sense. None of them says how it's used in play.
9. **Hazard, Trigger and Discovery.** Each has a place and can be hidden and found. Hazard and Trigger each have an area, and a trigger can set off several hazards. A hazard's harm can linger on a creature after it leaves.
10. **Objective and Reward.** A reward is a list of grants of any kind. A discovery says who receives its objective, and an objective can be shared.
11. **Events.** The next part lists every one, with what it carries. Anything that can fail publishes the failure and why. A negated attack never lands: the engine sees to that when it reconciles the round, and keeps the record of it.

Facts about “this round”, such as a used reaction, a first move or whom a hazard has caught, start afresh when the next round does. The platform does that.

## Every event, and who hears it

“The platform” means something a person, the clock or the map does, rather than a rule.

- **Attack declared**. Published by the platform (someone choosing to attack). Heard by “Rolling an attack”.
- **Attack offered** (new). Published by “Rolling an attack”. Heard by “When I'm attacked”, “Using up the reaction”.
- **Attack negated** (new). Published by “Using up the reaction”. Heard by no rule, but “Rolling an attack” ends the attack.
- **Roll influenced** (new). Published by “When I'm attacked”. Heard by no rule, but “Rolling an attack” counts it.
- **Attack rolled**. Published by “Rolling an attack”. Heard by “Letting the target react to an attack roll”, “Deciding whether an attack hits”, “Assist”, “When I'm about to be hit”, “Making the attacker roll again”.
- **Attack rerolled** (new). Published by “Letting the target react to an attack roll”, “Making the attacker roll again”. Heard by no rule, but “Deciding whether an attack hits” uses the roll that counts.
- **Attack hit**. Published by “Deciding whether an attack hits”. Heard by “Dealing damage with a hit”, “When I'm hit”, “When I hit someone”, “Damage or healing from an effect's rule”, “Giving an effect from an effect's rule”.
- **Attack resolved** (new). Published by “Rolling an attack”, “Deciding whether an attack hits”, “Dealing damage with a hit”. Heard by “Setting a hazard alight”.
- **Reaction used** (new). Published by “Letting the target react to an attack roll”, “Dodge”, “When I'm about to be hit”, “Using up the reaction”, “Making the attacker roll again”. Heard by no rule: it's only a record.
- **Damage dealt**. Published by “Dealing damage with a hit”, “Healing or hurting each round”, “Being hurt by a hazard”, “When I'm hit”, “When I move”, “Damage or healing from an effect's rule”. Heard by “Taking damage”, “Losing health to an effect”.
- **Damage taken** (new). Published by “Taking damage”, “Losing health to an effect”. Heard by no rule, but “Dealing damage with a hit” puts it in Attack resolved.
- **Was hurt** (new). Published by “Taking damage”, “Running effects at the end of a round”. Heard by “Keeping concentration when hurt”, “Keeping concentration through damage over time”, “Ending an effect because its holder is hurt”, “When I'm hurt”.
- **Healing given**. Published by the platform (an item, an ability or the GM), “Healing or hurting each round”, “Damage or healing from an effect's rule”. Heard by “Healing”.
- **Temporary health given**. Published by the platform (an item, an ability or the GM), “At the start of the round”. Heard by “Gaining temporary health”.
- **Health restored**. Published by the platform (the GM). Heard by “Restoring to full health”.
- **Health changed**. Published by “Taking damage”, “Healing”, “Gaining temporary health”, “Restoring to full health”, “Losing health to an effect”, “Gaining maximum health”. Heard by “Going down”.
- **Went down**. Published by “Going down”. Heard by “Going down breaks concentration”, “Noticing who is in an aura”.
- **Item placement asked**. Published by the platform (someone moving an item). Heard by “Putting an item somewhere”.
- **Item placement allowed**. Published by “Putting an item somewhere”. Heard by the platform, which moves the item.
- **Item placement refused** (new). Published by “Putting an item somewhere”. Heard by no rule: it's only a record.
- **Concentration broken**. Published by “Going down breaks concentration”, “Keeping concentration when hurt”, “Keeping concentration through damage over time”, “Putting an effect on someone”. Heard by “Ending what concentration kept up”.
- **Effect offered**. Published by the platform (an item or an ability), “Dealing damage with a hit”, “Being hurt by a hazard”, “When I hit someone”, “When I'm hurt”, 3 more. Heard by “Putting an effect on someone”.
- **Effect applied**. Published by “Putting an effect on someone”, “Saving against an effect as it lands”, “Dodge”, “Assist”. Heard by no rule: it's only a record.
- **Effect resisted**. Published by “Putting an effect on someone”, “Saving against an effect as it lands”. Heard by no rule, but an aura uses it to remember who passed.
- **Effect's turn**. Published by “Running effects at the end of a round”. Heard by “Healing or hurting each round”, “Counting an effect down”.
- **Effect counted down**. Published by “Counting an effect down”. Heard by no rule: it's only a record.
- **Effect started counting down** (new). Published by “Leaving an aura”. Heard by no rule: it's only a record.
- **Effect ended**. Published by “Ending what concentration kept up”, “Counting an effect down”, “Ending an effect because its holder is hurt”, “Shaking off an effect”, “Assist”, 2 more. Heard by “Noticing who is in an aura”.
- **Shake-off tried**. Published by the platform (someone spending their action on it). Heard by “Shaking off an effect”.
- **Shake-off failed** (new). Published by “Shaking off an effect”. Heard by no rule: it's only a record.
- **Dodge declared**. Published by the platform (someone choosing to dodge). Heard by “Dodge”.
- **Dodge failed** (new). Published by “Dodge”. Heard by no rule: it's only a record.
- **Help given**. Published by the platform (someone choosing to help). Heard by “Assist”.
- **Help failed** (new). Published by “Assist”. Heard by no rule: it's only a record.
- **Search rolled**. Published by the platform (the roll after someone searches). Heard by “Assist”, “Finding hidden things”, “Finding someone hidden”.
- **Hidden thing found**. Published by “Finding hidden things”. Heard by “Progressing”.
- **Search resolved** (new). Published by “Finding hidden things”, “Finding someone hidden”. Heard by no rule: it's only a record.
- **Hide chosen** (new). Published by the platform (someone picking Hide for their turn). Heard by “Choosing where to hide”.
- **Hide planned** (new). Published by “Choosing where to hide”. Heard by the platform, which moves them there.
- **Hiding failed**. Published by “Choosing where to hide”, “Hiding”, “Setting how hard they are to find”. Heard by no rule: it's only a record.
- **Hide attempted**. Published by the platform (the hide finishing). Heard by “Hiding”.
- **Hidden**. Published by “Setting how hard they are to find”. Heard by no rule: it's only a record.
- **Revealed**. Published by “Finding someone hidden”, “Being seen while moving”, “Being found up close”, “Giving yourself away by acting”. Heard by no rule: it's only a record.
- **Creature moved**. Published by the platform (a creature moving on the map). Heard by “Being seen while moving”, “Being found up close”, “When I move”, “Noticing who is in an aura”.
- **Act finished** (new). Published by the platform (an attack, an item, some help or an aimed area being over). Heard by “Giving yourself away by acting”.
- **Area aimed**. Published by the platform (someone aiming an area). Heard by “Setting a hazard alight”.
- **Entered hazard**. Published by the platform (a creature moving on the map). Heard by “Being caught by a hazard”.
- **Left hazard**. Published by the platform (a creature moving on the map). Heard by “Being caught by a hazard”.
- **Round started**. Published by the platform (the clock). Heard by “Being caught by a hazard”, “At the start of the round”, “Noticing who is in an aura”.
- **Round ended**. Published by the platform (the clock). Heard by “Running effects at the end of a round”, “Being caught by a hazard”, “Being hurt by a hazard”, “Setting a hazard alight”.
- **Caught by hazard**. Published by “Being caught by a hazard”. Heard by “Being hurt by a hazard”.
- **Lingering harm changed** (new). Published by “Being hurt by a hazard”. Heard by no rule: it's only a record.
- **Fire landed** (new). Published by “Setting a hazard alight”. Heard by “Setting a hazard alight”.
- **Hazard lit**. Published by “Setting a hazard alight”. Heard by “Burning”.
- **Hazard changed** (new). Published by “Burning”. Heard by no rule: it's only a record.
- **Hazard's time ran out** (new). Published by the platform (the clock). Heard by “Burning”.
- **Hazard spent** (new). Published by “Burning”. Heard by no rule: it's only a record.
- **Aura checked**. Published by “Noticing who is in an aura”. Heard by “Coming into an aura”, “Leaving an aura”.
- **Objective completed** (new). Published by the platform (the GM). Heard by “Progressing”.
- **Objective given** (new). Published by “Progressing”. Heard by no rule: it's only a record.
- **Objective shared** (new). Published by the platform (someone sharing an objective). Heard by “Progressing”.
- **Reward granted** (new). Published by “Progressing”. Heard by the platform, which adds the items, currency, attribute changes and knowledge.
- **Item offered** (new). Published by “Progressing”. Heard by the platform, which shows the player who can accept the item.
- **Item given on** (new). Published by “Progressing”. Heard by the platform, which moves the item.
- **Reward refused** (new). Published by “Progressing”. Heard by no rule: it's only a record.
- **Max health raised**. Published by “Progressing”. Heard by “Gaining maximum health”.
- **Check asked**. Published by the platform (the GM), “Hiding”. Heard by “Asking for a check”.
- **Check requested**. Published by “Asking for a check”. Heard by the platform, which shows the player a Roll button.
- **Check rolled**. Published by “Asking for a check”. Heard by “Assist”, “Setting how hard they are to find”.
- **Save asked**. Published by the platform (the GM), “Keeping concentration when hurt”, “Keeping concentration through damage over time”, “Putting an effect on someone”, “Healing or hurting each round”, 7 more. Heard by “Asking for a save”.
- **Save requested**. Published by “Asking for a save”. Heard by the platform, which shows the player a Roll button.
- **Save resolved** (new). Published by “Asking for a save”. Heard by the rule that asked, “Saving against an effect as it lands”, “Assist”.

**Events that go away:** the ones for an attack that stands, an attack that missed, an effect's damage, an effect being triggered, and a milestone. The two that marked effects as finished at a round's end also go, and so does the one that set Stealth, because Hidden carries the total. Attack resolved, Damage dealt and Was hurt say those things now.

**No rule hears these today, and nothing here covers them.** They're missing rules, for later:

- What an effect does once, as it lands: instant healing or damage, temporary health, and strain.
- The save some effects allow at the start of a round.
- Effects that end when their holder attacks, such as invisibility.
- What using an item does, such as a healing draught granting Regeneration, and the damage of an ability aimed at an area.
- Stabilized: an effect that removes recurring damage from someone who's down.
- Sensing someone by hearing, smell or mind. Today creatures only have sight, so nothing can reach a target through a wall that way.
- Overwatch: attack when a hostile target enters a designated area. It needs an area that a creature can designate, an event for entering any area and not only a hazard, the condition “Is an enemy of”, and an attack as what it does.
