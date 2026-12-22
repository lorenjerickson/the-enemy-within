# Use cases

Approved by Loren, 2026-12-21 ("use cases are approved"). Draft 2, 2026-12-21 (BACKLOG item W, step 2). Built on [personas.md](personas.md) and [design-principles.md](design-principles.md). "R" numbers are the design rules there.

**Format.** "As a ‹persona› I want to ‹X› so that I can ‹Y›". Each use case also gives:
- **P:** priority, either v1 or later;
- **Steps:** every use case with more than one step gets a visible, navigable quick-start guide (design reset);
- **On screen:** the context the view must show for the task;
- **Rules:** the design rules it must satisfy.

**Ids:**

| Id | Persona |
|---|---|
| SD | System designer |
| GP | GM preparing |
| GR | GM running a session |
| GA | GM after the session |
| PW | Player, weekly |
| PF | Player, first time |
| PL | Player, absent or late |
| AD | Platform admin (a constraint, not a persona) |

**Ranking.** ★ marks each persona's top three tasks (from personas.md), which a view must put front and centre (checklist: Focused). The GM-running and system-designer rankings are inferred and need Loren's confirmation (Still open, 1).

**Versions and publishing.** Loren (answer 10): "this depends on how much either approach disrupts the personal experiences". Where they would add friction, a use case is marked ⚠ with a proposal. The general proposal is at the end.

## The journey from nothing (v1's spine)

A GM alone goes from a new system or world to a session six players can play:
0. The admin invites the users to the platform: the GM and the six (AD1); each registers (PF0). Registration is separate from joining a run: Loren, 2026-12-21, "the admin to invite a user to the platform and a GM to invite a registered user to a campaign run (where they become a player)".
1. A system exists first (Loren, 2026-12-21: "the GMs first journey is building a world, but a system must exist before that, it might be best to move system designer to the first persona"). Either a system designer has made one (SD1 or SD15, then SD2–SD6), or the GM picks one already on the platform: Turn of the Century is a bundle in the engine package, not in the database, so the purge left it in place. Today it is the only system and no world records which system it uses; GP1 makes the choice visible as a pick from the shared systems.
2. Create a world on it (GP1), with how characters are made there (GP22).
3. Fill the world: its places and their maps, the characters and creatures, and what's there to discover (GP2–GP6). The world has no starting place: that belongs to each campaign (Loren, 2026-12-21: "starting places are campaign specific").
4. Create the campaign: its premise, its start place (a place in the world, or one added for this campaign, with its map) and milestones (GP7), its story as discoveries that assign objectives, with its encounters (GP14), and its cast (GP15); prepare the party's characters or placeholders (GP11).
5. Check readiness (GP9).
6. Start a session and try it alone by selecting a token (GR1).
7. Invite the six registered users to the campaign's run, where they become players (GP10).
8. Session zero: the players arrive, agree tone and expectations, make their characters together and make their first rolls (GR14, PW13, PF1–PF3).
9. Play (GR2 onward).

The whole spine is one quick-start guide: "From nothing to your first session".

## System designer (SD)

Design adopted on main: proposal A (typed kinds and sentence rules), plus C's event-storm overview and given/when/then tests (spec/sys-tasks.md). The platform keeps possession and geometry; the system owns rules and words.

Binding decisions:
- players roll their own dice;
- a blind roll is declared on the check;
- temporary health is spent first;
- a ray's length comes from the map.

Grouped by the designer's goals (personas.md, persona 1).

**1. Lay the system's foundations**

| Id | As a system designer I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| SD1 | build a system from scratch, and share it with other GMs | have a game in my own words for any world (Loren, 2026-12-21: "these are two use cases, build from scratch, extend another") | v1 | 2: name; share | my systems; what to define first (SD2) | R2, R8 |
| SD15 | extend another system (Turn of the Century): start from a copy I own, change and add to it, and share it with other GMs; the copy is independent, unlike a module, which only adds to its parent (SD12) | build on a known game instead of starting over | v1 | 2: the system to extend; name | what the copy brings; what I've changed from it | R2, R8 |
| SD2 | define my system's domain model, in my own terms: the kinds of things it has, and for each kind what data it captures, how it relates to other kinds, and what can happen to or with it (its events: a trap is triggered, a character is attacked, a discovery is revealed), with who else takes part and what each event carries (Loren, 2026-12-21: "this is too specific, and assumes a certain system construction, this is just defining the domain model that captures data for the system"; and on events: "some events will be closely coupled to a domain concept, a trap is triggered, a character is attacked, a discovery is revealed, it seems like events are just properties of the domain model concepts"). The platform's own concepts come with their events, since it keeps possession and geometry (a token moves, enters an area, comes into view; something becomes known; dice are thrown; time passes; a plan step is reached); rounds and turns are the system's, and my kinds and events can build on them | have the platform hold my game's data and have rules react to what happens, whatever shape the game takes. Today some is hard-coded outside the bundle; this closes that gap | v1 | per kind: name it; its data; how it relates to other kinds; its events | the kinds and how they relate; each kind's events; where each is used | R2, R11 |
| SD11 | define what a character is in my system: what data it has and how it relates to the rest of the domain model (SD2); how characters are made belongs to each world (GP22; Loren, 2026-12-21: "defining character as a domain concept is fine here, but character creation itself comes with the world") | give every world on my system a character to build on | v1 | 2: what a character records; see where it's used | the character kind; where it's used | R2, R11 |
| SD8 | define advancement as an enabling structure in my domain model (Loren, 2026-12-21: "as an enabling structure in the domain model, yes" (spacing typo fixed)): how a character can advance; what each milestone or objective gives is set by the campaign (GP7, GP14) | have the GM award it at the table with no bookkeeping | v1 | 2: what can advance; how | the advancement structure; the campaigns using it | R2, R12 |

**2. Write rules that play themselves**

| Id | As a system designer I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| SD3 ★ | write a rule as a sentence ("when a character is hit, if…, then…"), with formulas and roll types | have the platform offer and resolve it in play | v1 | 3: when; if; then | the events it can react to, each belonging to a kind in the domain model or a platform concept (SD2); the values in scope, which are what the event carries plus what the domain model records for those taking part; the rule in plain words | R5, R11 |
| SD7 | give each action its requirements, prerequisites and explanation | have players offered only valid actions, explained as they're invoked | v1 | part of SD3 | the explanation the player will see | R11 |
| SD4 ★ | give a rule examples ("given… when… then…"), and see each pass or fail as I write | know it works before anyone plays it | v1 | 2: example; result | pass or fail, and why | R11 |
| SD5 | see the whole system as an overview of events and the rules that react to them (the event-storm) | see what triggers what, and find gaps | v1 | — | events, rules, rules without examples | R2, R11 |
| SD6 ★ | try a rule in my system's sandbox: sample characters and things built from my kinds, with no world, campaign or players (Loren, 2026-12-22: "the system designer (as a role) is not a GM"; "Yes, update them to match") | see it offered, explained and resolved as players will | v1 | 2: Try it; make the event happen | the rule's explanation as it's invoked | R5, R11 |

**3. Extend a system that's in use**

| Id | As a system designer I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| SD9 | change a shared system that worlds use, and release it as a new version with a line on what changed; each GM chooses when their world takes it, now or next session (Loren, 2026-12-22: "Yes, update them to match") | have it take effect in play, not be resolved by hand | v1 | 2: change; release | how many worlds use it (never their campaigns or sessions, which are the GMs') ⚠ | R5 |
| SD12 | create a module on a parent system: a small addition such as one class (the Mystic), with its own building blocks, rules and examples, written in the parent's vocabulary | let a GM play it without hand-crafting it in a run (Loren, 2026-12-21: "it might be the case that the system designer might want to publish a micro-system (or module) that adds a small amount of content based on a parent system. For example, I am playing a Mystic on one of my campaigns, but there is no Foundry module to represent that class, so I've had to, badly, hand-craft the components of that class inside the campaign run (in our terms), it would be nice to allow a system designer to layer system modules like that") | later | 3: the parent system; what it adds; examples | the parent's building blocks it uses; what it adds | R2, R5, R11 |
| SD13 | publish and share a module, so other GMs can use it | have my Mystic played at other tables | later | 1: share | which systems it fits | R2 |
| SD14 | update a module that's in use, with the same versions approach as SD9 | fix or extend it without breaking games in play | later | 2: change; see who's affected | the worlds and campaigns using it ⚠ | R5 |
| SD10 | import or export a system | share it, or move it between servers | later | — | — | — |

**Design note on discoveries and grants (GP14, GR10):** the contracts on main already model this (`packages/contracts`, F5a and F5c). A discovery has the text players read, the text only the GM reads, what it's attached to, the ways it's revealed, and its grants: what it gives when revealed, each to the one who revealed it, everyone who learns it, or the whole party. A grant is an item, a modifier (permanent or for a time), knowledge of a location or level (or part of one), an assertion (a statement about something, which the GM marks as a truth, a belief, a rumour or a falsehood, players never seeing which), or an objective it assigns. So "discoveries that assign objectives" is a discovery with an objective grant, and clues and handouts are discoveries whose grants are assertions, knowledge or items. (The older `packages/domain` Discovery, with one `objectiveId` it advances, isn't the shape to follow.)

**Design note on rewards (GR9):** an objective's reward in the contracts (F5b) is text, a discovery or a script; advancement isn't one of them yet.

**Design note on events (SD2):** an event with several participants belongs to the kind it happens to ("a character is attacked" belongs to the character) and names the others as participants (the attacker, the weapon). The bundle on main declares each event at the top level with typed roles (attacker, target, weapon) but doesn't say which role owns it, so the bundle needs one marker per event naming that role; the roles themselves fit as they are. SD16 is retired: events were folded into SD2.

⚠ **SD9:** this is where versions bite, because a system change reaches worlds and campaigns that are in play. Approved for now (see the end): in a session with no players the change is live at once, so trying it (SD6) never waits; with players present, the GM chooses now or next session, and is shown what changed. There's no publish step and no "update the run".

## GM preparing (GP)

Grouped by the GM's three layers of prep (personas.md, persona 2: building a world, a campaign in it, a run of it).

**1. Build a world**

| Id | As a GM I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GP1 ★ | create a world on a shared system (picked from a list) and land in it | start building at once | v1 | 2: name; pick the system | the new world, and what to do first | R1, R8 |
| GP2 | add a place (inside another) and its map, uploaded or generated, from the place itself | have maps ready for the stories set there | v1 | 3: place; map image; scale, set by measuring on the map the space one token takes up, in the system's distance (Loren, 2026-12-21: "squares are irrelevant, scale is determined by taking a measurement on a map level that corresponds to the space a token should take up (5 ft)") | the map filling the screen; only map tools | R7, R8, R9 |
| GP3 | edit a map's layers over its background (as the old app does: background, structure for walls and doors, lighting, hazards, triggers and the rest) | have it work in play as I intend | v1 | per task: choose its layer; draw or place; see it as a token would | the map filling the screen, on its background; the layers, top first, each shown or hidden; the selected layer's tools | R8, R9 |
| GP4 | add characters and creatures (who they are, what they want, their faction and who they answer to) and place them on a map; a stand-in's form asks only for the fields the system marks required for a stand-in | populate the scene without long forms | v1 | 2: what; where | only what the system needs | R3, R8 |
| GP5 | add items and their media, from the item itself | equip characters and the world | v1 | 2: the item; its image (uploaded or generated) | the item and its media (purpose: item) | R7 |
| GP6 | add the world's history, lore and rumours, and its secrets, to places, things and characters; a campaign's own discoveries are GP14 | have them revealed to the finder's journal in play | v1 | 2: what; where it's found | who can find it, and how | R12 |
| GP22 | set how characters are made in my world: the choices a character makes here (its origins, peoples, callings, starting gear) and what each needs, built on the system's character (SD11) (Loren, 2026-12-21: "defining character as a domain concept is fine here, but character creation itself comes with the world") | have players make characters that belong in this world, with only what it asks | v1 | per step: name; what it asks | the steps as a player will see them | R3, R11 |

**2. Build a campaign in it**

| Id | As a GM I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GP7 | create a campaign in a world, with its start place, which is this campaign's own (Loren, 2026-12-21: "starting places are campaign specific"): a place in the world, or one added for this campaign only (GP16), where the party's tokens are when its first session starts; its milestones and what each gives, using the system's advancement structure (SD8) | have the party advance at the table as designed | v1 | 3: name; start place; milestones | the world's places; the system's advancement (SD8) | R12 |
| GP14 | shape a campaign's story in the app, largely through discoveries that assign objectives (Loren, 2026-12-21: "this will largely be accomplished via discoveries that assign objectives"): plant discoveries at locations, with characters or on items, and say which objectives each assigns and what it grants when it's found; an objective can carry an advancement reward, using the system's advancement structure (SD8), alongside the campaign's milestones (GP7); clues and handouts are discoveries too, and what they hand over is their grants (an item, a modifier, knowledge of a location, an assertion, an objective) (Loren, 2026-12-21, on clues and handouts: "also implemented with discoveries and grants"); add the encounters along the way | run the story I planned, with the story moving as the party finds things, and nothing kept outside the app (R15) | v1 | 3: the discovery; where it's found; the objectives it assigns and what it grants | the story's discoveries and the objectives each assigns; where each is found | R2, R12, R15 |
| GP15 | cast the world's characters in this campaign's roles, and add the characters it needs | tell this story in this world | v1 | 2: who; their role | the world's characters; this campaign's roles | R2 |
| GP16 | change the world for this campaign only (a town burned, a ruler replaced) | tell my story without breaking the world for other campaigns | v1 | 2: what; the change | what the world has, and what this campaign changes | R2 |
| GP20 | add modules to my world or campaign, from those made for its system, and see what each adds; when two conflict, I resolve it ("the integrator (GM) is required to resolve the conflict, perhaps by removing one version or requesting edits from the system designer") | give a player the character they want without hand-crafting its pieces inside a run | later | 2: pick; where it applies (world or campaign, to revisit) | what each adds; who's affected | R1, R5 |
| GP21 | ask a module's designer for an edit, such as to resolve a conflict between two modules in my game | get the fix from the person who owns it | later | 2: the module; what I need | the conflict; the designer | R2, R15 |

**3. Prepare a run of it**

| Id | As a GM I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GP10 | invite registered users, picked from the platform's user roster, to a campaign run, each with a new or existing character; they become players when they join | have my table of six join | v1 | 2: pick from the roster; character choice | who's invited, joined or waiting | R1 |
| GP11 | prepare the party's characters, or placeholders for players not yet joined | have them ready for the first session | v1 | 2: the character; who plays it (or a placeholder) | the system's character sheet; what's missing | R3, R12 |
| GP17 | see where this party is in the story: what they've discovered, their objectives open, achieved or failed, milestones reached and what they've earned | prepare the next session from where they are | v1 | — | the run's progress | R1, R12 |
| GP18 | plan tonight's session: the likely scenes, the characters in them, and my notes, kept with the run | not keep session plans outside the app (R15) | v1 | 2: scenes; notes | where the party is (GP17); the party's open objectives | R15 |
| GP9 ★ | see, before I start it, whether the next session is ready: the party, where they start, what's new, anything blocking | start on time with confidence | v1 | — | a readiness list, each item with a link to fix it ⚠ | R1 |
| GP12 | play a campaign again with another group (a second run) | reuse my work | later | — | — | — |

**Throughout prep**

| Id | As a GM I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GP13 | open the app on where I left off | carry on without finding my place | v1 | — | what I was last working on | R1 |
| GP8 ★ | search by name for any place, character, item, map, rule or media, and edit the result in place, seeing where it's used; a rule is shown, not edited ("GMs do not own systems, designers do"), with the system's designer named | fix it without hunting | v1 | 1: search | where it's used; its media ⚠ | R1, R2, R7 |
| GP19 | keep my own notes on anything (a place, a character, a discovery, a session), where it is, seen only by me | never keep a second notebook (R15) | v1 | 1 | the note beside what it's about | R15 |

⚠ **GP8 and GP9:** today a change reaches the game only after publish, then update the run (B2). Approved for now: a change made in prep is in the next session. During a session, it's live at once (GR6).

## GM running a session (GR)

The screen: the map fills the screen, 16:9 or wider, never a fixed-width well (R9). The left drawer is the selected character's context, or the GM panel when no token is selected. The right drawer is the planning interface.

Grouped by the GM's goals at the table (personas.md, persona 3). In goal 4, an encounter is any scene where the party is challenged and the outcome is in doubt: a fight, a tense negotiation, a trap or a chase; its rolls and rulings (GR3, GR8) also happen outside encounters, so they sit under goal 3.

**1. Open the session and bring everyone in**

| Id | As a GM I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GR1 | start a session, alone or with players (the party's tokens at the campaign's start place), and select any token to see exactly what it sees and act as it | try my prep, or run the game | v1 | 2: start; select | the map as that token sees it; its drawer | R1, R9 |
| GR15 | open the session: the party where they left off, who's here and who isn't, and the recap in front of the table | start where we stopped, with everyone caught up | v1 | 1: start | who's here; the recap (GA6); where the party is | R1, R12 |
| GR4 | play an absent player's character, acting and rolling for it, until they join | keep the session going | v1 | 1: mark it GM-played | which characters are GM-played | R1 |

**2. Set the scene**

| Id | As a GM I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GR12 | set the scene: put the party where the story is, and show them what they see | start each scene without set-up | v1 | 2: where; reveal | the map as the party sees it | R1, R9 |
| GR5 ★ | show and move things: tokens, the shown level, reveals, doors | run the scene | v1 | — | only play tools | R6, R8 |

**3. Play the world**

| Id | As a GM I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GR13 | speak and act for the characters and creatures the party meets | play the world | v1 | 1: select them | their context in the left drawer | R1, R3 |
| GR3 ★ | ask one or more players for a roll, blind or seen by the player and me | have them roll their own dice, with the results coming to me | v1 | 2: who; what | the request's source and purpose; results only, no dice clutter | R11 |
| GR8 | see why any outcome happened (the rule, the roll, the sources), and correct it if it's wrong | end debate, and fix mistakes | v1 | 1: open the outcome | the explanation; Correct | R11 |
| GR10 | reveal a discovery to whoever found it, with any objectives it assigns and anything it grants | have it, and their new objectives, in their journal at once | v1 | 1 | who found it | R12 |
| GR6 | improvise: put a creature or a hazard on the map, or change a door, without leaving the session | respond to the table | v1 | 2: what; where | what I'm adding, and where | R1 |

**4. Run the encounter**

Rolls and rulings (GR3, GR8, under goal 3) are also part of this goal.

| Id | As a GM I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GR7 | start the encounter's order of play as my system defines it (such as rounds and turns), and end it when it's over | run the encounter without bookkeeping | v1 | 1: start it | who can act now; what each can do | R11, R12 |
| GR16 | act for my side: the characters and creatures opposing or helping the party, with what each can do | run my side as fast as the players run theirs | v1 | per turn: choose; act | whose turn; only valid actions, each explained | R1, R11 |
| GR17 | end the encounter with the aftermath clear: who's down, what was won or lost, and back to the story | move on without tidying up | v1 | 1: end | the aftermath | R12 |

**5. Keep all six involved**

| Id | As a GM I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GR2 ★ | see all six at a glance in a small roster with status badges only (here, absent or GM-played, something asked of them, can act now), and click a player to see their view, as in GR1; no results or numbers in the roster (Loren, 2026-12-21: "there should be a small roster component with badges for current status, the GM can click on a roster member to see their view. we need to be careful here about disclosing too much info that might not be relevant") | always know who's waiting on what, without clutter | v1 | 1: click a player for their view | the roster's badges | R1, R3, R16 |
| GR18 | give each player their moment: see who's had little to do, and turn the scene to them | keep all six engaged | v1 | — | who's been quiet | R1, R13 |

**6. Reward progress**

| Id | As a GM I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GR9 | award advancement when a milestone is reached, or as the reward for completing an objective (Loren, 2026-12-21: "this might also happen as a reward for completing an objective") | progress the party at the table | v1 | 2: the milestone or objective; confirm | what each character gets | R12 |

**7. Close the session**

| Id | As a GM I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GR11 | end the session | have the run log captured | v1 | 1 | — | R12 |

**Before the campaign starts**

| Id | As a GM I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GR14 | hold a session zero: set expectations, tone and boundaries with the table, make characters together, and tie them to each other | start the campaign with everyone agreed and the party connected | v1 | 4: expectations; tone and boundaries; characters; ties between them | the table; the characters; what's agreed, kept with the campaign | R1, R15 |

## GM after the session (GA)

Grouped by what the GM needs to do at the end of a session (personas.md, persona 4). Jotting my own thoughts is GP19; setting up the next session is GR15, GP17 and GP18.

**1. Wrap up tonight while it's fresh**

| Id | I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GA1 ★ | read the run's log, where every roll, outcome, award and correction is logged with its time, who did it and the rule, readable by a person and as data | see what actually happened, and prepare | v1 | — | the log, by session and round | R12 |
| GA2 ★ | correct something after the fact (a correction is added to the log, never rewriting it) | keep the record and the characters right | v1 | 2: the outcome; the correction | what changes | R11 |
| GA3 | replay a session | recap it for the table | later | — | — | — |
| GA4 | export the campaign as a backup | keep my work safe | later | — | — | — |

**2. Keep the table in the story until next time**

| Id | I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GA6 | share a recap with the players (confirmed: Loren, 2026-12-21: "bingo! with the option to revise by each recap owner, maybe to add some additional context or thoughts"): the platform drafts it from the run log, leaving out what only the GM saw and what's still secret, and each player's version holds only what their character knew; I review and edit it in a minute and share it; players see it when they next join (PL3); I keep a private version with the full log, my notes and what the party set in motion; I own both and can revise either, adding context or thoughts | keep the table in the story without writing a recap from scratch | v1 | 2: review the draft; share | the draft; what's secret | R12, R15 |

**3. Let the world react to what the party did**

| Id | I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| GA5 | see what the party set in motion: threads left open, characters they angered or helped | prepare the next session (GP17) | v1 | — | from the run log | R12 |
| GA7 | apply what the party did to this campaign's world: who died, what was taken or burned, who now hunts them | have prep and play match the story | v1 | 2: what changed; confirm | what the party set in motion (GA5); this campaign's world | R2, R15 |

**4. Set up the next session:** GR15 (the next session opens where they stopped), GP17 and GP18 (plan from tonight).

## Player, weekly (PW)

Grouped by the player's goals *(inferred from persona 5's top three, to confirm)*.

**1. Be at the table with my character**

| Id | As a player I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| PW1 | join tonight's session in one step, as soon as the GM has started it, from wherever I land | start on time | v1 | 1 | "Your GM has started the session: Join" | R1 |
| PW3 ★ | see my character at a glance in the left drawer: what my system says matters most (such as health), what I carry, what I can do | never ask "where is my … again?" | v1 | — | my character's context | R3 |
| PW11 | have my settings remembered (dice, drawers open or closed) | not set things up each time | v1 | — | — | R13 |

**2. Play my character**

| Id | As a player I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| PW2 ★ | see what my character sees (fog, darkness, darkvision, what's hidden) on a map filling my screen, however wide | play from my character's view | v1 | — | the map, full screen | R9 |
| PW12 ★ | know when I can act, and anything that is being asked of me (Loren, 2026-12-21: "be careful about assuming gameplay mechanics, it would be more correct to say: \"know when I can act, and any thing that is being asked of me\"") | never miss it | v1 | — | when I can act; what's asked of me, kept until answered | R1, R3 |
| PW4 | see everything I can do in the planning interface, in an encounter or out of one, with suggestions for my character: for a character with two complementary actions, the planning interface suggests the chain | play my character well | v1 | — | only valid actions, each explained | R4, R11, R13, R14 |
| PW5 | take an action that's offered only when it's valid, and that explains what's required and how it works as I invoke it | act without a handbook | v1 | 2: choose; confirm | the action's explanation | R11 |
| PW7 | move my token | play the scene | v1 | 1: drag | the path, and what it costs | R11 |
| PW6 | roll when asked: 3D dice, a clear "blind" when it is, and the source named | roll my own dice, and know why | v1 | 1 | the request, kept until answered | R11 |
| PW8 | see why something happened to my character | not argue about it | v1 | 1 | the explanation | R11 |

**3. Grow and remember**

| Id | As a player I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| PW10 | take the advancement I'm awarded at a milestone or for completing an objective, and apply it at the table | grow my character | v1 | 2: choose; confirm | what I can choose | R11, R12 |
| PW9 | keep my journal: what I discovered (recorded when it's revealed, with my notes), and records I write myself | remember without bookkeeping | v1 | — | my journal | R12 |
| PW14 | read my recap of the last session (only what my character knew) and revise it, adding my own context or thoughts, which live in my journal | remember the story my way | v1 | 1: add to it | my recap; my journal | R12, R15 |

**Before the campaign starts**

| Id | As a player I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| PW13 | take part in session zero: agree tone and boundaries, make my character with the others, and tie it to theirs | start knowing the game and the party | v1 | as GR14 | what's agreed; the other characters | R1, R15 |

## Player, first time (PF)

| Id | As a first-time player I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| PF0 | register from the admin's invitation to the platform | have an account a GM can invite to a run | v1 | 2: open; sign in | who invited me, and to what | R1 |
| PF1 | open the GM's invitation to a run and be in it, as a player | play without set-up | v1 | 1: accept | what I'm joining, and with whom | R1 |
| PF2 | have my character ready, or make it at the table with only what the world needs | play my first session | v1 | as the world defines (GP22) | the world's character steps | R3, R11 |
| PF3 | reach the table and make my first roll | learn how it works by doing it | v1 | 1 | as PW6 | R11 |
| PF4 | be in the session with the other five when the GM starts it | have the whole table begin at once | v1 | — | who's here | R1 |

## Player, absent or late (PL)

| Id | As a player I want to… | so that I can… | P | Steps | On screen | Rules |
|---|---|---|---|---|---|---|
| PL1 | join a session that's under way and take control of my character from the GM at once, with whatever is being asked of my character, and the chance to act, handed to me | play from the moment I arrive | v1 | 1: join | where things stand now | R1 |
| PL2 | reconnect after dropping out and be back where I was | not lose my place | v1 | 1 | as PL1 | R1 |
| PL3 | catch up on what I missed: on joining, the log and journal entries since my last session | know where we are | v1 | — | what's new since I last played | R12 |

## Platform admin (AD): a constraint, not a persona

| Id | As the admin I want to… | so that I can… | P |
|---|---|---|---|
| AD1 | invite a user to the platform by email, with the roles they need (GM, system designer, admin); a user becomes a player only by a GM's invitation to a run | let people register, separately from joining a run | v1 |
| AD3 | grant or remove the GM and system designer roles, when inviting a user or afterwards | let the right people run games and build systems | v1 |
| AD2 | see who's on the platform, and fix an account | keep it working | later |

Admin controls never appear in prep or play.

## Versions and publishing: the proposal

**Where versions and publishing add friction:**
- **SD9:** a system change reaching worlds and campaigns in play.
- **GP8 and GP9:** a prep change reaching the game (B2 in today's walkthrough).
- **GR6:** improvising during a session.

**Approved by Loren "for now, we'll see how disruptive it can become":**
- There's no "publish" step and no "update the run" step.
- A change made in prep is in the next session.
- A change made during a session is live at once. In a session with no players (trying it out), every change, system ones included, is live at once.
- With players present, a system change asks the GM: now or next session, showing what changed.
- Every change can be undone; a change that's already been played is reversed by a correction (GR8, GA2), never by rewriting the log.
- The platform keeps versions internally, so a run's history stays exact (the run log, GA1) without anyone managing versions.

## Loren's answers (2026-12-21), word for word

1. **Sessions:** "it exists when the GM starts it". There's no scheduled time; readiness (GP9) is checked before starting, and players are told once it's started (PW1).
2. **Shared systems:** "systems: absolutely. campaigns: no, and designers do not create campaigns, GMs do". Systems are shared between GMs; campaigns are a GM's own. A system change reaching a campaign follows the versions proposal: live at once when no players are present, and the GM chooses now or next session when they are.
3. **Rankings:** "I can't find the use cases, so I have no idea". They're on my Mac only, unpushed (this file, branch design/journeys); the ★ top threes are restated in the report so Loren can check them.
4. **A world's system:** "systems are meant to be shared across worlds". A GM picks an existing system; system design isn't on every GM's journey.
5. **Versions proposal:** "yes, for now, we'll see how disruptive it can become".
6. **v1 or later:** "it's killing me to do this, but these can be decoped from v1". Replay (GA3), export (GA4), a second run (GP12) and system import or export (SD10) are out of v1.

## Loren's answers, third round (2026-12-21), word for word

1. **Story structure (GP14):** "the structure of the story must be built in the app, this actually raises another principle that I forgot to mention: truth, as in there is a single source of it, and it exists entirely within the platform, if the GM has to result to Notion or Obsidian to do their job we've failed." GP14 is v1; "truth" is a new principle (design rule 15).
2. **Campaign-only world changes (GP16):** "if the model already supports it then yes". v1.
3. **Recaps:** "think about this question from the GM's perspective, what would they want to happen?". Confirmed (Loren, 2026-12-21: "bingo! with the option to revise by each recap owner, maybe to add some additional context or thoughts"): the GM wants it written for them. Each recap has an owner who can revise it: the GM owns the shared and private recaps; each player owns their version, and their additions live in their journal (GA6, PW14). The platform drafts a player-facing recap from the run log, without what only the GM saw or what's still secret, and each player's version holds only what their character knew; the GM edits and shares it in a minute; players see it when they next join; the GM keeps a private version (GA6).
4. **Session zero:** "absolutely" (GR14).
5. **Finding users to invite (GP10):** "GMs should have access to the user roster".
6. **Granting roles (AD1, AD3):** "the admin does when inviting them to join the platform or afterwards".
7. Loren on the rewrite: "much, MUCH better, keep that persona intent focused perspective moving forward."

## Carried forward (not blocking the approval)

1. The order of the GM's goals at the table and after the session, and the player goals (inferred); the ★ top threes.
2. The 11 domain terms where the docs and the model differ (place / Location, map / Level, media / Asset, and so on).
3. Whether actions (SD7) are part of every system's domain model, or written as neutrally as SD2.
4. **SD15, a copied system and its original:** a copy stays independent of the original; later changes to the original aren't offered to it. My recommendation, carried into the approval; Loren hasn't said otherwise.

## Loren's answers on system modules (2026-12-21), word for word

- (a) **v1?** "no". SD12–SD14 and GP20 are later.
- (b) **Add only, or override?** "add only". A module adds to its parent; it never changes or overrides the parent's rules.
- (c) **World or campaign?** "hmm, good question, maybe both, revisit this when modules become in scope".
- (d) **Two modules conflict?** "the integrator (GM) is required to resolve the conflict, perhaps by removing one version or requesting edits from the system designer". The platform shows the conflict and blocks it; the GM removes one module (or version) or asks its designer for a change.
- (e) **A module depending on another?** "sure".

**Design gap** (from the bundle on main, not code): a system is one self-contained bundle, `turn-of-the-century-v1.json`, with an id and version and its lists, kinds, formulas, events, rules, progression, character creation and examples; `bundles.ts` loads exactly one. Nothing lets a bundle name a parent, add to a parent's lists, kinds or rules, or be merged with others. Proposal A (typed kinds and sentence rules) and C's event storm and examples carry over unchanged to a module, since a module's rules react to the parent's events in the parent's words. What's missing: a module's declared parent and version range; additions only, never overrides (b); showing conflicts to the GM to resolve (d); dependencies between modules (e); each module's examples run against the parent plus every module in use; and the event storm (SD5) showing what each module adds. A world records no system today, so it records no modules either. **For v1:** modules are later, but v1's bundle shape mustn't rule them out: leave room for a parent reference (id and version range) and for add-only layering, so a module can later add to a parent's lists, kinds, rules and examples without the parent changing.

## Review and what changed

Draft 1 was desk-reviewed by the UX Researcher and UX Architect roles. Changes made:
- Added: sign-in as step 0 and GP11 on the spine; GP13 (open where I left off); SD11 (character creation); PW12 (know when I can act).
- Senses and vision added to SD2; the campaign's start place added to GP7 and GR1; ending rounds added to GR7.
- ★ ranks; named steps; testable wording for GP4, GP8, PW4, PW11, GA1 and PL3.
- PF4 reworded so the GM starts the session.
- Versions: changes are live at once when no players are present (so SD6 never waits); the GM chooses now or next session when players are present; undo never rewrites the log.
- Questions 2 and 3 added; the old question on character creation was dropped (answer 6 settles it).
