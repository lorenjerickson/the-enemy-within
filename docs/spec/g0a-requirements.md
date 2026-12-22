# G0a. The requirements base

Part of G0 ([greenfield-plan.md](../greenfield-plan.md)). What the domain model must carry: every capability the app
has today, every item waiting in Tiers 2–4, and the questions they raise. G0b (the model) is checked against this
list: each capability must have a place in it.

**How it was gathered (2026-12-08):** the 558 test titles (`apps/web/tests`, the packages' tests and the services'
contracts), the 200 server actions (everything a person can do today), the game rules in
[working-agreement.md](../working-agreement.md), the design docs (hazards, areas, encounters), the backlog's
write-ups and the scenario catalogue ([greenfield-scenarios.md](../greenfield-scenarios.md)). The raw lists are in
[g0a-evidence.md](g0a-evidence.md).

**Reading it:** each capability has an ID (A1, B3…) for G0b to point at. In brackets, where it comes from: a test
file (`t:`), a server action (`a:`), a working-agreement rule (`wa:`), a design doc (`hz:` hazards, `ar:` areas,
`en:` encounters), a backlog item (`b:`), a scenario (`s:`) or Loren's review of this document (`r:`, with the comment's place). A capability is what must be possible, not how
today's code does it.

## A. People, access and the tenancy

- **A1. Users** with any set of roles (player, gm, admin, system designer; spectator later), each granted, none implied by another; (system designer added 2026-12-21, Loren: "system designer is a role"; who grants it is to be settled in docs/use-cases.md)
  first start makes the admin GM, once. [t:users, wa:Phase 5b]
- **A2. Sign-in without passwords** (Auth0): a person gives their email address and signs in with the one-time code
  sent to it; a returning person stays signed in while their saved credential is valid, or until they sign out. The
  app holds no passwords. [r:A3, t:users]
- **A3. Inviting a player:** the GM creates the invitation on the server first, naming the person (by the email
  address they'll sign in with) and the roles they'll have; then shares the server's link by any channel (a text,
  Discord). The invitation makes the account, with that address and those roles; the person's first sign-in
  with that address uses it. The user list is invite-only: a sign-in with an address that has no account is
  rejected. Removing a player keeps the characters they played, with no
  player. [r:A3, r:J7, a:removePlayer]
- **A4. Granting roles** (superseded for GM and system designer, Loren 2026-12-21: "the admin does when inviting them to join the platform or afterwards"): a GM grants gm and player; only an admin revokes gm (never their own). Admins grant and
  revoke admin, with no upper limit and never fewer than one; two or more are recommended for redundancy, so while
  there's only one, the app suggests naming a second. Admin rights cover what lies outside
  worlds, campaigns and runs (system configuration, users and roles); inside another GM's campaign an admin is a
  player and nothing more. [t:access, r:A4]
- **A5. Access:** a GM authors only their own worlds and runs campaigns only in them, and sees only their own work as
  GM; anyone plays where their character is. A GM has GM rights only over what they made as a GM (worlds, campaigns,
  items, creatures and the rest); playing a character in another GM's campaign, they're a player and nothing more.
  [t:access, r:A5]
- **A6. Worlds, campaigns, runs:** a GM starts a world alone; a campaign in a world; runs of a campaign; the
  dashboard lists a GM's worlds, campaigns and runs and a player's characters, the last opened first. [a:newWorld,
  t:worlds, catalogueWorlds]
- **A7. Versions and pins:** a world and a campaign publish versions explicitly; a campaign is built on a world
  version, a run plays a campaign version; updating a pin is all or nothing and the run's own state wins; a campaign
  adds, never changes the world's. [t:worldVersions, campaignVersions, mapVersions, storyVersions, s:1–7]
- **A8. The scope a page works in is always explicit** (the world, campaign or run in its address), checked on every
  call; the GM always sees which level they're editing. [t:runScope, s:18, WA scope bar]
- **A9. Moving a campaign to another server:** a GM exports the latest version of one of their campaigns, together
  with the world version it's pinned to and the media both use, to a file, and imports it on another server. The
  common case: the GM authors on a personal computer and moves the result to a public server for play. Importing
  adds to what the target already holds instead of replacing it; when the same campaign or world is already there,
  the import adds the new versions to it rather than making a copy. It refuses an incompatible format before anything
  changes. Runs, their events and accounts are not exported. [r:J2]
  *Today* the "campaign export" holds every table but the session ones (every world with its versions, campaign, run,
  account and uploaded image) and importing replaces everything on the target server. The new app does not keep
  that behaviour. [t:archive, a:campaignArchive, wa:Hosting]
- **A10. Artwork generation** for items, creatures and characters from their name and description. [a:generateArtwork]

## B. The catalogue (definitions; a world's, with a campaign's additions)

- **B1. Items:** type, weight, value, rarity (to become rarity and quality, b:25), durability, defense dice
  (armour), damage and attack dice (weapons), effective range, hands (0/1/2), slots it fits, max stack, capacity and
  slots (containers), artwork; what it grants while equipped (effects) and its actions. [contract catalog, t:items]
- **B2. Creatures:** type, height, attributes, health dice, speeds per kind of movement (each a value, distance unit
  and time unit), equipment, artwork (portrait, overhead and side-on tokens), effects it always has, its actions.
  [contract catalog, wa:Speeds]
- **B3. Effects:** a name, rules written as handbook sentences compiled to what the engine runs (modifiers,
  triggers, auras, restrictions, senses, extras…), and a lifecycle: instant, so many rounds or clock time, while
  equipped (items), always (creatures), permanent; saves to resist and shake off, what else ends it, putting it on
  again (refresh, ignore, stack to a limit); concentration. Built-ins with fixed rules. A rule the engine can't run
  is refused. [t:effectGrammar, effects, seededEffects, effectWizard, wa:Effects]
- **B4. Copies of effects in each use,** tunable in place (name, rounds, save DCs, numbers in its rules; never which
  save, damage types, kind of rule); catalogue edits never reach existing uses. [t:effectCopies, effectCopy, wa:W]
- **B5. Actions,** granted by an item, a creature or a rank: kind (action, bonus, free, reaction), time cost,
  range, who it can be used on and a targeting expression (one, exactly N, up to N, all; of creatures, friendlies,
  enemies; in range or in its area), attack and damage, an area (circle, cone, line; on a spot, on the user; stays on
  the map as a hazard), a save against its damage, effects on the user and on the target; edited as an interview,
  read as a card. [t:actionWizard, actionSentence, wa:Targeting, Round actions]
- **B6. Professions and ranks:** a profession is a progression of ranks (starting ranks, advancements, moving and
  deleting ranks keeping the chain); a rank's modifiers, starting items and actions; a character holds every rank
  before theirs. [t:professions, contract catalog, wa:Professions]
- **B7. The scripts library:** named scripts (unique, case aside), callable from any script with `run('name')`.
  [t:scriptLibrary, wa:Scripts library]
- **B8. The media library:** images (portraits, tokens, backgrounds, map images, tiles) and audio (ambient clips).
  [a:uploadTileAsset, uploadAudioAsset]

## C. Characters

- **C1. A character is an instance of a creature** with its own values over its template; any template property can
  be overridden by the character (Loren, G0b review r:331; today only a fixed list can be, the rest shown, not edited). [s:8–11, t:campaignCharacters]
- **C2. Whose:** a campaign's (the GM's named characters, with a copy per run), a player's (travels between runs and
  the Tavern), or one made in a run. [s:12–15, t:playerCharacters]
- **C3. A player creates their character** from Human, starting at a profession's starting rank, and plays it.
  [a:createPlayerCharacter]
- **C4. Health:** the maximum rolled once from the hit dice, then kept; current and temporary; whole numbers, never a
  negative maximum; damage takes temporary first; the GM sets or restores it. [t:characters, rules]
- **C5. Inventory:** containers each with their own contents (kept with the container), stacks to the item's max,
  stowing and equipping (two-handed empties both hands), moving between containers, refusing what doesn't fit; the
  GM adds from the catalogue or takes out. [t:inventory, a:changeCarried, wa:Inventory]
- **C6. The party,** a player's characters, who holds a rank; tags scripts put on characters; strain on attributes
  (short and long rests drain it). [contract characters, a:takeRest]
- **C7. The journal:** an entry per discovery or objective learned, as written when learned, newest first, with the
  player's own notes (the GM may edit them); it travels with the character. [contract journal, a:saveNotes, s:13]
- **C8. Sheets:** a character's and a creature token's (name, health, what they wear and carry). [t:sheet]

## D. Maps (definitions) and their state in a run

- **D1. Locations** in a hierarchy (a parent can't be itself or inside it); each has levels (added above or below,
  renamed, removed; renaming: Loren, G0b review). [t:maps, contract maps]
- **D2. A level's look and settings:** background, map image with its perspective (overhead, portrait or scenic),
  template colours, illumination, portrait (side-on) maps with a figure height, hidden layers, walls hidden on the
  GM's view. No map has a grid: overhead and portrait maps are gridless, distances in feet; a scenic map is a picture
  with nothing to measure. [a:submitBackground…, r:D2]
- **D3. Structures:** walls, doors (open, locked, a lock DC), windows, level links (an area leading to another level,
  both ways, arriving on the link back); lines whose ends move, snap and break. [t:structures, wallSnap, levelLinks]
- **D4. Tiles** from the media library, placed and sized freely on the map (no grid cells to snap to). [a:placeTile,
  r:D2]
- **D5. Lights** (kinds, radius, angle, spread, flicker) switched on and off; **map effects** (rain, snow, wind,
  fog, clouds, fire, electricity…) with intensity, over an area or the whole map; fire burns and fog cuts sight.
  [contract mapThings, t:fogSight, areasOutOfCombat]
- **D6. Sounds:** ambient playlists of clips (modes) shared with every player on the level; positional sounds,
  loudest at their centre, with reach, loop and volume. [t:sharedAmbient, nearbySounds]
- **D7. Notes** (the GM's) and **controls** (map buttons that run a script). [contract mapThings]
- **D8. Placements:** where creatures and the campaign's characters start on a level; every run's tokens start from
  them. [t:runTokens, s:22–23]
- **D9. Map triggers:** a zone (circle, rectangle, tripwire) or an interactable thing (a lever, an object), firing on
  coming in, starting or ending a round in it, ending a move in it, or on an Interact; for whom, how often (re-arm);
  hidden until found (Search) or set off, or always shown, or never; outcomes in order: doors, lights, map effects,
  a discovery, a hazard set off or switched, stop them, a script. [t:mapTriggers, mapTriggerFire, interactables]
- **D10. Hazards** (one tool for traps and areas): shape; always active or dormant until set off (by someone, a
  trigger, a script condition); active for an instant, rounds, or until switched off; whom it catches and when
  (comes in, starts or ends a round, stays in, leaves); who it's for; how often (once: spent); stops the mover;
  visible always, once set off or found, or never; look and sound (heard while hidden, optionally); damage and its
  save; effects; lingering harm (build-up, decay); flammable; traits (Frozen, Impassable, Deep, obscures sight);
  presets; edited as an interview. [hz, t:hazardSpring, hazardTraits, hazardConditions, scriptHazards]
- **D11. Interactions between hazards:** fire lights the flammable; cold freezes deep water; fire thaws ice.
  [t:areas, hazardTraits]
- **D12. A discovery can belong to anything the players interact with** (an item, a lever, a door, a person, a
  well, a location, a trigger, a spot); undiscovered it's a secret. [b:43, s:65–66]
- **D13. Where the party starts** on the world's maps; the GM places a new character there. [a:setPartyStart,
  placeInStartArea]
- **D14. Every one of D3–D13's changeable parts has a starting value (the definition) and a run's own value
  (play).** [t:runState, s:27]

## E. Play outside encounters

- **E1. Sessions:** the GM opens one (at the run's game time), players join from their home page (presence checked
  in), the GM adds an absent player to play for them or keeps someone out, begins play, ends it (a summary of what
  changed); a log of the session at game time. [t:gameSessions, contract gameSessions, wa:Sessions]
- **E2. Acting as:** the GM acts as any token: a creature (plays it), an absent player's character (plays as that
  player), a present player's (watches, can't act); real players see only their own view. [t:actor, a:actAs, playAs]
- **E3. Free movement:** a player walks to anywhere they've seen by the shortest route, step by step; hazards,
  triggers, script triggers and level links can cut it short; every map on the level plays the walk in real time at
  the walker's speed (Run: running speed). [a:freeMove, wa:Movement, t:walkHold]
- **E4. Standing orders:** follow, pursue or evade someone they can see, moving alongside at their own speed;
  chains of followers; cleared when an encounter starts. [t:standing, a:setStanding]
- **E5. Level links:** coming onto one asks "Go to …?"; taking it leaves the old level's encounter. [t:levelLinks]
- **E6. Sight:** fog of war (what each character has seen, per level), light and illumination, darkvision,
  blindness, invisibility, fog and smoke; the GM sees everything. [t:fogSight, effects, wa:Hide]
- **E7. Hide and Search:** hiding (blind spots from the enemies they can see; Stealth, with disadvantage if they had
  to move; revealed by acting, by an enemy next to them, by moving into view, by a Search); Search finds secrets,
  hidden hazards and triggers, and hidden enemies within 10 ft. [t:hide, wa:Hide, Round actions]
- **E8. Interact, Use, Assist, pick a lock:** doors and interactable things within reach; an item's action at once
  (healing, effects, a consumable used up); help giving advantage on someone's next roll; picking a locked door
  (sleight of hand vs its DC). [a:interactDoor…, t:use, assist]
- **E9. Rolls:** every save or check for a player's character is a roll request the player rolls (3D dice), queued
  (first asked first; the same asked again keeps its place), validated and settled by what it's for; one d20 per
  interaction; the GM can roll for an absent or slow player. [t:rollQueue, wa:Saves, In-session UI]
- **E10. Game time:** advanced by the GM, by rounds (6 s), by walks, by rests (an hour or eight); timers and ON
  triggers fire as it passes; lingering harm and effects tick with it. [t:calendar, exposureOverTime, scripts]
- **E11. Pings** (a spot shown to everyone for a few seconds) and **map effects played by scripts** at a shared
  start time. [t:mapThings, wa:Visual effects]
- **E12. Improvise:** a player asks (a line of intent); the GM settles how it plays out (narrative, a script, a map
  change, an effect, an area to place), its cost, time, a check and a failure outcome; the player places a template;
  a plain miss lands where the GM places it, a natural 1 goes astray. [t:improvise, wa:Improvise]
- **E13. GM tools in play:** load any level, set a token's health, put a catalogue effect on or take one off, set
  allegiance, hide or reveal a token, look at any sheet, clear a lasting area, run console scripts (with
  questions), advance time, rests. [a:gmActions, sessions/actions]

## F. Encounters and rounds

- **F1. An encounter on a level:** initiative (players roll theirs, the GM's creatures roll at once, the GM can
  roll for anyone waiting), a turn order used only for ties; ending it. [a:rollInitiative, en]
- **F2. Simultaneous planning:** a 6-second timeline per token; one action, one bonus action, one reaction; moves
  graded by the second; steps end to end; everything must fit 6 s; a planned move's end dragged; reactions declared
  first; the GM plans creatures with the same rules; ready, rolling, planning shown to all. [t:roundPlan,
  moveStepEnd, en]
- **F3. Step kinds:** move, Dash (running speed, takes the action), chases (pursue, evade, follow; 1-second slices;
  the rest of the round), Wait, attack, abilities, Use, Refit (2 s bonus action), Interact (1 s), Hide, Search,
  Assist, Dodge, improvisations. [t:chaseSlices, dash, wait, refitPut, interact, en]
- **F4. Plan dice:** a player rolls their plan's dice before Ready (to-hit d20s thrown twice so advantage can pick);
  the last player still planning has a 30-second countdown shared by every screen. [wa:Round actions, t:planClock]
- **F5. Resolution, second by second:** each token's step, conflicts in initiative order, then the result;
  interrupts (hit while an action is under way); invalid steps do nothing; incapacitation ends a plan; the same
  seed resolves the same way. [t:attacks, movement, en]
- **F6. Combat rules:** to hit vs defense (10 + agility + armour), damage from the main hand and might, criticals
  and fumbles, resistance, vulnerability, immunity, advantage and disadvantage, unseen attackers, darkness;
  profession modifiers; effects on tokens counting. [t:combat, rules, attacks]
- **F7. Movement in rounds:** routes round walls, someone in the way stops a move short (no time lost), bodies
  stepped over, two left in one spot stops the round for the GM's call (or a roll-off), effects that stop movement;
  distances in feet on gridless maps. [t:movement, a:decideContest, rollOffContest]
- **F8. Effects in rounds:** damage over time, rounds counting down, saves to end them, permanent ones, concentration,
  shaking off, auras (not through walls), triggers ("when hit", "when you hit", "would hit", once a round),
  reactions (Dodge from its second, Shield-style), invisibility ending on attack. [t:effects, reactions]
- **F9. Hazards and triggers in rounds:** springing the second they're crossed; triggers noted then and applied after
  the round (walls and lights don't change mid-round); "stop them" at once; areas from actions; lingering harm.
  [t:traps, triggers, areas]
- **F10. A round waits** for a player's save or roll-off, then is worked out again with it (and the same answer on
  every re-run). [t:areas, traps, assist]
- **F11. Playback:** everyone watches the resolved round a second at a time from a shared start; players can't plan
  during it; the GM scrubs the last round; level link prompts wait until the replay shows them reaching it.
  [en, R7, R13]
- **F12. Stories:** each player's own account in second person, no numbers (wounds by share of health), nothing
  about anyone they didn't deal with; the GM's log and recap with every number. [t:story, R15, R18]

## G. The story

- **G1. Discoveries:** title and text, a kind (truth, rumour, belief: the GM's knowledge), what it's found with, how
  it's found (a check and DC), a script run once when found, the objective it assigns; contradicts and reinforces
  links between discoveries. [contract story, t:story]
- **G2. Revealing a discovery:** journals written at the game time for those who learned it, found once, its
  objective made known, its script run. [t:story]
- **G3. Objectives:** whom they're for (characters, or the whole party), conditions (scripts), deadlines and later
  penalties, reward discovery and script, penalty script, status (open, succeeded, failed), revealed and details
  revealed; the GM checks and settles them. [contract story, a:checkObjective, settleObjective]

## H. Scripts

- **H1. The language:** properties by name or index, arithmetic and precedence, health rules, `.each`, IF / ELSE,
  WITH, tags, collections, `game.vars`, comments; only what's exposed is reachable; errors with line numbers;
  checked without running; formatting. [t:script, scriptFormat]
- **H2. What scripts reach:** characters, tokens, the current location's hazards (switch, who's inside, activate),
  doors, lights, map effects (`fx()`), game time, timers, discoveries and objectives; a failing script saves
  nothing; its last value returned. [t:scripts, scriptHazards]
- **H3. Asking the GM:** `select()` and `ask()` pause a script for the GM's answer and replay the answers.
  [t:script, scripts]
- **H4. ON triggers and timers:** a condition watched until it becomes true, firing once; a timer firing as game time
  passes; a failed trigger stops and says why. [t:scripts, contract scriptState]

## I. Waiting items (Tiers 2–4): what each asks of the model

| Item | What the model must allow |
|---|---|
| 25 Rarity and quality | Two independent item fields with their own scales; rules that read either. |
| 26 Relationships | Directed relationships between any two individuals (not returned), defaults from factions and the GM's stances between them; replaces three fixed sides. |
| 27 One presence | An individual exists in one place; other tokens are placeholders until a level is staged; staging moves presences. |
| 28 Backgrounds | A further source of capabilities beside kind, profession and equipment, with its own editor. |
| 32 No-code conditions | Objective conditions as structured data, alongside scripts. |
| 38 Editing mid-session | Authoring while a run plays, without leaving the session. Changes made in a run reach the campaign or world through a GM's change request, like a merge request (J1). **Deferred until after the new backend.** |
| 42 Grants | A discovery (or anything) grants items to take, effects and other things. |
| 43 Secrets as discoveries | D12. |
| 44 Simpler inventory | Not designed; the model shouldn't fix today's three places for moving gear. |
| 50 Several encounters on a level | Encounter membership is per individual, not per level. |
| M Item damage | Durability and materials; exposed (equipped) versus protected (packed). |
| O, 30, 31 | Presentation; the events must carry what a look needs (damage types, areas, strokes). |
| P2-D13, P2-D14 | Durations in months and years; "while in use" as an activation. |
| S Reactions that watch others | Triggers on another individual within a range. |
| Y Roll visibility | Who sees a roll (everyone, GM only, GM and player, player only), part of the roll's record. |
| 48 | A walk reveals the map step by step as it's walked, never its destination first. |
| 13, P2-D6, D7, D9, D10, D11 | Fixes and tests; no model change expected (checked again in G0d). |

## J. Questions for Loren (raised by this inventory)

1. **Editing mid-session (38) and pins.** *Answered (Loren, 2026-12-09):* world, campaign and run relate like forks
   of a git repository: a campaign forks a world's version, a run forks a campaign's version (a fork is a child scope
   pinned to a version of its parent; a rebase syncs upstream changes down). A change the GM
   makes in a run stays in the run; to carry it back, the GM proposes it to the campaign or the world as a change
   request, like a merge request, which is reviewed and accepted there. The pin stays the rule. **Deferred** until
   after the new backend and the other greenfield work; G0b only has to leave room for it (a run's changes must be
   identifiable against the version it forked). [r:J1]
2. **Export and import (A9) in the new app.** *Answered (Loren, 2026-12-09):* the GM must be able to move data from
   one server to another, mostly from a personal computer where they author to a public server for play. Scope: only
   the latest version of a campaign, with its pinned world version. Confirmed (Loren): the import adds to
   the target rather than replacing it, a campaign or world already there gets the new versions, and runs and
   accounts stay behind (players are invited on the target, A3). [r:J2]
3. **Artwork generation (A10):** *Answered (Loren, 2026-12-09):* kept as is, with OpenAI called from the server. [r:J3]
4. **A dead character, and a campaign that ends (s:77):** *Answered (Loren, 2026-12-09):* a character who dies is
   gone: it can't be played again or return to play from the Tavern, but it may be memorialized (shown as fallen) in the
   Tavern and on its player's dashboard, and the run's events still record its story. A campaign that ends, whether completed or terminated before it's completed, sends its living characters back to
   the Tavern with their current state intact. [r:J4]
5. **The GM's knowledge:** *Answered (Loren, 2026-12-09):* broadly, most things should support the split between
   what the GM knows and what the players know or can learn (by a skill roll, for example), settled case by case. The
   model treats knowledge as layered on anything that can be known, not as a flag on a few fields. Discoveries need a
   thorough design review: the current definition (G1, D12) is too narrow (backlog item 54). [r:J5]
6. **The player character sheet:** *Answered (Loren, 2026-12-09):* a player can open their character's sheet at any
   time: in a session, in a run, and outside any run, session or campaign. Since a character spans runs, the sheet
   shows the same information outside a campaign or run as inside one. For the model: a character's state belongs to
   the character, not to a run; a run changes it through events, and the character's current state must be readable
   wherever the character is (in a run, in the Tavern). The sheet's full contents are still Loren's to specify. [r:J6]
7. **A new account's roles (A1, A3):** *Answered (Loren, 2026-12-09):* the GM sets the roles when extending the
   invitation, on the server, before it's sent or accepted; a first sign-in gets exactly those roles. Confirmed
   (Loren): the invitation is tied to the invitee's email address (the one-time code proves it). The user list is
   invite-only: a sign-in with an email address that has no account is rejected. [r:J7]
