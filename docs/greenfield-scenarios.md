# Scenarios the domain model must carry

G0's worked scenarios ([greenfield-plan.md](greenfield-plan.md), step 3). Each is written out end to end before the
model is signed off: the commands it takes, the events it records, and the rows (definitions and projections) it
leaves. Gathered from the project's history; the source of each is in brackets. Add to it whenever play or a
decision shows a case it doesn't cover.

**Sources:** WA = [work-areas.md](work-areas.md) and the P5b decisions (2026-12-05 to 12-08); HZ = the hazards design
(2026-11-27); AR = the areas design (2026-11-25); EN = the encounter rules (2026-11-05); B = a backlog item by its ID;
PS = the Phase 2 play session (2026-12-04); R = the playtest notes (2026-11-25).

## Worlds, campaigns, runs and versions

1. A world publishes version 2 mid-campaign; Campaign 1 updates to it, publishes, and Run A takes the new campaign
   version while Run B stays where it was. Both keep playing, each seeing exactly the definitions its pin names. [WA]
2. A world item seen from a campaign is read-only there; the campaign adds its own items alongside it, never changing
   the world's. [WA, P5b-6a]
3. A run updates its pin and the campaign has fixed a typo in a character's description: the run gets the fix,
   except where the run had changed that field itself (the run wins). [WA]
4. A campaign drops a character a run already has: the character stays in that run, with what it had. [WA]
5. A campaign deletes a character and adds a new one: the run's copy of the deleted one never turns into the new one
   (identities are never reused). [B52]
6. Two GMs each build their own world and campaign from scratch (the bake-off); neither sees or edits the other's.
   [P5b]
7. A run started, played for weeks, and its pin updated twice: a replay of its first session reads the definitions of
   its first pin, not today's. [Loren 2026-12-08]

## Characters, creatures and the actor

8. Sherlock Holmes is one of the campaign's characters; two runs of the campaign each have their own Sherlock: one
   on 2 of 9 health and disguised as "Mr. Sigerson" (a name change only that run sees), the other untouched. [WA]
9. "Mother" is remade on a Construct template instead of Human: her hit dice, type and speeds now come from
   Construct; her name, description and portrait stay her own. [Loren 2026-12-08]
10. Human sets the baselines (5 ft/s walking, 1d10 hit dice); every human character inherits them; a character's
    hit dice can't be edited on the character (a guardrail), and the editor shows them disabled. [Loren 2026-12-07]
11. The rule list of what a character may change is edited (name, description, portrait, attributes, gear, tags,
    rank…): a field moves onto or off the list without a schema change. [Loren 2026-12-07]
12. A player creates their character from Human, choosing a profession's starting rank; it waits in the Tavern
    until it joins a run. [WA, P5b-7d-2b-2]
13. Milo leaves Run A for the Tavern with 3 of 8 health, a scar (a tag), a new name and two coils of rope in his
    pack; he joins Run B with all of it, and his journal shows entries written in both runs. [Loren 2026-12-08]
14. Milo comes back to Run A later: he has the same place in that run as before, starting from what he has now.
    [P5b-7d-2b-2]
15. The GM makes a character during a session (a stranger at the inn) on a creature template: it belongs to that
    run alone, and no other run or the campaign sees it. [Loren 2026-12-07]
16. A player is absent: the GM marks them in the lobby as "GM plays", then clicks their character's token in the
    game to play as them; the player arrives mid-session and takes their character back. [PS, the lobby]
17. A player takes temporary control of one of the GM's characters (a hireling), without it becoming theirs. [Loren
    2026-12-07]
18. A GM playing as a character can't edit the world from there, and "Back to GM" returns them where they were. [B49]
19. A character's capabilities come from its sources: its creature's kind, its profession's ranks (cumulative: a
    Private Eye keeps what Beat Cop and Detective gave), its equipment, and later its background. [P2-6e, B28]
20. A charmed character regards its friends as enemies while they still regard it as an ally; the town watch is the
    party's ally and a cult's enemy (relationships, not sides). [B26]
21. A character exists in one place: its token on another level is a placeholder until that level is staged for
    play, and moving the party there moves its presence. [B27]

## Maps, placements and tokens

22. The GM places 18 rats and five GM characters in the map editor; every new run starts with them where they were
    placed; in Run A play moves a rat, and the world later moves the placement: Run A's rat stays where play left
    it, a new run starts from the new spot. [Loren 2026-12-08]
23. A campaign places its own character on one of the world's maps (campaigns add). [B53]
24. A token takes a level link down a staircase to a level shaped differently; the link goes both ways unless noted,
    each end drawn on its own level, and the token is never lost outside the walls. [B36, R13]
25. In a round, a level link prompt waits until the replay shows them reaching the link. [R13]
26. The party start is marked in the world's map editor and published; new characters joining a run appear there.
    [P5b-7d-3b]
27. A door is locked in the definition (how a run starts); in Run A it's picked open, in Run B it stays locked. [WA]
28. Fog of war: each player's characters remember what they've seen on each level, per run. [P5b-7d-3b]

## Hazards and areas

29. A spike pit: dormant until someone steps in; instant; once per creature; stops the mover; visible once
    triggered (Search DC 14); 2d6 piercing, Agility DC 12 for half; the GM re-arms it. [HZ]
30. A collapsing floor: falls in on the first one through and is gone from the map (a once-only hazard is spent).
    [HZ]
31. A gas trap: dormant, set off by a pressure plate elsewhere (a map trigger) or by stepping in; then a cloud for 10
    rounds catching whoever starts a round in it; hissing heard even while hidden; Poisoned on a failed Fortitude
    save. Set off mid-round, it's a cloud from the next round. [HZ, X]
32. A fire wall left by an action burns whoever crosses it, in a round or walking out of combat, and its harm
    lingers: +1 damage for each interval inside, then 2 less each interval after leaving, until it's gone. [AR, HZ]
33. A burning character takes the stairs mid-encounter: the burn goes with them to the next level. [Loren 2026-12-07]
34. Oil, then fire: Mira improvises tipping an oil barrel (2 s, Might DC 12) and draws where it lands; on a plain
    miss the GM places it, on a natural 1 it goes astray at random; next round a thrown torch lights the slick, which
    burns for 3 rounds and is spent. [AR]
35. Sewer gas, never shown: a walker gets a roll prompt for their own save, then poison that fades 2 points per 6 s
    walked unless they make the save. [AR]
36. A frozen pond halves walking speed; fire melts it to deep water (permanently); a cone of cold over the harbour
    freezes it, walkable and slippery. [AR, P]
37. A ghoul's stench: an aura following it; enemies coming within 10 ft save or are Poisoned while inside; a pass
    keeps them safe until they leave and come back; walls block it. [AR]
38. A pressure plate fires a dart line down the hall; finding the plate doesn't reveal the darts; a lever across the
    room opens a trap door over an acid pool. [AR]
39. Morning fog cuts sight to 10 ft for everything: sight, fog of war, targets, Hide's blind spots. [AR, P]
40. A trap set off out of a player's sight shows them no marker, though any lasting effect it left is seen. [R6]
41. Lingering harm keeps ticking as game time passes out of combat (the GM advancing time, a rest). [P]
42. A trap interrupts a walk: the walker never saw the destination they didn't reach. [B48]

## Encounters and rounds

43. All plan a round at once: an aimed rifle shot (3 s) is interrupted by a backstab landing before it finishes, and
    fails. [EN]
44. An attack declared on someone out of reach pursues them first, only while enough of the round is left to attack.
    [EN, R9]
45. Evade and pursue are re-decided every second against the target's current spot. [EN]
46. A reaction readied in second 2 takes no time until triggered, then robs time from what follows. [EN]
47. Incapacitated mid-round: the rest of their plan does nothing. [EN]
48. Two encounters on one level: one in the cellar's north end, one in the south, each with its own rounds. [B50]
49. Two runs each fight an encounter on the same level of the same map, independently. [P5b-7d-4]
50. The last player still planning gets a 30-second countdown that every screen counts down from the same moment.
    [planClock]
51. A helped character's next roll has advantage and says who helped; help given while their roll is waiting
    applies to that roll. [Assist]
52. A ranged attack aimed at a spot: no one hit, the die still thrown; a torch landing there lights what's flammable.
    [P]
53. A round is replayed a second at a time for everyone; players can't plan during it; the GM can scrub the last
    round; the GM keeps a recap with every number; a player's log shows only their own story of it. [EN, R7, R15, R18]
54. ~~A round is undone from its events.~~ Retired 2026-12-10 (Loren): no undo; a round stands and the GM corrects what needs it (G0c section 8). [Loren 2026-12-08]
55. Reactions that watch others: an ally within 10 ft is attacked, and a guard's readied reaction fires. [BS]

## Rolls, effects and items

56. The GM asks a player for a roll and chooses who sees it: everyone, GM only, GM and player, or player only. [BY]
57. A double click asks for the same roll twice: the prompt already on screen still rolls it. [B40]
58. A +1 ring tuned to +2: the item's tuned copy is what its wearer gets; the catalogue's stays +1. [W]
59. An item that grants an effect while equipped: unequipped, its "runs" effects stay on. [E6-5]
60. Item damage: equipped gear is exposed to an acid splash; anything in a pack is protected; at 0 durability it
    breaks. [BM]
61. An item's rarity (how hard it is to come by) and quality (how well it's made) are two things: a rare, crude
    blade. [B25]
62. Strain builds on an attribute; a short rest drains 1 point per attribute, a long rest all but 1. [strain]
63. Durations in months and years; an effect "while in use". [P2-D13, P2-D14]
64. Out of combat a player stows gear in a worn container; in a round, Refit swaps a slot from a container as a
    bonus action (2 s). [B44]

## Story

65. A rusty dagger with a gemstone in its pommel, placed on the map as a discovery: found by a Search within range,
    it can be taken and is worth something; an old size-9 boot is a clue with no value. [B42, B43]
66. Discoveries belong to whatever the players interact with: a lever on a wall (pulling it reveals what's behind
    the panel), an ornate door (examining its carvings), a shopkeeper (who tells what she saw if asked), a well, a
    location, a map trigger. Undiscovered, each is a secret; found, it's in the journal. [Loren 2026-12-08, B43]
67. A discovery found: it's written into the journal of each character who learned it, in that run. [B41, PS]
68. A discovery is a truth, a rumour or a belief (the GM knows which; the party never does); one contradicts another.
    [story]
69. An objective is revealed to the party, its details later; it must succeed within 3 days, or a penalty comes two
    weeks later; a script or the GM settles it. [B32, story]
70. An objective assigned to two characters in Run A, to the whole party in Run B. [P5b-7d-2a]
71. Scripts read and change game state (`game.vars`, a hazard's `activate()`), and a hazard activates when a script
    condition comes true. [P, scripting]

## Sessions, time and the table

72. A session: the GM opens the lobby, players join from their home page, presence is tracked, the session begins
    and ends; who was present is part of the run's record. [sessions]
73. Game time passes by rounds, by walks (6 s intervals) and by the GM; timers started by a script fire later. [calendar]
74. A ping on the map shows for a few seconds to everyone in that run. [pings]
75. The GM edits the map mid-session without leaving the session. [B38]
76. A whole run's state is rebuilt from an empty database by replaying its event store, and played back as a film
    from its first event, at any pace, to any moment. [Loren 2026-12-08]
77. A campaign ends and its characters go back to the Tavern; a character dies: where each stands afterwards. [P2-T]
78. Media (portraits, maps, sounds) stored once and referenced everywhere; a run's replay still shows the portrait a
    character had then. [P6]
