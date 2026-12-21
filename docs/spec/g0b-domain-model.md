# G0b. The domain model

**Status: approved by Loren, 2026-12-09.** Part of G0 ([greenfield-plan.md](../greenfield-plan.md)). The concepts the new app is built on, their relationships
and the rules between them. It's checked against [g0a-requirements.md](g0a-requirements.md): every capability has a
place here (the coverage table, section 14). Discoveries have their own document, [discoveries.md](discoveries.md),
summarized in section 9.

**What this is and isn't.** Concepts, attributes that matter to the model, relationships, rules and what is state
versus definition. Not tables (G0d), not commands and events (G0c), not API shapes (G0e). Where a choice belongs to a
later part, this document names it and leaves it there.

**Reading it:** model rules are numbered M1, M2… so later parts can point at them. In brackets, where a rule comes
from: a G0a capability (A1, D9…), a discoveries statement or answer (DR4, Q1…), a working-area decision
([work-areas.md](../work-areas.md), `wa`), the game's language ([domain-language.md](../domain-language.md), `dl`),
a backlog item (`b:`), or Loren's review (`r:`). Questions for Loren are in section 15, each with a proposal.

## 0. The language

Every term the model uses, with one meaning each (r:68: a ubiquitous language). Where a word here differs from
[domain-language.md](../domain-language.md), this list wins for the new app; that file will be brought into line
with it once the model is signed off. A term not in this list shouldn't appear in the spec, the code or the screens
with a meaning of its own.

**People**

| Term | Meaning |
|---|---|
| User | A person with an account: an email address and a set of roles (M1). |
| Role | Player, GM, admin or spectator: each granted on its own (M1, M4). |
| Invitation | A GM's record, made on the server, of who may sign in and with which roles; making it makes the account (M2). |
| GM | A user acting with GM rights: over what they made as GM (M4). Not a person's permanent title. |
| Player | A user acting through a character they play (M4). |
| Spectator | A user admitted to watch a run, without a character (M4). |
| Admin | A user with rights outside worlds: system configuration, users and roles (M4). |

**Scopes and versions** (the git terms: Loren, J1, r:21)

| Term | Meaning |
|---|---|
| Scope | A world, a campaign or a run: where an artifact belongs and where rights are checked (M5–M9). |
| Layer | What one scope adds or changes, keyed by artifact and field; a view of an artifact folds the stack, run on top, world at the bottom (M13). |
| World | A setting: everything a GM builds before and for any campaign (M5). |
| Campaign | A story on one world version, adding to it (M7). |
| Run | One party's play of one campaign version (M9). |
| Session | One sitting of a run (M14). |
| Version | An immutable, numbered snapshot of a world or campaign, published by its GM (M6, M8). |
| Draft | A world's or campaign's work since its last version, seen only by its GM (M6). |
| Pin | The version a campaign is built on (a world version) or a run plays (a campaign version) (M7, M9). |
| Fork | Creating a child scope pinned to a version of its parent scope: a campaign forks a world, a run forks a campaign (M7, M9, M10). |
| Rebase | Syncing upstream changes into a downstream scope: moving its pin to a newer version of its parent, its own changes kept over it unless the GM resolves a conflict otherwise (M10, M10a). |
| Merge conflict | A field or artifact changed both upstream and downstream since the base version, which the GM may resolve during a rebase (M10a). |
| Change request | A proposal to carry a change made in a run (or campaign) up to the scope above, like a merge request; deferred (M12). |

**Things**

| Term | Meaning |
|---|---|
| Artifact | Anything named the model keeps, with a global identity never reused, a scope, an author and facets (M15). |
| Definition | An artifact as authored: a world's or campaign's, versioned; or one made in a run by its GM (M15, M40). |
| Facet | The GM-facing or player-facing side of an artifact (M16). |
| Knowledge | What a particular character knows of an artifact (M17). |
| Catalogue | A world's **reusable definitions**: things maps and stories use but which aren't placed anywhere themselves: items, creatures (the bestiary), effects, actions, professions and ranks, scripts (the scripts library) and media (the media library: images, audio, video). A campaign can add to it. **Not** in the catalogue: locations and maps, placements, characters, discoveries, objectives (M19–M26). |
| Bestiary | The catalogue's creatures (M20). |
| Scripts library | The catalogue's named scripts (M25). |
| Media library | The catalogue's images, audio and video (M26). |
| Item | A catalogue definition of a thing that can be carried, worn or used (M19). |
| Item instance | One held item: its item, quantity, durability and wear (M34). |
| Creature | A bestiary entry: a template for making characters (M20). |
| Effect | A catalogue definition of something applied to a character, helpful or harmful (M21). |
| Effect copy | An effect's own copy in each place it's used, tunable there (M22). |
| Effect instance | An effect copy landed on a character in play (M22). |
| Action | Something a character can do, granted by an item, creature, rank or background (M23). |
| Improvise, improvisation | The action every character always has, and the GM can use for any creature or character they control: an intent ruled on by the GM; each use is an improvisation, made in the run (M23a). |
| Profession, rank | A chain of ranks; a rank grants modifiers, items and actions (M24). |
| Faction | A group characters belong to, giving default relationships (M32). |

**Characters and play**

| Term | Meaning |
|---|---|
| Character | An instance of a creature, carrying its state: a player's, a campaign's, or a run's (including the GM's placed creatures, each with a generated name) (M27, M28). |
| Presence | Where a character is in play, its actor's one token (M32). |
| Placeholder | A faded stand-in where a character will appear when a level is staged; not an actor (M32). |
| Token | An actor's location and level in a run (M41). |
| Placement | A definition of where a creature or campaign character starts on a level (M38). |
| Actor | The aggregate representing a character in play: how it acts in the world; commands in play address it, and what persists lands on its character and token (M31). |
| Capabilities | Everything a character can do, combined from its capability sources (M31). |
| Naming theme | A world's or creature's prompt for generating character names (M27a). |
| Capability source | One thing that grants capabilities: creature, profession and ranks, equipment, background (M30). |
| Relationship | How one character regards another: ally, enemy or neutral, directed (M32). |
| Party | A run's player characters (M35). |
| Tavern | Where a player's character is when it's in no run (inferred, never set), and a place to level up, refit, restock, mend or upgrade equipment between runs (M28). |
| Encounter | A set of actors on a level playing in rounds (M58). |
| Round | Six seconds of simultaneous plans, then their resolution (M59). |
| Roll request | A roll the GM requires of a player: type, bonuses or penalties, (dis)advantage and visibility, set by the GM; the player rolls (M57). |

**Maps**

| Term | Meaning |
|---|---|
| Location | A place in a hierarchy of places; has levels (M37). |
| Level | One floor or layer of a location, with its map (M37). |
| Map | A level's picture and how it's measured: overhead, portrait or scenic; never a grid (M36). |
| Map part | Anything placed on a level: structures, tiles, lights, map effects, sounds, notes, controls, placements, triggers, hazards, terrain, the party start, discovery placements (M38). |
| Map trigger | A zone or interactable thing that fires outcomes (M38). |
| Hazard | A trap or area that catches actors (M38). |
| Terrain | What a stretch of a level is made of or covered by (water, ice, oil, mud, rubble), with traits that hazards, effects and actions can change; not a hazard itself (M38, r:483). |
| Starting value, run value | A map part's state as defined, and as play has left it in a run (M39). |

**The story**

| Term | Meaning |
|---|---|
| Discovery | A named piece of story that characters can find; undiscovered by default (M42). |
| Secret | An undiscovered discovery; not a separate thing (M42). |
| Grant | What a discovery gives when found: an item, a modifier, map knowledge, an assertion or an objective (M43). |
| Assertion | A claim about an artifact, with a veracity players never see (M44). |
| Veracity | Truth, belief, rumor or falsehood (M44). |
| Reveal path | One way a discovery can be found (M45). |
| Journal | A character's own record of what it has learned (M47). |
| Journal entry | A frozen copy of a discovery or objective as learned (M47). |
| Story | A scope's narrative: its discoveries and objectives (wa: a campaign holds its story) (M42, M48). |
| Objective | A goal in the story, set for characters or the party when something grants it, with conditions, rewards and penalties (M48). |

**Recording**

| Term | Meaning |
|---|---|
| Event | One thing that happened in a run, recorded in its event store (M50). |
| Event store | A run's only record: its events in order (M50). |
| Projection | State worked out from events, rebuilt by replaying them (M50, M52). |
| Snapshot | A run's state saved at a point in its event store, at least at the end of every session, so a rebuild replays only later events; never the record (M50a). |
| Run state | Everything about a run that's a projection (M52). |
| Playback | Replaying a run, or a round, from its events (M53). |
| Graph | The links between named artifacts, held as a links table in PostgreSQL (M62). |
| Link | One relationship in the graph between two artifacts (M62). |

## 1. The shape in one page

- **Three scopes, forked like repositories.** A **world** is authored and publishes **versions**. A **campaign** forks
  one world version (its pin) and adds to it, publishing its own versions. A **run** forks one campaign version (its
  pin) and is played. A **fork** is creating a child scope pinned to a version of its parent; a **rebase** syncs
  upstream changes into a downstream scope (J1, wa, r:21, r:195).
- **Everything named is an artifact.** Items, creatures, effects, maps and their parts, discoveries, objectives,
  scripts, characters, media: each is an artifact with an identity that's global and never reused, the scope it was
  made in, and who made it (M3–M6).
- **Definitions are authored; a run's state is its events.** A world's and campaign's artifacts are versioned
  editing. A run never edits them: everything that happens in it, including the artifacts its GM makes on the spot, is
  an event in the run's store, and the run's state is a projection of those events (G0 plan, 45).
- **Characters carry their own state.** A player's character is the player's, not a run's: its sheet, gear, health,
  effects, knowledge and journal go with it from run to run and to the Tavern (J6).
- **Knowledge is a layer.** Anything that can be known has what the GM knows and what players can know; what each
  character actually knows is recorded per character (J5, Q1).
- **Links live in a graph.** The relationships between named artifacts (what a discovery is about, what its text
  mentions, what reveals it, what a character knows about) are a graph, held as a links table in PostgreSQL (Q6a, plan, question 3).
- **Rights come from authorship and scope.** A GM has GM rights over what they made as a GM; an admin's rights are
  outside worlds; everyone else, including a GM in another GM's campaign, is a player or a spectator there (A4, A5, r:36).

## 2. People, accounts and rights

- **M1. User:** a person with an email address and a set of roles (player, gm, admin; spectator later), each granted
  on its own, none implied by another (A1). No password: sign-in is Auth0's passwordless one-time code to that address
  (A2). A user's identity in the app is their account; Auth0's subject is linked to it on first sign-in.
- **M2. Invitation:** made on the server by a GM before anything is sent: the invitee's email address and the roles
  they'll have, and who invited them. Making it makes the account. The server's link is then shared any way, and the app can also
  email it (A3, J7). Mail is sent through **Resend** (the app's own mail, and Auth0's one-time codes: greenfield-plan
  G2, r:43).
  The user list is invite-only: a sign-in whose address has no account is rejected (J7). Removing a player keeps their
  characters, with no player (A3).
- **M3. Authorship:** every artifact records the user who made it, and in which role (as GM, or as a player: a
  player's character, a player's note). Rights are worked out from this record and the scope, never from the role
  alone (A5, r:A5).
- **M4. Rights:**
  - **GM rights** over an artifact belong to the user who made it as GM: the world, its campaigns, runs and
    everything in them that they authored (A5). A GM playing a character in another GM's campaign is a player there
    and nothing more, and one watching it is a spectator (A5, r:36).
  - **Admin rights** are outside worlds, campaigns and runs: system configuration, users and roles (A4). Admins grant
    and revoke admin with no upper limit and never fewer than one; while there's one, the app suggests a second (A4).
    A GM grants gm and player; only an admin revokes gm, never their own (A4).
  - **Player rights** in a run come from having a character in it: playing that character, seeing what it sees and
    knows, writing in its journal (A5, C7).
  - **Spectator rights** in a run (the spectator role, A1): watching play without a character. Confirmed (Loren): the
    run's GM admits a spectator to a run; a spectator sees what the players can see together (never a
    GM-only facet, M16, and no one character's private knowledge or journal), and can't act.
  - Every API call checks rights against the scope in its address (A8; how is G0e's).

## 3. Scopes, versions, pins and forks

- **M5. World:** a setting, made by one GM (A6). Holds the catalogue (section 5), locations and maps (section 8), the
  scripts library and media, and discoveries made at world scope (DR2).
- **M6. World version:** an immutable snapshot of the world's artifacts, published explicitly and numbered (A7). Work
  since the last version is a draft, seen only by its GM.
- **M7. Campaign:** a story on one world, by that world's GM (A5, A6). It **pins** one world version and only adds to
  it: its own artifacts (discoveries, objectives, characters, catalogue additions, maps, placements) layered over the
  pinned world, never changing a world artifact (wa, A7).
- **M8. Campaign version:** an immutable snapshot of the campaign's own artifacts, carrying its world pin (A7).
- **M9. Run:** one party's play of a campaign version, started at session zero (wa). It pins one campaign version
  (and so that version's world pin). Holds its **event store** (section 10), from which its state is projected. A
  campaign has any number of runs.
- **M10. Forking and rebasing** (Loren's git terms, r:195): a **fork** creates a child scope pinned to a version of
  its parent (a campaign forks a world, a run forks a campaign). A **rebase** syncs upstream changes into a downstream
  scope by moving its pin to a newer version of its parent. Rebasing is the GM's choice, all or nothing (a whole version, never thing by thing), and is
  itself an event in a run (A7, wa, r:21). The downstream scope's own changes are kept over the new upstream
  version. When a scope rebases, its own changes win by default where they differ from the incoming version (wa).
- **M10a. Merge conflicts** (Loren, r:199: wanted if not too hard). A rebase is a three-way comparison, per artifact
  and per field: the old pinned version (the base), the new upstream version, and the downstream scope's own value.
  A field changed on only one side merges by itself; a field changed on both sides, or an artifact removed upstream
  that the downstream still uses or changed, is a **conflict**. The GM can be shown the conflicts and choose, for
  each, the upstream value, their own, or a merged value they edit; anything left unchosen takes the default (their
  own wins). The choices are part of the rebase's record (an event in a run, a draft edit in a campaign), so a
  replay merges the same way. This is cheap for the model because versions are immutable and downstream changes are
  keyed by the upstream artifact's identity (M12): the base is always at hand. The same comparison serves change
  requests in the other direction (J1, deferred). Building the conflicts view comes later than rebasing itself
  (question 9, agreed). Removed-upstream handling, open in work-areas.md, is now a conflict like any other.
- **M11. Run lifecycle:** set up (session zero, the party joins), playing, then **ended**, either completed or
  terminated early. Ending sends every living character back to the Tavern with its state as it is (J4).
- **M12. Fork identity.** Because a run is a fork, everything it changed is identifiable against the version it
  forked: a run-made artifact is marked as the run's, and a run's state for a definition is keyed by that
  definition's identity. That's what a later **change request** (a merge request from a run to its campaign or world,
  deferred: J1, b:38) will read; nothing else is built for it now.
- **M13. The layer stack** (Loren, r:217). A view of an artifact is a **projection of layers**: the world layer at
  the bottom, the campaign layer on it, the run layer uppermost. Each layer holds only what its scope adds or changes,
  keyed by artifact identity and field (a sparse overlay); reading an artifact folds the stack from the top down, the
  first layer that has a value for a field giving it. Some kinds can't be overlaid at all, only added to with new
  artifacts: discoveries (M42). A layer can add whole artifacts (a campaign's discovery, a
  run's wandering spider) as well as change fields of ones below. The world and campaign layers are their pinned,
  immutable versions; the run layer is itself a projection of the run's events (M50). From a campaign, the world layer
  is read-only; from a run, both lower layers are (wa). A campaign never changes the world's artifacts, only adds and
  overlays in its own layer (wa, Q16); changes go down by rebase and up by change request (deferred).

  One structure, used everywhere the model layers things, so it's solved once:
  - **rebase and merge conflicts** (M10a): swapping a lower layer for a newer version and comparing the three
    (old layer, new layer, the layer above) per field;
  - **change requests** (J1): proposing part of an upper layer as an edit to the one below;
  - **fork identity** (M12): what a scope changed is exactly its layer;
  - **starting value and run value** (M39): the definition's starting value is in a lower layer, play's value in the
    run layer;
  - **characters** (M27, M28): a creature template is a layer, the character's own values a layer on it, and a run's
    state for a campaign character a layer on that;
  - **effect copies** (M22): a copy is a layer of tuned fields over the effect as it was when copied;
  - **facets and knowledge** (M16, M17): a player's view is the folded artifact filtered to what their character
    may see; a filter on the projection, not another copy;
  - **the graph** (M64): a link belongs to a layer like any other value, so walking the graph for a run folds the same
    stack.

  How layers are stored and folded efficiently (PostgreSQL rows per layer, the graph per layer, caching folded views)
  is G0d's; the model's commitment is that every scoped read is this fold and nothing else.

  **Every write is tagged with its layer** (Loren, r:242): an edit, an addition or an event records the layer it's
  made in (which world, campaign or run, and for authoring, the draft it belongs to), so it lands in that layer and
  nowhere else. A write never lands in a lower layer by default: an edit made in a run to a world artifact is a value
  in the run's layer, not a change to the world (wa: "a run's changes are game state, not authoring"). A write with no
  layer is refused, like a call with no scope (wa rule 4).
- **M14. Session:** one sitting of a run (E1): opened at the run's game time, who's present, begun, ended with a
  summary. Not a scope of its own for data: its events are the run's events, marked with the session they happened in.

## 4. Artifacts and identity

- **M15. Artifact:** anything named that the model keeps: it has
  - an **identity** that is globally unique and never reused (b:52), so a reference can't drift to another artifact,
    and an exported campaign can be recognized on another server as the same one (A9: "when the same campaign or world
    is already there, the import adds the new versions");
  - a **kind** (item, creature, effect, action, profession, rank, script, location, level, a map part, placement,
    discovery, objective, character, faction, media asset…);
  - its **scope** and **owner** (the world, campaign or run it belongs to: an explicit, checked tier, never inferred
    from a missing column: b:51);
  - its **author** (M3);
  - a **name**, where it's a named artifact (unique within its scope for discoveries: Q15; per kind elsewhere, as
    today: scripts unique case aside, B7);
  - its **facets** (M16).
- **M16. Facets: what the GM knows and what players can know.** A named artifact can carry a GM-facing side and a
  player-facing side: a discovery's two descriptions (DR3), a hidden hazard's settings, a trigger's outcomes, a
  creature's true nature versus how it looks (J5). The model gives every artifact the place for both; which fields of
  which kind are GM-only is settled case by case as each area is specified (J5). A player never receives a GM-only
  facet: the API filters it, not the screen (G0e).
- **M17. Knowledge:** what a particular character knows of an artifact is recorded per character, as play reveals it
  (section 9: discoveries, the main carrier; also sight, M44, and checks, E7). Following a link to an artifact shows a
  player only what their character knows of it (Q6).
- **M18. References between artifacts** (a token's creature, an item in a pack, a discovery's subject, a trigger's
  outcome naming a door) always name the identity, never a copy of its fields, except where a rule says a copy is
  taken (an effect's copy in each use, B4; a journal entry, Q3). Which references are kept in the graph is section 13.

## 5. The catalogue (definitions)

The catalogue (section 0): a world's reusable definitions and a campaign's additions to them, all artifacts (M15),
versioned with their owner (wa).

- **M19. Item:** type; weight; value; **rarity and quality** as two independent fields with their own scales (b:25): **rarity** mundane, uncommon, rare, legendary, unique (how hard it is to come by); **quality** crude, common, fine, exquisite, masterwork (how well it's made) (Loren, 2026-12-10);
  durability and **materials**, and whether it's exposed (equipped) or protected (packed) for item damage (b:M);
  defense dice (armour); attack and damage dice (weapons); effective range; hands (0, 1, 2); the slots it fits; max
  stack; as a container, capacity and slots; artwork (media); effects it grants while equipped; its actions (B1).
- **M20. Creature** (the bestiary): a template. Type, height, attributes, health dice, speeds per kind of movement
  (value, distance unit, time unit), equipment, artwork (portrait, overhead and side-on tokens), effects it always
  has, its actions (B2, dl). What every instance shares; a character adds only what makes it unique (M27).
- **M21. Effect:** name; rules written as handbook sentences, compiled to what the engine runs (modifiers, triggers,
  auras, restrictions, senses…), refused if the engine can't run them; lifecycle (instant; rounds; clock time,
  including months and years, b:P2-D13; while equipped; **while in use**, b:P2-D14; always; permanent); saves to
  resist and shake off; what else ends it; reapplying (refresh, ignore, stack to a limit); concentration. Built-ins
  have fixed rules (B3).
- **M22. Effect copy:** wherever an effect is used (an item, a creature, an action, a hazard, a grant), the use holds
  its own copy, tunable in place within limits (name, rounds, save DCs, numbers; never which save, damage types or
  kind of rule); catalogue edits never reach existing copies (B4). An **effect instance** is a copy landed on an
  character in play: the copy as it was, rounds left, who put it there (dl).
- **M23. Action:** granted by an item, a creature, a rank (or a background, M30); kind (action, bonus, free,
  reaction), time cost, range, who it can target and a targeting expression, attack and damage, an area (circle,
  cone, line; on a spot or the user; may stay as a hazard), a save, effects on the user and the target (B5).
- **M23a. Improvise** (Loren, r:300: different from other actions). A character can always Improvise, and the GM can improvise for any creature or character they control, to
  scale and balance play (r:304). It isn't granted by a source and has no definition in the catalogue. What it does is decided in play,
  so each use is its own artifact, an **improvisation**, made in the run (M40) and recorded as events (E12, wa
  Improvise):
  - the **ask**: the player's line of intent, which holds their planning clock in a round;
  - the **ruling**, by the GM: how it plays out (narrative only; a script; a map change; an effect on someone, as an
    effect copy tuned in place, M22; an area placed, which becomes a hazard in the run, M38), its cost, its time
    (in a round, its place on the timeline as a plan step), an optional check, save or ability roll with a DC, and a
    failure outcome;
  - for an area, the **placement**: the GM sizes the template, the player places it, the GM moves it or goes ahead;
    a plain miss lands where the GM places it, a natural 1 shifts it by a d8 compass point by its size;
  - the **outcome**: out of a round it plays out when rolled; in a round it plays out after the round; an effect it
    puts on someone is resisted by that player's own roll (M57).
  When the GM improvises for a creature or character they control, they're both asker and ruler: there's no ask to
  wait on, and the improvisation goes straight to its ruling (with a check, if the GM wants one).
  The actor's capabilities (M31) always include Improvise. An improvisation can be kept for later: the GM may save
  a ruling as a real action in the catalogue (a change made in a run, so by change request, J1, deferred).
- **M24. Profession and rank:** a profession is a chain of ranks (starting ranks, advancements, order kept when
  moved or deleted); a rank grants modifiers, starting items and actions; a character holds every rank before theirs
  (B6).
- **M25. Script:** named (unique, case aside), in the scripts library, callable from any script (B7, section 12).
- **M26. Media asset:** an image (portrait, token, background, map image, tile), an audio clip, or a video (B8, r:325; video as in the plan's G6), referenced by
  artifacts; artwork can be generated for items, creatures and characters from their name and description, by the
  server calling OpenAI (A10, J3). Where the bytes live is G6's (object storage).

## 6. Creatures, characters, actors and tokens

**The four terms** (Loren, 2026-12-09, r:369; one path for players and the GM): a **creature** is a template for
making characters; a **character** is an instance of a creature and carries its state, whoever it belongs to; an
**actor** is the aggregate that represents a character in play, how it acts in the world; a **token** is an actor's
location and level in a run. There's no separate kind of thing for the GM's nameless creatures: six goblins on a level
are six characters, each with a generated name (M27a).

- **M27. Character:** an instance of a creature: a layer of its own values over its template (M13). **Any
  property of the template can be overridden** by the character; a field it doesn't override reads through from the
  template (Loren, r:331). This replaces the 2026-12-07 rule of a fixed list of fields a character may hold
  (`OWN_FIELDS`, with type, hit dice, movement and actions as the template's guardrails) and G0a C1's "shown, not
  edited". Who may override what is a matter of rights, not of the model: the GM any field of their characters; a
  player only what the rules let them change on their own character (the sheet, still to be specified, J6).
- **M27a. Generated names** (Loren, r:369). Wherever a character is made from a creature, a name is generated for it
  and offered: a GM's placed creatures get theirs when they're made, and a player creating a character is offered a
  name they can replace. Names come from the same OpenAI path as artwork (A10), prompted with a **naming theme**
  (for example "Old Norse villagers"), which a world sets and a creature can override ("goblin warband"). Any name
  can be changed by whoever has rights over the character. A generated name is recorded as it was given (an event in a
  run), so a replay doesn't generate again (M51).
- **M28. Whose a character is** (C2, wa):
  - **A player's character** has two relationships: its **player** (who owns and plays it; optional, because a
    removed player's characters stay with no player, A3) and its **world** (its home, required: it lives in one
    world, dl). Rights over it come from its player; with no player, from its world's GM: in a run the GM plays it like an
    absent player's character or writes it out; out of a run it waits in the Tavern until the GM gives it to another
    player or retires it, keeping its journal and history (question 8, agreed). Created from Human at a profession's starting rank
    (C3). Its **state belongs to the character**, not to any run (J6): health, strain, ranks, inventory, lasting
    effects (M33), knowledge and journal (section 9). It's in at most one run at a time, otherwise in the **Tavern**
    (inferred, never set: dl), where it can level up, refit, restock supplies, and mend or upgrade equipment between
    runs (Loren, question 2), each an event in its history. Each world has its Tavern, drawing on that world's
    catalogue and prices; the player acts there alone, within the rules (levelling by the profession's ranks, buying
    at an item's value, mending at a cost), and the world's GM can see what was done and correct it with an event of their own (question 2a, agreed; no undo: G0c section 8). A run changes its state through events; its current state is readable anywhere, and
    its sheet shows the same in a session, in a run, or in the Tavern (J6). The character has its own **event
    history**: the events of every run it played in that changed it, in order, plus anything done to it outside a
    run; its current state is a projection of that history, snapshotted like a run's (M50a), and its whole life can
    be replayed. A run still owns its own events; the character's history points at them (question 1, approved).
  - **A campaign's character** (the GM's named characters) is the campaign's, versioned with it. A run's view of one
    is the campaign's definition plus the run's own state for it; on a rebase the run keeps its changes, and one
    the campaign dropped stays in the run as it was (wa).
  - **A run's character** is one made in the run: the GM's placed creatures when the run is built or rebased (one
    character per placement of a creature), and any the GM adds in play. The run's alone, made by an event (wa, M12).
    It persists in the run until it dies or the GM removes it, so a goblin that flees can return sessions later,
    still wounded; between appearances a survivor is on the run's **roster** (living, no token), from which the GM places it
    again or selectively dismisses it (section 15, question 10, approved).
- **M29. Life and death.** A character who dies is **gone**: it can't be played again or return to play from the
  Tavern, but it may be memorialized (shown as fallen) in the Tavern and on its player's dashboard; the run's events
  keep its story (J4). A character in an ended run returns to the Tavern as it is (J4, M11).
- **M30. Capability sources:** what a character can do is combined from independent sources: its creature (kind),
  its profession and ranks, its equipment (items' actions and standing effects), later its **background** (upbringing,
  trade, standing: its own source and editor, b:28), with the effects on it modifying the rest. Adding a source is
  adding one source, nothing else (dl).
- **M31. Actor and capabilities:** the actor is the **aggregate** that represents a character in play: commands in
  play ("hit this actor", "move this actor") are addressed to it (r:369). Its capabilities are combined by one pure
  function from the character's sources, whenever needed (a round, an action, a walk): actions,
  speeds, senses, attack and defense, resistances, saves (dl, b:P2-6e). The engine reads actions and ranks through the
  model, not through columns on each owner (b:P2-D4, P2-D5).
  **Changes go to the sources, never to the actor** (Loren, r:358). The actor is a read-only assembly: damage, an
  effect landing, an item equipped, a rank gained are events against the source that holds them (the character's
  health and effect instances, its inventory, its ranks, its own layer; its token for where it is), and the actor's
  next view is assembled from the changed sources. What persists lands on the character and its token, never on the
  actor itself. Because the actor is always the same assembly from the same sources, a character that spans sessions
  or runs (a player's character, M28) is the same actor wherever it's assembled: there's no actor state to carry over
  or lose.
- **M32. Presence and relationships** (of a character in play):
  - **one presence** at most: its actor has one token, where play happens with it. Elsewhere it may have
    **placeholders**, stand-ins shown faded where it will appear when that level is staged: not an actor, no turns,
    no sight, not a target, not in encounters. Staging a level moves each presence to its placeholder (b:27). A
    character in the Tavern, or off the map, has no token;
  - **relationships**: how it regards each other character (ally, enemy, neutral), directed and not necessarily
    returned; defaults come from **factions** (the party, a cult, the watch, wildlife: artifacts) and the GM's stances
    between factions, then per-pair overrides set by the GM, scripts and effects (a charm: "regards its allies as
    enemies"). Replaces today's three fixed sides (b:26).
- **M33. Health, strain and lasting effects:** health's maximum rolled once from the hit dice, then kept; current and
  temporary, whole numbers, never a negative maximum, damage taking temporary first; the GM sets or restores it (C4).
  Strain on attributes, drained by short and long rests (C6). Lasting effects (a curse) are on the **character**, not
  on a token, so a player's character carries them from run to run (J6; settles the schema draft's question 3, b:29).
  Reading health never rolls it: rolling the maximum is an event (G0 plan, item 6 of the audit, b:46).
- **M34. Inventory:** containers each with their own contents, kept with the container; stacks to the item's max;
  stowing and equipping (two-handed empties both hands); moving between containers; refusing what doesn't fit; the GM
  adds from the catalogue or takes out (C5). The model holds what's where, not today's three places for moving gear,
  which item 44 will redesign (b:44). An item a character holds is an **item instance** (its item, quantity,
  durability and wear) so item damage has somewhere to live (b:M).
- **M35. The party** of a run: its player characters; tags scripts put on characters; who holds a rank (C6).

## 7. The graph's view of the same things

Several relationships above are links between artifacts rather than attributes: a character's relationships
(M32), faction membership, a character's creature (M27), a location's parent (M37). Section 13 lists every link the
model has and which belong in the graph.

## 8. Maps and their parts

- **M36. Map perspectives:** a level's map is overhead, portrait (side-on, with a figure height) or scenic. No map has
  a grid: overhead and portrait maps are gridless, measured in feet; a scenic map is a picture with nothing to measure
  (D2, r:D2).
  **Isometric** is added as a fast-follow after the first release (Loren, r:413; backlog 55). So the model doesn't
  fix the list: positions are kept in the level's own coordinates in feet, and a perspective is how a level is drawn
  and measured, so an isometric map is a new way of drawing the same positions, not new data. Isometric maps are gridless too, like
  every map (r:416).
- **M37. Location and level:** locations in a hierarchy (a parent is never itself or inside it); each has levels,
  added above or below, renamed, removed (D1, r:420). A level is a named artifact with its own identity, so renaming
  it changes nothing that refers to it. A level's look: background, map image and perspective, template colours,
  illumination, hidden layers, walls hidden on the GM's view (D2).
- **M38. Map parts,** all artifacts on a level, each positioned in feet (D3–D9, D13):
  - structures: walls, doors (open, locked, lock DC), windows, level links (an area leading to another level, both
    ways, arriving on the link back); lines whose ends move, snap and break (D3);
  - tiles from the media library, placed and sized freely (D4);
  - lights (kind, radius, angle, spread, flicker; on or off) and map effects (rain, snow, wind, fog, clouds, fire,
    electricity…, with intensity, over an area or the whole map; fire burns, fog cuts sight) (D5);
  - sounds: ambient playlists of clips (modes) shared with everyone on the level; positional sounds with reach, loop
    and volume (D6);
  - the GM's notes and controls (map buttons that run a script) (D7);
  - **placements**: where a creature or a campaign character starts on a level, a definition, versioned with its
    owner (a world's on its maps, a campaign's on any map it plays) (D8, wa);
  - **map triggers**: a zone (circle, rectangle, tripwire) or an interactable thing (a lever, an object), firing on
    coming in, starting or ending a round in it, ending a move in it, or an Interact; for whom; how often (re-arm);
    hidden until found or set off, always shown, or never; ordered outcomes: doors, lights, map effects, revealing a
    discovery, activating or switching a hazard, stopping the mover, a script (D9);
  - **hazards** (traps and areas, one tool): shape; always active, or dormant until activated (by someone, a trigger,
    a script condition); active for an instant, rounds, or until switched off; whom it catches and when; who it's
    for; how often; stops the mover; visibility (always, once activated or found, never); look and sound; damage and
    save; effects (copies, M22); lingering harm (build-up, decay); presets (D10);
  - **terrain** (Loren, r:483: oil and a pond aren't hazards): a shape on a level and what it's made of or covered
    by (water, ice, oil, mud, rubble), with **traits** (Deep, Frozen, Slippery, Flammable, Impassable, obscures sight)
    that change how actors move and see there (a frozen pond halves walking speed). Terrain catches no one by
    itself. Hazards, effects and actions change it (D11): fire lights flammable terrain, which then burns as a
    hazard for as long as it lasts; cold freezes deep water; fire thaws ice to deep water. Terrain is a map part like
    the others, with starting values and run values (M39), and terrain left by play (an oil barrel tipped over) is
    run-made (M40);
  - **where the party starts**, on the world's maps (D13);
  - **discovery placements** (a discovery placed at a position on a location map, DR9; section 9).
- **M39. Starting value and run value.** Every changeable part of a map part (a door's open and locked, a light's on,
  a hazard's active and spent, terrain's traits, a trigger's armed and found, a tile moved…) has a starting value in its definition and
  the run's own value in the run's state; definitions hold no live state and the run's state is only the run's (D14,
  wa rules 1–2).
- **M40. Run-made map parts:** a wall fixed mid-session, a spider that wandered onto a level, an area an action left:
  made in the run by events, the run's alone (M12, wa).
- **M41. Token:** an actor's location and level in a run, and nothing more (r:369): how it's drawn comes from its
  character's artwork, else its creature's. Made when its character is placed: from a placement when the run is built
  or rebased, or in play. Play moves it; what hurts or refits it lands on the character (M31). Tokens a run already
  has stay where play left them (wa). Hiding, statuses, standing orders and walks are the run's state about a token
  (sections 10, 11).

## 9. Discoveries, objectives, knowledge and the journal

The full model, with Loren's statements and answers, is [discoveries.md](discoveries.md). In brief:

- **M42. Discovery:** a named artifact (DR1) made at world, campaign or run scope (DR2), with a GM-facing and a
  player-facing description (DR3); optionally placed on a location map at a position (DR9, Q18), or attached to any artifact (an item, a lever, a
  door, a shopkeeper, a well) and moving with it, examining or interacting with it being a reveal path (question 6,
  agreed). Undiscovered by
  default (DR4). **Inherited discoveries are immutable** (Loren, r:465): a child scope can't change or extend one, not
  even by overlaying a field in its layer (an exception to M13's overlays). To qualify an inherited discovery, the GM
  adds a new discovery in their own scope that links to it (a "qualifies" link, M62). Only the GM makes discoveries in
  a run (Q17). Whether a character has discovered one is knowledge (M46), not a change to the discovery.
- **M43. Grants:** what a discovery gives when it's discovered: zero or more grants, each an item, a modifier (an
  attribute or skill; permanent, or for an amount of game time, often long: Q8), knowledge of a map location (marks it
  known, showing what's there without a walk: Q9), an **assertion** (DR5, DR6), or an **objective**: granting it
  assigns it, which is how the story typically advances (Loren, r:495). The objective isn't the discovery's: the grant
  points at an objective that belongs to the story (M48). Grant is its own concept so other
  things can grant later (b:42). An item goes to the finder; modifiers and knowledge to everyone who learns it (Q7,
  "may be tweaked later").
- **M44. Assertion:** a claim about the world, campaign or run or anything in it: a subject (any artifact), a
  statement in free text with links to named artifacts that a player can follow to inspect them (Q6), a **veracity**
  (truth, belief, rumor, falsehood; "truth" for consistency, r:477) that is GM-only (Q4), and optionally who holds it or its source, which players see
  (Q5). The subject and the links are graph edges (section 13).
- **M45. Reveal paths:** the ways a discovery can be revealed, any number, the first to succeed revealing it (Q11):
  a map trigger's outcome; table play and NPC conversations, both the GM revealing it by hand with the scene or NPC
  recorded as the reason (Q13; the app won't model conversations); an objective's assignment or completion;
  **proximity** (a placed discovery or an artifact, within a range, automatic or a check against a DC, each character
  with their own skill, a failed check retried the next time they come within range: Q12); a **creature encounter**
  (a creature type or one creature coming into a character's view, automatic or a check, retried at the next
  encounter: DR10, Q14); and more later (DR7). Search finding secrets (E7) is proximity with a Search check.
- **M46. Per-character knowledge:** discovered is per character, with each character's journal (Q1). Every reveal
  attempt is recorded (who, which path, roll, DC, outcome), so retries work (DR10). A player may **share** a
  discovery with party members: the journal entry is replicated into their journals; they count as having discovered
  it and get its knowledge, but not its items or modifiers (Q1, Q1a). Knowledge goes with the character into later
  runs (Q2). A reveal made by mistake is corrected by the GM retracting it, an ordinary event (G0c section 8: there is no undo), not a feature of discoveries (Q10).
- **M47. Journal:** each character's own (C7, Q1). An entry per discovery or objective learned: a frozen copy of the
  name, player-facing description and grants as they read then (Q3, C7), with when and where it was learned (world,
  campaign, run) so the journal groups and filters by scope (Q2), and who shared it, if shared. The player's own notes
  on an entry, which the GM can read and may edit, aren't copied when it's shared (Q17, Q17a, C7).
- **M48. Objective:** belongs to the **story**, not to a discovery (Loren, r:495): a story artifact of its scope
  (G3), assigned when something grants it (a discovery's objective grant, M43; the GM by hand; a script). It has whom it's for (characters or the whole party); conditions, as scripts or
  as structured no-code conditions (b:32); deadlines and later penalties; a reward (a discovery, a script), a penalty
  script; status (open, succeeded, failed: run state); revealed and its details revealed (knowledge, M17); the GM
  checks and settles it. Completing one can reveal a discovery (M45), and a discovery can grant the next objective,
  so the story advances discovery to objective to discovery. Objectives get their own statement-by-statement
  review before F5 (question 4, agreed).
- **M49. Discovery to discovery:** today's "contradicts" and "reinforces" links (G1) are graph edges between
  discoveries (section 13), and they stay (Loren, r:500). GM-only, as the GM's aid to keep the story consistent
  (question 5's proposal; tell me if players should ever see them).

## 10. A run as its events

The full treatment is G0c's; the model's commitments are:

- **M50. The event store is a run's only record** (45). Everything that happens in a run is an event: moves and walks
  with routes and timing, doors, lights, rolls and their dice, actions, effects, harm and health, reveals and journal
  entries, objectives, the clock, sessions and who was present, the GM's interventions, artifacts made in play,
  rebases (G0 plan). The run's state is a projection, rebuilt by replaying the store.
- **M50a. Snapshots** (Loren, r:515). So rebuilding a run's state doesn't get slower as its history grows, the run
  keeps snapshots of its state. At minimum, **every session ends with a snapshot**; more may be taken (at a rebase, or
  every so many events) as G0c decides. A snapshot records the position in the event store it was taken at, the
  versions it was built against, and which version of the projection rules built it. Rebuilding starts from the
  latest usable snapshot and replays only the events after it. Rules:
  - a snapshot never replaces the events that built it: the event store stays the only record (M50);
  - it must always be possible to rebuild a snapshot from the previous snapshot plus the events between them (and so,
    by induction, from the start);
  - a snapshot made by older projection rules can be rebuilt, from an earlier snapshot or the start, when the rules
    change, rather than trusted;
  - **a rebuild never changes what happened** (Loren, r:526). Events record **outcomes**, not only intents: the game
    rules (the engine) run when a command is handled, and what they decided (the hit, the damage, the save, the
    effect landing) is what the event says. Projection rules only fold recorded outcomes into state, so changing
    them can change how state is shaped or computed, never the result of a past session. A rebuilt snapshot whose
    outcomes differ from the one it replaces is a bug, and the rebuild is refused;
  - a player character's state across runs (M28, question 1) is snapshotted the same way.
- **M51. Determinism:** dice and anything random are recorded, never rolled again; the definitions a run reads are the
  immutable versions its pins name, so a replay sees what play saw (G0 plan). A round worked out again with a save
  that arrived late gives the same answer every time (F10).
- **M52. Run state** (all projections, every part naming its run, wa rule 2): tokens and presences; map parts' run
  values (M39) and run-made parts (M40); fog of war per character per level (E6); hidden tokens, statuses, standing
  orders, walks; encounters and rounds (section 11); the clock, timers and script state (section 12); roll requests;
  objectives' status; the run's view of campaign characters; pings. A player character's state changed in a run is
  the character's (M28, section 15 question 1).
- **M53. Playback:** a whole run can be played back from the start like a film, at any pace, to any moment (G0
  plan); what's recorded only for playback (timings, looks shown) is G0c's. Every event that shows something carries
  what its look needs (damage types, areas, strokes: b:O, 30, 31).
  **"Previously on…"** (Loren, r:537; fast-follow after the first release, backlog 56): as a session begins, players
  can watch the last session played back at an accelerated pace. It needs nothing new from the model: it's playback
  of the events between the last two session snapshots (M50a), each player seeing only what their character saw and
  knew then (fog of war and knowledge at the time, M17, M52).

## 11. Play: sessions, acting, rolls, encounters and rounds

- **M54. Session presence:** players join from their home page, the GM adds an absent player's character to play for
  them or keeps someone out, begins play, ends it with a summary of what changed; the session's log at game time (E1).
- **M55. Acting as:** the GM acts as any token: plays a creature, plays an absent player's character, watches a
  present player's without acting; a player sees only their own character's view (E2). Who acted is recorded on every
  event (the user and the actor).
- **M56. Out-of-encounter play** is events on the run: free walks to anywhere seen, step by step, cut short by
  hazards, triggers and level links, revealing the map only as it's walked (E3, b:48); standing orders (follow,
  pursue, evade; chains; cleared when an encounter starts: E4); level links asking "Go to …?" (E5); sight (light,
  illumination, darkvision, blindness, invisibility, fog and smoke; the GM sees everything: E6); Hide and Search (E7);
  Interact, Use, Assist, picking a lock (E8); game time advanced by the GM, rounds, walks and rests, with timers and
  ON triggers firing and harm and effects ticking (E10, M60); pings and script-played map effects at a shared start
  (E11); improvisations (M23a, E12); the GM's tools (E13).
- **M57. Roll request** (Loren, r:564): a roll the GM requires of a player, not part of a player's own planning in
  rounds (plan dice are F4's, M59). The GM submits it with
  - its **type** (which check or save),
  - **bonuses or penalties**,
  - **advantage or disadvantage**,
  - its **visibility**: everyone, GM only, GM and player, or player only (b:Y).
    *Superseded (Loren, 2026-12-21): two modes only, blind (GM only) and player-and-GM; see docs/spec/f6-tasks.md, F6c.*
  The player clicks to roll; the dice follow the formula that applies (the type's dice with the bonuses, penalties
  and advantage given), and both the dice as they roll and the result are shown according to the visibility the GM
  chose. Requests are queued (first asked first; the same asked again keeps its place), and the GM may roll for an
  absent or slow player (E9). The request, the formula, the dice and the result are recorded (M51). Saves the rules
  themselves ask for (a hazard catching someone, an effect landing) reach the player the same way, with one throw
  per interaction shared by every save it asks (wa); the player sees the dice and the result, and the GM sees only
  the result, not the dice rolling, so a busy fight doesn't flood the GM (section 15, question 11).
- **M58. Encounter:** on a level, with **membership per actor** (not per level), so several encounters can run on
  one level at once (b:50); initiative (players roll, the GM's creatures at once, the GM may roll for anyone), a turn
  order used only for ties; ended by the GM (F1). Leaving a level by a link leaves its encounter (E5).
- **M59. Round:** 6 seconds of simultaneous plans, one timeline per token: one action, one bonus action, one reaction;
  moves graded by the second; steps end to end, fitting 6 s; reactions declared first; the GM plans creatures by the
  same rules (F2). Step kinds: move, Dash, chases in 1-second slices, Wait, attack, abilities, Use, Refit, Interact,
  Hide, Search, Assist, Dodge, improvisations (F3). Plan dice rolled before Ready, to-hit thrown twice so advantage can
  pick; a 30-second countdown for the last planner (F4). Resolution second by second: each token's step, conflicts in
  initiative order, interrupts, invalid steps doing nothing, incapacitation ending a plan, the same seed resolving the
  same way (F5). Combat (F6), movement round walls with blockers, bodies and contests (F7), effects (F8), hazards and
  triggers springing the second they're crossed, triggers applied after the round (F9), waiting for a save or
  roll-off (F10). Reactions can watch another actor within a range (b:S). Playback a second at a time from a
  shared start; the GM scrubs the last round (F11). Each player's own story in second person and the GM's log (F12).
  Rounds are events (plans, dice, the resolution), so a round's playback is a replay (M53).

## 12. Scripts

- **M60. Scripts and their attachments:** scripts live in the library (M25) or are attached to what runs them: a
  control, a trigger's outcome, a discovery (run once when found), an objective (conditions, reward, penalty), the GM's
  console, ON triggers and timers (H1–H4). The language and what it reaches (characters, tokens, the current level's
  hazards, doors, lights, map effects, game time, timers, discoveries and objectives) are as today (H1, H2), reaching
  them through the model, scoped to the run.
- **M61. Script state** (run state): `game.vars`, armed ON triggers (a condition watched until true, firing once),
  timers firing as game time passes, a failed trigger stopping and saying why (H4). A script that fails changes
  nothing (H2). `select()` and `ask()` pause for the GM's answer, and the answers are events, so a replay asks nothing
  (H3, M51).

## 13. The graph of artifacts (links in PostgreSQL)

Required (Loren, 2026-12-09: Q6a, plan). The graph holds the **links between named artifacts**, so any artifact can
be reached from whatever mentions it, and questions like "what do players know about the Red Abbot?" or "what can
reveal this discovery?" are graph walks. **Where it lives** (Loren, 2026-12-09, question 3): a links table in
PostgreSQL, the record for every link, in the same transactions, versions and layers as the artifacts it joins;
walks are recursive SQL, behind a graph interface of its own so a graph extension could replace it later. LevelGraph
was dropped: it runs on LevelDB, outside the database.

**M62. What's in the graph.** Every link between two artifacts that the app traverses, in either direction:

| Link | From → to | Source |
|---|---|---|
| is about | assertion → its subject (any artifact) | DR5 |
| mentions | assertion statement (and other player-facing text) → each linked artifact | Q6 |
| attached to / found with | discovery → the artifact it belongs to | D12, plan F5 |
| revealed by | discovery → trigger, objective, creature (type or one), placed position, NPC | DR7, DR10 |
| grants | discovery → item, location (map knowledge) | DR6 |
| holds / source | assertion → who holds it or told it | Q5 |
| contradicts, reinforces | discovery → discovery (GM-only) | G1, r:500 |
| qualifies | a discovery → an inherited discovery it adds to | M42, r:465 |
| rewards | objective → discovery it reveals on completion | G3 |
| grants (objective) | discovery → the story's objective it assigns | M43, r:495 |
| knows | character → discovery (and, through it, the artifacts it's about) | Q1, Q2 |
| journal entry shared from | character → character | Q1 |
| instance of | character → creature | C1 |
| member of | character → faction | b:26 |
| regards (ally, enemy, neutral) | character → character; faction → faction | b:26 |
| inside | location → parent location; level → location; map part → level | D1 |
| leads to | level link → level link | D3 |
| placed as | placement → creature or campaign character | D8 |
| plays | user → character; GM of → world, campaign, run (authorship) | M3, M4 |
| forks (pins) | campaign → world version; run → campaign version; moved by a rebase | M7, M9, M10 |
| derived from (later) | a run-made artifact → the change request carrying it upstream | J1, deferred |

**M63. What isn't in the graph:** an artifact's own attributes (an item's weight, a hazard's shape), a run's events,
and high-churn play state (token positions second by second, plans, dice). Those are PostgreSQL's (the entities and
versions) and the event store's.

**M64. The graph respects scope and versions:** a link belongs to a scope like the artifact that makes it (a world's
links are in its versions; a run's links, like "knows", are made by its events). Walking the graph for a run sees the
same layering as M13. Links are rows in their scope's layer: authored links are versioned with their world or
campaign; a run's links are a projection of its events (M50), like the rest of its state. The table, its indexes and
its walks are G0d's.

## 14. Coverage: every G0a capability's place

| G0a | Where in the model |
|---|---|
| A1 users and roles | M1 |
| A2 passwordless sign-in | M1 |
| A3 invitations | M2 |
| A4 granting roles, admins | M4 |
| A5 access, GM rights from authorship | M3, M4 |
| A6 worlds, campaigns, runs, dashboards | M5, M7, M9; dashboards are views (G0e) |
| A7 versions and pins | M6, M8, M10, M13 |
| A8 explicit scope | M4, M13; G0e |
| A9 moving a campaign to another server | M15 (global identity), M8 (campaign version with its world pin), M26 (media) |
| A10 artwork generation | M26 |
| B1 items | M19 |
| B2 creatures | M20 |
| B3 effects | M21 |
| B4 effect copies | M22 |
| B5 actions | M23, M23a |
| B6 professions and ranks | M24 |
| B7 scripts library | M25, M60 |
| B8 media library | M26 |
| C1 character as instance | M27 (every template field overridable, r:331) |
| C2 whose a character is | M28 |
| C3 creating a character | M28 |
| C4 health | M33 |
| C5 inventory | M34 |
| C6 party, tags, strain | M33, M35 |
| C7 journal | M47 |
| C8 sheets | M28 (readable anywhere), M31 (capabilities) |
| D1 locations and levels | M37 |
| D2 a level's look, gridless maps | M36, M37 |
| D3–D7 structures, tiles, lights, sounds, notes, controls | M38 |
| D8 placements | M38, M41 |
| D9 map triggers | M38, M45 |
| D10, D11 hazards, terrain and their interactions | M38 |
| D12 discoveries on anything | M42, M45, M62 |
| D13 party start | M38 |
| D14 starting and run values | M39 |
| E1 sessions | M14, M54 |
| E2 acting as | M55 |
| E3–E8, E10–E13 play outside encounters | M56 |
| E9 rolls | M57 |
| F1 encounters | M58 |
| F2–F12 rounds | M59 |
| G1 discoveries | M42–M46, M49 |
| G2 revealing | M45, M46, M47 |
| G3 objectives | M48 |
| H1–H4 scripts | M60, M61 |
| 25 rarity and quality | M19 |
| 26 relationships | M32, M62 |
| 27 one presence | M32 |
| 28 backgrounds | M30 |
| 32 no-code conditions | M48 |
| 38 editing mid-session, change requests | M12 (deferred) |
| 42 grants | M43 |
| 43 secrets as discoveries | M42 |
| 44 simpler inventory | M34 (left open) |
| 50 several encounters on a level | M58 |
| M item damage | M19, M34 |
| O, 30, 31 presentation | M53 |
| P2-D13, P2-D14 long durations, while in use | M21 |
| S reactions watching others | M59 |
| Y roll visibility | M57 |
| 48 walks reveal as walked | M56 |
| J1–J7 | M12; M15, A9; M26; M29, M11; M16, M17; M28; M2 |
| P2-6e, P2-D4, P2-D5 the actor | M30, M31 |
| b:29 schema draft questions | presence M32; rarity M19; lasting effects M33; id lists (G0d) |
| b:51, b:52 tier and identities | M15 |

Nothing in G0a is without a place. Two places are deliberately left open for later design: inventory moves (44) and
change requests (38).

## 15. Questions for Loren

Each has a proposal; "agree" accepts it.

1. **How a player character's state is kept across runs** (J6, M28). Its state belongs to the character, and runs
   change it through events. *Proposed:* a player character has its own event history: the events of every run it
   played in that changed it, in order, plus anything done to it outside a run (between campaigns, in the Tavern).
   Its current state is a projection of that history, so its sheet is the same everywhere and its whole life can be
   replayed. A run still owns its own events; the character's history points at them.
   *Answered (Loren):* approved, with snapshots (M50a).

2. **Can anything happen to a character in the Tavern?** (M28, question 1) For example levelling up, buying gear or
   resting between campaigns. *Proposed:* only what you allow as GM-run or player actions to be specified later; the
   model leaves room for it (events outside a run, question 1).
   *Answered (Loren):* yes: the Tavern is a place to level up, refit, restock supplies, mend or upgrade equipment.
   **Follow-up 2a:** whose Tavern is it, and who acts there? *Proposed:* each world has its Tavern (a character lives
   in one world, M28), drawing on that world's catalogue and its prices; a player acts there alone, within the rules
   (levelling by their profession's ranks, buying at an item's value, mending at a cost), and the world's GM can see
   and undo what was done. Each action is an event in the character's history (question 1).
   *Answered (Loren):* agreed.

3. **The graph and PostgreSQL** (M64, Q6a). The model needs one decision before G0d works out the rest: is LevelGraph
   the **record** for links (the only place a link lives, PostgreSQL holding the artifacts themselves), or an **index**
   built from links recorded in PostgreSQL and the events, rebuilt whenever needed? *Proposed:* the record for
   authored links (world and campaign) and an index for run links made by events (since the event store is the run's
   only record, M50). I'd like your intent here, since you chose LevelGraph.
   *Answered (Loren, decision):* neither: LevelGraph runs on LevelDB, not in PostgreSQL. Links are a table in
   PostgreSQL, the record for authored links and a projection of events for a run's (section 13).

4. **Objectives** (M48) weren't part of the discovery review. *Proposed:* keep them as G3 describes for now (with
   no-code conditions, 32), and give them the same statement-by-statement review as discoveries before F5.
   *Answered (Loren):* agreed.

5. **"Contradicts" and "reinforces" between discoveries** (G1, M49): today's links. With veracity on assertions, are
   they still wanted? *Proposed:* keep them as graph links, GM-only, as a GM's aid to keep the story consistent.
   *Answered (Loren):* they definitely stay.

6. **Attaching a discovery to an artifact** (D12, plan F5: an item, a lever, a door, a shopkeeper, a well). Your
   statements covered placement (DR9) and creatures (DR10); an artifact that moves (an item carried off) wasn't
   asked. *Proposed:* a discovery can be attached to any artifact and moves with it; examining or interacting with
   the artifact is a reveal path (proximity measured from wherever it is).
   *Answered (Loren):* agreed.

7. **Spectators** (M4, r:36). *Proposed:* the run's GM admits a spectator to a run; a spectator sees what the players
   can see together (the shared map, what's been revealed to the party), never a GM-only facet or one character's
   private knowledge or journal, and can't act.
   *Answered (Loren):* confirmed.
8. **A removed player's characters** (A3, M28, r:47). Removing a player keeps their characters, so a character has a
   world even with no player. *Proposed:* a character with no player stays in its world under the world's GM. In a
   run, the GM plays it like an absent player's character (E2) or writes it out of the story; out of a run it waits in
   the Tavern, playerless, until the GM gives it to another player or retires it (shown like a fallen character, M29).
   Its journal and history stay with it.
   *Answered (Loren):* agreed.

9. **When to build the merge-conflicts view** (M10a, r:199). *Proposed:* the model and the rebase's record carry
   conflicts and the GM's choices from the start (G0c, G0d), and rebasing first ships with the default (downstream
   wins) plus a list of what conflicted; the view for choosing per conflict is built with change requests (38), which
   need the same comparison.
   *Answered (Loren):* agreed; resolving merge conflicts can come later.

10. **Surviving GM characters** (M28, r:369: keep the idea, sweep the corners). A character the GM placed persists in
   the run until it dies or is removed. The corners, each with a proposal:
   - *Where it is when it's not on a map:* the run keeps a **roster** of its characters who are alive but have no
     token (fled out of sight, carried off, waiting). The GM sees the roster and can place any of them again, anywhere,
     as they are (staging, M32).
   - *Fleeing:* a character that leaves the mapped area, or that the GM takes off, loses its token and goes on the
     roster; nothing else changes.
   - *A rebase:* a character made from a placement stays the run's own once made: a rebase that changes or removes
     the placement doesn't touch it (the run wins, M10), and shows as a conflict if the placement changed (M10a).
   - *Clutter:* after a big fight the GM can selectively dismiss **surviving** characters from the roster, any
     number at once (removed, not dead); dead characters are already gone and never on the roster (M29); the events
     keep both stories.
   - *Beyond the run:* a run's character never leaves its run; one worth keeping (a recurring villain) goes to the
     campaign by change request (J1, deferred).
   - *Players' knowledge:* players know a survivor only by what they've seen and learned of it (M17); a returning
     goblin is recognized only if they knew it.
   *Answered (Loren):* approved, with dismissal selective (the GM picks which characters to dismiss).
11. **Visibility of saves the rules ask for** (M57): a hazard's or an effect's save isn't submitted by the GM, so no
   one chose its visibility. *Proposed:* a default per world (GM and player), which the GM can change per hazard or
   effect where it's defined.
   *Answered (Loren):* that would flood the GM with dice. The player sees the dice and the result; the GM sees only
   the result and acts on it (M57).
