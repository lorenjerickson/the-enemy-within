# F5. The story: plan (for Loren's review)

The green-field plan's F5: discoveries and objectives, with secrets folded in (a secret is a discovery not yet
discovered, 43), and what they grant (42). The requirements are [discoveries.md](discoveries.md) (item 54: Loren's
DR1–DR12 and answers Q1–Q18) and the requirements' G1–G3 ([g0a-requirements.md](g0a-requirements.md)); the model is
the domain model's M42–M48 ([g0b-domain-model.md](g0b-domain-model.md)). The store already has the kinds `discovery`,
`assertion` and `objective` (no migration for them).

Nothing here is built until Loren approves this plan. Budget: a stop at 18% of the weekly limit (10% when this plan
was written; F5 estimated at 6–8%), checked between tasks.

## What F5 covers, and what waits for F6

| | In F5 | Waits for F6 (play on events) |
|---|---|---|
| Discoveries | Made in a world, campaign or run (the GM's); name, GM text, player text; attached to anything in its scope (any number of things); placed on a level | |
| Grants | Items, modifiers, map knowledge, assertions (with links), objectives | Modifiers' game-time expiry ticking down in play |
| Objectives | Made and edited; assigned, checked and settled by the GM in a run; completed by a discovery being revealed (DR15) | Conditions (scripts) evaluated by themselves; deadlines passing on the clock |
| Reveal paths | All kinds set up on a discovery, checks with result bands (DR11, DR12) | Proximity, creature encounters and map triggers firing by themselves as tokens move; possession and equipping firing as characters pick up, trade and equip items in play (a run has no inventory changes yet); in F5 a possession path fires when a discovery's grant hands over the item |
| In a run | Reveals by every path that F5 can drive: the GM by hand (any discovery, any time), an objective assigned or completed, a discovery that completes an objective; a check prompted to the GM (the player rolls); attempts recorded; grants given; corrections | The other paths firing by themselves, with the same reveal and prompt: map triggers, encounters with NPCs and enemies, proximity, Interacts (they need play's movement, encounters and triggers, F6) |
| Journals | Each character's journal: frozen entries grouped by world, campaign, run; notes; sharing with the party | Discovered places and map knowledge marked on the players' map (no player map until F6) |

## Slices

Each slice is something the GM or a player can do and see from start to finish, merged and checked on staging
before the next.

- **F5a. Discoveries.** The GM makes a discovery in a world, a campaign or a run: a name (unique in that scope, Q15),
  the GM's text, the players' text (DR3), and what it's attached to: anything in the world, campaign or run (DR13):
  an item (one on the ground, or one carried), a creature or an NPC, a character, a location or level, a door or any
  map part, a trigger or thing, an objective (as its reward), another discovery; one discovery can be attached to
  several things. And at most one place on a level (a spot in feet, Q18), which is a spot, not an attachment. A world's discoveries are read in its campaigns and runs and can't be
  changed or extended there (Q16): to qualify one, the GM adds a discovery of their own that links to it. Screens: a
  Discoveries tab in a world and a campaign, and for a run's GM; on every attachable thing's own page (an item, a creature,
  a character, a level, an objective...) a "Discoveries" list to attach new or existing ones; on a level's map, the GM's marker for a placed discovery.
- **F5b. Objectives** (G3): whom they're for (characters, or the whole party), what they ask (text), conditions (a
  script of the world's, recorded for F6), a deadline in game time and its penalty, a reward discovery and script, a
  penalty script; and the discoveries that complete it when revealed (DR15: any one of them, or all, as the objective
  says). Screens: an Objectives tab next to Discoveries.
- **F5c. Grants and assertions** (DR5, DR6, Q5–Q9): on a discovery, any number of grants: an item and how many; a
  modifier to an attribute or skill, permanent or for an amount of game time (often days or weeks, Q8); knowledge of
  a map place (a location, a level, or an area of a level); an assertion (what it's about, a statement whose
  `[[names]]` become links to named artifacts the player can follow, its veracity (truth, belief, rumor,
  falsehood: the GM's only, Q4) and an optional holder or source the players do see, Q5); an objective it assigns, or an objective it completes (DR15; the same link shown from both sides).
  Each grant declares who receives it (DR16): the character who revealed it, everyone who learns it, or the whole
  party. Defaults by kind, changeable on each grant (Q7: "easy to change"): an item, the one who revealed it; a
  modifier, knowledge or an assertion, everyone who learns it; an objective, the whole party.
- **F5d. Reveal paths and checks** (DR7, DR10–DR12, Q11–Q14): on a discovery, any number of ways it's revealed:
  table play (the GM, always available), an NPC conversation (the NPC named; the GM reveals it, Q13), a map trigger
  (F4f's triggers gain the outcome "Reveal a discovery"), an objective (when it's assigned, or completed), proximity
  (from its place or what it belongs to, a distance in feet), a creature encounter (a creature type, or one character
  or placement, Q14), an Interact with a thing, possession (an item coming into a character's
  hands: picked up, given, or granted by another discovery), equipping an item (DR21). Every path, triggered ones included (an NPC conversation, a map
  trigger, an objective, proximity, an encounter, an Interact), can be automatic or need a **check**, defined with
  the discovery (DR14): a skill or an attribute, and the range of totals that reveal this discovery. For example,
  talking to the tavern's bartender (an NPC conversation path) reveals "Work in town", which grants local
  objectives, only on a Persuasion total of 12 or more; the conversation alone reveals nothing. Discoveries checked with the same skill on the same thing
  form one check, shown together as bands (a falsehood at 1–11, the truth at 12–17, a fuller truth at 18 and up);
  bands never overlap, so a total falls in one band at most and reveals that band's one discovery
  (DR19: the app refuses a range that overlaps another discovery's on the same check); totals in no band reveal
  nothing (DR12); no retries: each character gets one roll at a check, whatever it revealed (DR18, replacing DR10's and Q12's retry
  at the next encounter or approach); every other character gets their own roll at it.
  Screen: on the thing's page, its checks as a table of bands, with gaps shown as "reveals nothing".
- **F5e. Reveals in a run** (DR4, DR7, DR8, Q1, Q7, Q10): the run's GM reveals a discovery to chosen characters,
  with the path or reason (table play, the NPC). When the path needs a check, the app prompts the GM instead (DR14):
  "Ask Wren for a Perception check (the Well)?", with Allow and Cancel. Allow asks the player, who rolls with their
  own Roll button (the GM rolls for the GM's characters), and the total's band is revealed, or nothing. A check with
  bands is a **blind roll** (DR17): the player presses Roll but sees neither the total nor the band, only what's
  revealed (or that nothing was); the GM sees the total. So the player can't tell a falsehood from the truth by how
  well they rolled. Cancel
  reveals nothing and records no attempt. In F5 the prompts come from what the GM does (revealing by hand, an
  Interact, an objective assigned or completed); in F6 they also come from tokens moving and encounters. every attempt is recorded, so the app doesn't prompt that character for that check again (DR18). Revealing gives each grant to the recipients it declares (DR16): an
  item into the inventory of the one who revealed it (by default), modifiers, map knowledge and assertions to
  everyone who learns it, an objective assigned to the whole party; a reserved grant goes to the revealer alone. Objectives in the run: the GM assigns one, checks it, and settles it as succeeded or failed; revealing a
  discovery that completes an objective settles it as succeeded for those it's for (reward or
  penalty discovery revealed; scripts recorded). Corrections (Q10, revised): the GM retracts a reveal from a
  character and takes back what it gave, as events. All as run events (GM-only where they carry GM text).
- **F5f. Journals** (DR8, Q1–Q3, Q17): each character's journal, for its player and the GM: entries frozen as
  learned (name, players' text, what it granted as players see it: no veracity), written at the game time, grouped
  and filtered by world, campaign and run; a player adds notes to an entry (the GM can read them); a player shares an
  entry with party members, who get a copy and its knowledge but not its items or modifiers (Q1a). A link in an
  assertion opens what that character knows of the artifact (its entries that mention it). Journals travel with the
  character across runs (Q2).

## Decisions I've taken (say if you want any changed)

1. **Bands live on each discovery's check path** (a skill, a thing, and a range of totals), and the app groups them
   into one check per thing and skill. That needs no new store kind (a separate "check" artifact would need a
   migration) and keeps "several discoveries behind one roll" (DR11).
2. **Only the band a total falls in is revealed**, not every band below it: a roll of 18 reveals the fuller truth,
   not also the falsehood at 1–11.
3. **A falsehood revealed by a low roll stays in the journal** when a later roll reveals the truth; nothing strikes
   it automatically (the players work out which to believe). The GM can retract it. Neither the band nor the total is shown to the
   player (DR17, blind rolls).
4. **No retry** (DR18): a character rolls once at a check, whatever the result, so a player can't keep rolling
   for a different answer. Every other character gets their own roll. The GM can still reveal by hand.
5. **Several characters at a check** each roll for themselves and each learns their own band.
6. **Automatic paths** reveal with no roll.
7. **Scripts** (on a reveal, an objective's condition, reward or penalty) are chosen and recorded in F5 and run with
   F6's play, where scripts run.
8. **A campaign can't keep its own changed copy of a world's discovery** (Q16). For items, creatures and map parts,
   a campaign can change one of the world's and use its copy instead (and give the change back to the world). For
   a discovery it can't: to qualify one, the GM adds a new discovery in the campaign or run that links to it.
9. **Knowledge counts only through modifiers** (DR20): a check's bands depend on the total alone; a scholar's edge is
   a modifier on the skill or attribute rolled (from their profession, gear, effects, or a discovery's modifier
   grant), which the total already includes.
10. **Players see only what the GM lets them** (DR21, answering QC): a thing on the map is seen or not as the GM
    set it up (F4); a discovery can sit behind something seen. The skeleton is seen; "a golden ring on its finger"
    is a discovery on the skeleton behind an Investigation check, granting the ring; holding the ring reveals one
    discovery (possession), and equipping it reveals what it does (equipping). Discoveries can chain like this to
    any depth.
11. **A secret item's effects are hidden on the sheet** (QD, Loren agreed): an item can name the discovery that
    reveals its effects; until it's revealed to that character, their sheet shows the item without its effects,
    though the effects work (and count in totals) as soon as it's equipped. Set on the item in F5c; the sheet
    hides them from F5e.

## Questions for Loren

None open.

## Tasks (written per slice when its turn comes, as in F3 and F4)

Per slice: contracts and store shapes; the API, in memory and on PostgreSQL; the client; screens; a demo chapter;
BACKLOG; typecheck, build and tests; a browser check locally and on staging after Loren's "merge" and push.

## F5a tasks

Approved 2026-12-16 (Loren: "F5 plan is approved"). Branch `m/f5`. Budget: stop at 18% of the weekly limit
(baseline 10% at 09:01 UTC 2026-12-16).

How it's stored:
- A **discovery** is an artifact (kind `discovery`): fields `name` and `text` (the players'); the GM's text is its
  GM-only facet (`gmFields.text`), so a player's read never carries it; what it's attached to are links `on`, one
  per thing, in order, with `attrs.of` naming the thing's kind (so its name can be read back). The store already
  refuses changing a discovery outside the layer that made it (NOT_OVERLAID).
- Its **spot** on a level is a map part (kind `discovery_placement`, the "Discovery spots" part): `at` in feet and a
  link to the discovery; one spot per discovery; only a discovery made in the same layer can be placed (a campaign
  can't place a world's discovery, Q16).
- In a **run** (the GM's), discoveries are made, changed and removed by events (`RunDiscoveryWritten`,
  `RunDiscoveryRemoved`), projected into the run's layer like F3d's characters. A run's own discoveries can't be put
  on the map yet (map parts are made in worlds and campaigns; with F6).

1. Contracts (`packages/contracts/src/f5a.ts`): DiscoveryFields {name, text, gmText, on [{kind, id}]}, Discovery
   (+ the names of what it's on, origin, revision), Create/Change, ATTACHABLE kinds and labels, Attachable
   {kind, id, name, where}; DiscoverySpotFields {level, at, discovery}. Domain shapes for `discovery` and
   `discovery_placement`; g3's Kind enum.
2. Run discoveries: the engine's two events (GM only), the projection on both stores (generalised from characters:
   any kind, GM-only fields, removal as a tombstone), the run's log words; contract tests on both stores.
3. API (`apps/api/src/f5a.discoveries.ts`): discoveries in a world, a campaign and a run (list, get, make, change,
   remove; names unique where made); `discoveries/attachable?kind=` lists what can be attached; the spot spec in
   f4c.parts.ts with its checks. Tests.
4. Client: `discoveries` for a world, a campaign and a run; `discoverySpots` on a level.
5. Screens: a Discoveries tab in a world and a campaign, a Discoveries link on each run's card (the GM's page);
   the editor (name, the players' text, the GM's text, Attached to: add by kind and name, take off); a Discoveries
   box on item, creature, character and level pages listing what's attached, with "New discovery here"; on a level's
   map, the Discovery spots panel (pick a discovery, click the spot) and the GM's markers.
6. Demo chapter, BACKLOG, typecheck, build, tests; browser check locally, then on staging after merge and push.

## F5b tasks

Started 2026-12-16 (Loren: "start F5b"). Branch `m/f5`, after F5a. Same budget: stop at 18% of the weekly limit
(11% at F5b's start).

What F5b is: the GM writes objectives in a world, a campaign or a run. Assigning, checking and settling one in a
run, and revealing what completes it, are F5e's; scripts are chosen here and run with F6.

Decisions:
1. **An objective is changed only where it was made**, like a discovery (Q16): a campaign doesn't keep its own copy
   of a world's objective; it writes its own.
2. **Whom it's for**: the whole party, or chosen characters. A world has no characters, so a world's objective is
   the party's; a campaign's or a run's can name its characters.
3. **The deadline** is an amount of game time (hours, days or weeks) counted from when it's assigned (F5e), since a
   world's objective has no date of its own; what happens when it passes is the penalty.
4. **Completed by discoveries** (DR15): any number, and whether any one of them or all of them completes it. None
   means the GM settles it by hand.
5. **Reward and penalty**: each has the players' words, a discovery revealed and a script (both optional).
6. **Discoveries can be attached to an objective** (F5a's "an objective, as its reward"): "Objective" joins the
   kinds a discovery is attached to, and an objective's page has the Discoveries box.

How it's stored: an artifact of kind `objective` (already in the store's kinds): fields `name`, `text` (what it
asks, the players'), `party`, `completes` (any, all), `deadline` ({amount, unit} or none), `rewardText`,
`penaltyText`; the GM's notes as its GM-only facet; links `for` (characters), `completed-by` (discoveries),
`condition`, `reward-script`, `penalty-script` (scripts), `reward`, `penalty` (discoveries). In a run, as events
(`RunObjectiveWritten`, `RunObjectiveRemoved`), like discoveries.

1. Contracts (`packages/contracts/src/f5b.ts`) and store shape; "objective" in g3's kinds and in ATTACHABLE.
2. Run objectives as events, on both stores; the run's log words; contract tests.
3. API (`apps/api/src/f5b.objectives.ts`): a world's, a campaign's and a run's objectives (list, get, make, change,
   remove; names unique where made; what it links to checked to be here). Tests.
4. Client: `objectives` in all three scopes.
5. Screens: an Objectives tab next to Discoveries in a world and a campaign, a link on each run's card; the editor
   (name, what it asks, your notes, for, deadline, completed by, condition, reward, penalty); the Discoveries box on
   an objective's page.
6. Demo chapter, BACKLOG, typecheck, build, tests; browser check locally, then on staging after merge and push.

## F5c tasks

Started 2026-12-16 (Loren: "continue", after F5b). Branch `m/f5`. Same budget: stop at 18% of the weekly limit (11%
at F5c's start).

What F5c is: on a discovery, the GM lists what it gives when it's revealed, and to whom. Giving them is F5e's
(revealing in a run); modifiers' expiry ticking down is F6's.

Decisions:
1. **Grants are part of their discovery**, in order, changed with it (the store has no "grant" kind, and a grant has
   no life of its own). What a grant points at (an item, an objective, a place, an assertion's subject and the names
   it mentions) are the discovery's links, each tagged with its grant.
2. **The kinds**: an item and how many; a modifier (the same targets and values as a rank's: an attribute, a skill,
   health and so on, "+1" or "1d4"), permanent or for an amount of game time in hours, days or weeks (Q8); knowledge
   of a place (a location, a level, or part of a level given as a rectangle in feet, Q9); an assertion; an objective
   it assigns.
3. **An objective a discovery completes is set on the objective** (F5b's "Completed by revealing") and shown on the
   discovery's page, so the one link is shown from both sides and never disagrees with itself. Assigning is a grant.
4. **Who receives it** (DR16, Q7): the one who revealed it, everyone who learns it, or the whole party; defaults by
   kind (an item, the one who revealed it; a modifier, knowledge or an assertion, everyone who learns it; an
   objective, the whole party), changeable on each grant.
5. **An assertion** has a subject (anything a discovery can be attached to, or none: about the world at large), a
   statement, a holder or source (words players see, like "the shopkeeper"; none for an unattributed rumor, Q5) and
   its veracity (truth, belief, rumor, falsehood), which is GM-only (Q4): it's kept in the discovery's GM facet.
6. **Links in a statement** are written `[[Name]]`: each must name exactly one thing here that a discovery can be
   attached to (refused otherwise, with the name), and is stored as a link, so the app can follow it (F5f) and find
   every statement that mentions a thing.
7. **A secret item's effects** (decision 11): an item can name the discovery that reveals its effects, set on the
   item's page; the sheet hides them from F5e.

1. Contracts (in `packages/contracts/src/f5a.ts`'s Discovery: `grants`; Grant kinds; Item's `effectsRevealedBy`).
2. API: grants written and read with their discovery in a world, a campaign and a run (links tagged by grant;
   veracities in the GM facet; `[[names]]` resolved); `completes` read from objectives; the item's link. Tests.
3. Client (no new calls: grants travel with the discovery).
4. Screens: "What it gives" on a discovery's page (Add a grant: kind, then its fields and who receives it; an
   assertion's statement with a hint about `[[names]]`; up, down, remove); "Completes" from objectives; on an item's
   page, "Its effects are secret until" a discovery.
5. Demo chapter, BACKLOG, typecheck, build, tests; browser check locally, then on staging after merge and push.

## F5d tasks

Loren: "on to F5d". Decisions (say if you want any changed):

1. **Paths are part of their discovery**, in order, like grants: `paths` in its fields (no ids), what each points at
   as links `path:<n>:<role>`. Table play needs no path: the GM can always reveal by hand.
2. **The path kinds**: an NPC conversation (a character); an objective (when it's assigned, or completed);
   proximity (a distance in feet from its place or what it's on); an encounter (a creature, or one character);
   an Interact with a thing (anything a discovery can be attached to); possession of an item; equipping an item.
3. **A map trigger reveals through a step**: F4f's steps gain "Reveal a discovery" (target: a discovery). The
   discovery's page lists the triggers that reveal it (read only, set on the trigger), as "Completes" does.
4. **A check** on any path: what's rolled (an attribute or a skill, the same names as a rank's modifiers) and the
   range of totals (from, and to or "and up"). No check: the path reveals it automatically.
5. **One check per thing and roll**: the thing is the path's own (the NPC, the creature or character, the thing
   interacted with, the item, the objective; for proximity, the first thing the discovery is on). Two ranges on the
   same thing and roll that overlap are refused, naming the other discovery.
6. **Screen**: "How it's revealed" on a discovery's page; on a thing's page (item, creature, character, level and
   the others with "Discoveries here"), its checks as a table of bands, gaps shown as "reveals nothing".

Tasks: 1. Contracts (Path kinds, Check; `paths` on a discovery; the trigger step). 2. API: paths written and read
with the discovery, overlap refused, triggers listed; `checks` for a thing; tests on both stores. 3. Client:
checks for a thing. 4. Screens. 5. Demo, BACKLOG, checks.

## F5e tasks

Loren: "proceed with F5e". F5e is built in two parts, each its own commits on `m/f5`: **F5e1**, the GM revealing by
hand and what that gives; **F5e2**, checks (the prompt, the player's blind roll, the band revealed) and a secret item's
effects hidden on the sheet. Decisions (say if you want any changed):

1. **Reveals are run events**, GM-only until journals (F5f) show players what they learned: `DiscoveryRevealed`
   (the discovery, to whom, who revealed it, how: by hand or a path, and what each recipient was given),
   `RevealRetracted` (from whom), `ObjectiveAssigned` and `ObjectiveSettled` (succeeded or failed).
2. **What a reveal gives is recorded with it**, worked out when revealed: each grant's recipients (the revealer;
   everyone it's revealed to; or the run's whole party). An item is recorded as received (putting it into a slot or
   a pack is play's, F6); a modifier, knowledge and an assertion as held; an objective grant assigns the objective.
   Retracting takes back what that reveal gave those characters.
3. **Objectives in the run**: the GM assigns one (to its party or characters) and settles it as succeeded or failed.
   Revealing a discovery that completes an assigned objective settles it as succeeded; settling reveals its reward
   (succeeded) or penalty (failed) discovery to those it's for. Scripts are recorded, run in F6.
4. **Screens**: on a run's discovery, "Reveal" (to which characters, who revealed it, how) and its reveals with
   Retract; on a run's character, "Learned in this run" with what each reveal gave; on a run's objective, its state
   with Assign, Succeeded and Failed.
5. **F5e2's prompt and roll**: the GM's "Ask Wren for a Perception check?" with Allow and Cancel; Allow puts a
   check on the player's Tavern page with a Roll button (players have no run page until F6); a blind roll shows the
   player only what was revealed, or that nothing was; the GM sees the total. One roll per character per check.

Tasks F5e1: 1. Events and their words. 2. API: reveal, retract, assign, settle; reveals read per discovery and per
character; tests on both stores. 3. Client. 4. Screens. 5. Demo, BACKLOG, checks. F5e2's tasks when it starts.
