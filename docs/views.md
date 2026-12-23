# Views

Approved by Loren, 2026-12-21 ("view map is approved"). Draft 1, 2026-12-21 (BACKLOG item W, step 4). This is the map of views that Figma will be reorganised around; Figma isn't touched yet. It builds on the accepted [quick-start-guides.md](quick-start-guides.md), the approved [use-cases.md](use-cases.md), [personas.md](personas.md) and [design-principles.md](design-principles.md) (R numbers are its rules).

## How to read this

Each view has one responsibility (the design reset: single responsibility). A sentence that needs "and" describes two views. For each view:
- **For:** the persona, and the use cases it serves.
- **Shows:** everything on screen the task needs, and nothing else (R16).
- **Anticipates:** the most important next task, and how it's offered (R1).
- **Arrive / leave:** every way in and out, with clicks counted from where the persona was. A transition that needs no decision is automatic (zero clicks).
- **Guide:** where the quick-start guide sits.
  - Outside a session, it's in the right drawer.
  - In a session, it's a tab in the right drawer beside planning (Loren, 2026-12-21: "the right drawer can be tabbed, showing both the planning interface and first-time user guide").
- **One click away:** what's reachable without leaving.

Rules for every view:
- The screen is 16:9 or wider, never a fixed-width well (R9).
- A map fills the screen.
- Players never see a GM or design view (R6).

## Start

### Home
- **Responsibility:** puts the persona back where they left off.
- **For:** every persona at sign-in (GP13, PL2).
- **Shows:** the last thing worked on, already open. When there's no last thing, it shows where to begin:
  - for a GM, the spine's first step;
  - for a designer, "Make a system of my own";
  - for a player, the run they were invited to.
- **Anticipates:** sign-in lands straight in the last view (0 clicks), so Home is a first-run state, seen only when there's nowhere to return to. Switching between worlds, campaigns, systems or runs is always the switcher (1 click), from every view.
- **Arrive / leave:** sign-in (automatic) → the last view.
- **One click away:** the persona's worlds, campaigns, systems or runs (a switcher, not a page).

## System designer

### New system
- **Responsibility:** starts a system, from scratch or from a shared one.
- **For:** designer (SD1, SD15).
- **Shows:** the shared systems, each with a line on what it is; what a copy brings; a name.
- **Anticipates:** creating the system lands in Domain model, on the character kind (0 clicks).
- **Arrive / leave:** Home or the switcher (1) → Domain model (automatic).
- **Guide:** "Make a system of my own", step 1.

### Domain model
- **Responsibility:** defines what the system's game is made of.
- **For:** designer (SD2, SD11).
- **Shows:**
  - the kinds, their data, how they relate, and the events that belong to each;
  - the platform's own concepts and events, marked as the platform's.
  - It opens first on the character kind.
- **Anticipates:**
  - a kind with no data opens on its data;
  - once the character kind has data and there's no advancement yet, it offers "How characters advance".
- **Arrive / leave:**
  - in: from New system (automatic), or from the guide (1);
  - out: to Advancement or Rule (1).
- **Guide:** step 2.
- **One click away:** System overview.

### Advancement
- **Responsibility:** defines how characters advance.
- **For:** designer (SD8).
- **Shows:** what can advance, and how; the structure that milestones and objectives award into (the campaign sets what they give).
- **Anticipates:** once the structure exists, it offers "Write a rule".
- **Arrive / leave:** the guide or Domain model (1) → Rule (1).
- **Guide:** step 3.

### Rule
- **Responsibility:** defines one rule.
- **For:** designer (SD3, SD7).
- **Shows:**
  - the events it can react to, and the values in scope;
  - the rule in plain words;
  - for an action, its requirements and the explanation players will see.
- **Anticipates:** once the rule is saved, it offers proving it in Rule examples.
- **Arrive / leave:**
  - in: from the guide; from Domain model, via an event (1); or from System overview, via a rule (1);
  - out: to Rule examples (1).
- **Guide:** step 4.
- **One click away:** the kind it reads from.

### Rule examples
- **Responsibility:** shows whether one rule behaves as intended.
- **For:** designer (SD4, SD6).
- **Shows:** each example passing or failing, and why; once they pass, "See it in a session".
- **Anticipates:** failing examples are shown first; with none, it opens on adding one.
- **Arrive / leave:**
  - in: from Rule (1), or from System overview's rules with no example (1);
  - out: back to Rule (1); "See it in a session" opens Session, alone (1).
- **Guide:** step 5.

### System overview
- **Responsibility:** shows the whole system at a glance.
- **For:** designer (SD5).
- **Shows:** the events and the rules reacting to them; rules with no example, marked.
- **Anticipates:** a rule with no example is listed first, and opening its Rule examples is 1 click.
- **Arrive / leave:** any system view (1) → Rule, Rule examples or Domain model (1).

**Changing a system in play (SD9)** is a notice on Domain model and Rule, not a view. It shows:
- which campaigns use the system, and their next sessions;
- where players are present, the GM's choice of "now or next session".

## GM preparing: the world

### New world
- **Responsibility:** starts a world on a system.
- **For:** GM (GP1).
- **Shows:** a name; the shared systems, each with a line on what it is.
- **Anticipates:** creating the world lands in Location, making the world's first one (0 clicks).
- **Arrive / leave:** Home or the switcher (1) → Location (automatic).
- **Guide:** spine step 1; "Build a world", step 1.

### World home
- **Responsibility:** shows what the world has, against what a first campaign needs.
- **For:** GM (GP1–GP6, GP22).
- **Shows:** its locations, characters and creatures, items, discoveries and character creation, each with a count and what's missing. It shows no full lists (R16).
- **Anticipates:** the first missing thing is the first thing on screen, 1 click to open.
- **Arrive / leave:**
  - in: from the switcher (1), or back from any world view (1);
  - out: to any world view (1).
- **Guide:** "Build a world" (spine step 2).

### Location
- **Responsibility:** shows one location as its map.
- **For:** GM (GP2, GP4, GP14, GP16, and prep's "Get those scenes ready").
- **Shows:**
  - the map filling the screen, and its scale: measured on the map as the space one token takes up, in the system's distance; no squares (Loren, 2026-12-21: "squares are irrelevant, scale is determined by taking a measurement on a map level that corresponds to the space a token should take up (5 ft)");
  - who and what is placed on it;
  - in a campaign, what this campaign changes, marked.
  - A location with no map opens on uploading or generating one.
- **Anticipates:**
  - with no map, making one;
  - a map with no lighting, "Add illumination";
  - nothing placed, placing a character or creature.
- **Arrive / leave:**
  - in: from World home, a scene in Session plan, or a discovery's "where it's found" (1);
  - out: to Map editor, or to a placed character or item (1).
- **Guide:** "Build a world", steps 2 and 4; prep step 3.
- **One click away:** "See it as the party will" (Session, alone, GR1).

### Map editor
- **Responsibility:** edits the map's layers over its background.
- **For:** GM (GP3).
- **Shows:** the map on its background layer (uploaded or generated; never a blank canvas); the layers, top first, each shown or hidden, as in the old app; the selected layer's tools only (R8); the map as a token would see it.
- **Anticipates:** it opens on the layer the task needs, named as the task: "Add illumination" opens the Lighting layer. Structure (walls and doors) is there when the map needs it, not first.
- **Arrive / leave:** Location (1) → back to Location (1, or automatic when done).
- **Guide:** "Build a world", step 3.

**Placing** a character or creature isn't a view. It happens on Location, asking only for the fields the system marks as required for a stand-in (GP4). Its details open in Character (1).

### Character (and creature)
- **Responsibility:** shows one character or creature.
- **For:** GM (GP4, GP11, GP15). A player sees their own (PW1).
- **Shows:**
  - what the system says a character is;
  - its image (media purpose: portrait or token, R7);
  - who plays it, or that the GM plays it;
  - its discoveries (a player sees only those their character has found).
- **Anticipates:** a stand-in opens on what the system requires, and nothing else.
- **Arrive / leave:** its token on Location, Cast, or the run's table (1) → back (1).

### Item
- **Responsibility:** shows one item.
- **For:** GM (GP5).
- **Shows:** the item, its image (media purpose: item), and where it is.
- **Arrive / leave:** World home's "New item", a location or a character (1) → back (1).
- **Guide:** "Build a world", step 5 (optional).

### Discovery
- **Responsibility:** defines one discovery.
- **For:** GM (GP6, GP14).
- **Shows:**
  - where it's found (a location, a character or an item), and who can find it;
  - its text, and its GM-only text;
  - its grants (an item, a modifier, knowledge, an assertion with its veracity, or an objective) and who receives each;
  - for an objective, its reward and penalty.
- **Anticipates:** a discovery with no grant opens on adding one. In a campaign, an objective grant is offered first.
- **Arrive / leave:**
  - in: from where it's found, or from Campaign home's discoveries (1);
  - out: to the objective it assigns (1, inline).
- **Guide:** "Build a world", step 6; "Build a campaign", step 4.

### Character creation
- **Responsibility:** defines how characters are made in this world.
- **For:** GM (GP22). The player uses the result (PF2, PW13).
- **Shows:** the steps as a player will see them, on the system's character kind.
- **Anticipates:** in a world without it, it opens with the system's character data as the first step.
- **Arrive / leave:** World home (1) → back (1).
- **Guide:** "Build a world", step 7.

## GM preparing: the campaign and the table

### New campaign
- **Responsibility:** starts a campaign in a world.
- **For:** GM (GP7).
- **Shows:** a premise; the world's locations, to choose the start place or add one for this campaign.
- **Anticipates:** creating the campaign lands in Campaign home (0 clicks).
- **Arrive / leave:** World home or the switcher (1) → Campaign home (automatic).
- **Guide:** "Build a campaign", step 1.

### Campaign home
- **Responsibility:** shows the campaign's story, from where it starts to where the party is now.
- **For:** GM (GP7, GP14, GP17).
- **Shows:**
  - before play: the start place, milestones, cast and discoveries, each with what's missing;
  - once played: where the party stopped, what they've discovered, their open objectives, the milestones reached, and what they set in motion (GA5).
- **Anticipates:**
  - before play, the first missing thing;
  - after a session, "Prepare for where the party is heading" opens on the story.
- **Arrive / leave:**
  - in: from the switcher (1), or at the end of "Wrap up tonight" (automatic);
  - out: to Cast, Discovery, Session plan or the run's table (1).
- **Guide:** "Build a campaign"; prep step 1.
- **One click away:** milestones (inline, each with what it gives in the system's advancement structure).

### Cast
- **Responsibility:** shows the world's characters (all available to this campaign) and the campaign's own, with where each is in this campaign; the GM moves one there for this campaign (Loren, 2026-12-23: "any character in a world is available to a campaign, regardless of their location"; no roles). Proposed: becomes the campaign's Characters view, without the name Cast.
- **For:** GM (GP15).
- **Shows:** the world's characters and the campaign's own; where each is in this campaign.
- **Arrive / leave:** Campaign home (1) → Character (1).
- **Guide:** "Build a campaign", step 3.

### The run's table
- **Responsibility:** shows who plays in this run.
- **For:** GM (GP10, GP11, and GR2's roster as prep sees it).
- **Shows:** the user roster to invite from; who's invited, joined or waiting; each player's character or placeholder.
- **Anticipates:**
  - with nobody invited, the roster is open;
  - for a joined player with no character, it offers making one.
- **Arrive / leave:** Campaign home (1) → Character (1).
- **Guide:** "Seat the table".

### Session plan
- **Responsibility:** plans the next session.
- **For:** GM (GP18).
- **Shows:**
  - likely scenes, each with its location and the characters in it;
  - for each scene, what it still needs (a map, a character placed, an encounter, a discovery), as warnings (GP9);
  - my notes;
  - the party's open objectives, alongside.
- **Anticipates:** it proposes scenes from the open objectives and where the discoveries lead, and the first scene with a warning opens in 1 click.
- **Arrive / leave:**
  - in: from Campaign home (1), or from the prep guide;
  - out: to a scene's Location or Discovery (1), and back (1).
- **Guide:** prep steps 2 and 3.

## In a session

The session is one view. Its responsibility stays the same (playing the session), so an encounter (where the system defines one), session zero and playing alone are its states, not separate views (R2).

### Session (GM)
- **Responsibility:** runs tonight's session.
- **For:** GM (GR1–GR18); designer, alone (SD6).
- **Shows:**
  - the map filling the screen;
  - the left drawer: the selected character's context or, with nothing selected, the GM panel;
  - the right drawer: planning, with the guide as a tab;
  - the roster with its badges (here, absent or GM-played, something asked of them, can act now) and nothing more (R16). Clicking a roster member shows their view in the left drawer; selecting nothing returns the GM panel.
- **Anticipates:**
  - which right-drawer tab comes first follows "Which tab is shown first" in quick-start-guides.md;
  - opening a run with a session ready shows the "Open tonight's session" strip;
  - when the system's rule starts an encounter, the system's order of play, if it defines one, appears in planning.
- **Arrive / leave:**
  - in: "Start session" on Campaign home or the run's table (1);
  - out: ending the session lands in Recap, with "Wrap up tonight" (automatic).
- **States:** alone (no players: GR1, SD6); session zero (GR14); an encounter, where the system defines one (GR7, GR16, GR17).
- **One click away:** a roster member's view; tonight's log (in the GM panel).

### Session (player)
- **Responsibility:** plays my character in tonight's session.
- **For:** player (PW1–PW14, PF3, PF4, PL1–PL3).
- **Shows:**
  - the map as my character sees it, filling the screen;
  - the left drawer: my character, with what my system says matters most first;
  - the right drawer: planning (when I can act, and what's asked of me), with the guide as a tab when one applies.
- **Anticipates:**
  - anything asked of me (a roll, a choice) comes first in planning, with a button for what the system asks (Roll, for a roll);
  - a late joiner sees what's asked of them first (the handover, PL1), then the catch-up (PL3) (coordinator's default, 2026-12-22, open to Loren's revision).
- **Arrive / leave:**
  - in: from Home, which opens the run (automatic), or from the GM's invitation (1);
  - out: once shared, the recap opens as Recap (player) in the run.

### Session zero
Session zero is a state of Session, not a view of its own:
- The left drawer first holds what's agreed: expectations, tone and boundaries. Each player can add to it, and the GM marks it agreed.
- It then holds each player's character creation. The GM sees every player's.
- The ties between the characters show on the roster.

## After the session

### Recap
- **Responsibility:** shares what happened tonight.
- **For:** GM (GA6, GA1, GA2, GP19). Each recap owner can revise their own version; players see the shared recap.
- **Shows:**
  - the draft from tonight's log, beside the log in the system's order of play;
  - what's secret (GM only; never in a player's recap);
  - each player's version;
  - my note on tonight (GP19).
- **Anticipates:** the session's end lands here (0 clicks) with the draft already written, and sharing it is 1 click.
- **Arrive / leave:** the end of Session (automatic) → Consequences (automatic on sharing, or 1).
- **Guide:** "Wrap up tonight", steps 1–3.
- **One click away:** an outcome in the log, to set the record straight (GA2, inline); Campaign home.

### Recap (player)
- **Responsibility:** shows a player tonight's shared recap.
- **For:** player (GA6's recap owners).
- **Shows:** the shared recap, and my own version to revise; never what's secret or another player's version (R6).
- **Arrive / leave:** the run, once the recap is shared (automatic) → back to the run (1).

### Consequences
- **Responsibility:** lets the world react to what the party did.
- **For:** GM (GA5, GA7).
- **Shows:** what the party did; each proposed change to this campaign's world, to apply or dismiss.
- **Anticipates:** each change is proposed, and applying it is 1 click.
- **Arrive / leave:** Recap (automatic) → Campaign home, with the prep guide open (automatic once none are left).
- **Guide:** "Wrap up tonight", step 4.

## Players joining

### Registration
- **Responsibility:** puts a new user on the platform.
- **For:** a player, GM or designer the admin has invited (PF0).
- **Shows:** who invited me, and to what; the account.
- **Arrive / leave:** the admin's invitation (1) → the run they were invited to, or Home (automatic).

### Invitation to a run
- **Responsibility:** joins a run.
- **For:** player (PF1).
- **Shows:** what I'm joining, and with whom; Join.
- **Anticipates:** joining lands in character creation for my character, or on my waiting character (automatic).
- **Arrive / leave:** the GM's invitation (1) → character creation (automatic).

**A player's character creation** is the world's Character creation as the player makes their character, asking only what the world asks (PF2). Finishing lands in the run (automatic).

## Admin

### Users
- **Responsibility:** manages who is on the platform, and their roles.
- **For:** admin (AD1, AD3).
- **Shows:** the users and their roles (player, GM, designer); Invite.
- Never appears in prep or play.

## Views shared across journeys

| View | Journeys | Personas |
|---|---|---|
| Location | Build a world; prep's "Get those scenes ready"; a campaign's changes (GP16) | GM |
| Discovery | Build a world (lore); Build a campaign (story); prep | GM |
| Character | Build a world; Seat the table; Cast; in play (the left drawer) | GM; player (their own) |
| Character creation | Build a world (defines it); session zero and joining (use it) | GM defines; player uses |
| Campaign home | Build a campaign; prep step 1; after "Wrap up tonight" | GM |
| Session | Trying alone (SD6, GR1); session zero; play | GM; player; designer (alone) |
| Recap, Recap (player) | "Wrap up tonight"; the next session, for players | GM writes; players read and revise their own |

**Views that serve two personas:** Character, Character creation and Session; the recap has a view for each. Each shows the other persona only what that persona may see (R6). A player never sees GM-only text, secrets or other characters' private data.

## Loren's answers (2026-12-21)

1. **Campaign home** is one view, with its Shows in two sections, set-up and progress: "one view".
2. **Session zero** is a state of Session: "a state".

## Review and what changed

Draft 1 was desk-reviewed by the UX Researcher and UX Architect roles. Changes made:
- One responsibility: Rule split into Rule and Rule examples; Discovery's responsibility no longer has an "and".
- Transitions: a roster member's view opens in the left drawer and returns to the GM panel; the player's recap is its own view (Recap (player)), so the session no longer ends in a GM view; Recap reaches Campaign home; Item has "New item"; Home is a first-run state and the switcher is reachable from every view.
- Disclosure: a player sees only the discoveries their character has found; what's secret is GM only.
- No assumed mechanics: order of play and encounters only where the system defines them; the player's button is what the system asks.
- Session also serves the designer, alone (SD6).
