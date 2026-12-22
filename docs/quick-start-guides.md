# Quick-start guides

Accepted by Loren "for now", 2026-12-21 ("this works for now"); the three questions below are carried forward. Draft 1, 2026-12-21 (BACKLOG item W, step 3). Built on the approved [use-cases.md](use-cases.md) (Loren, 2026-12-21: "use cases are approved"), [personas.md](personas.md) and [design-principles.md](design-principles.md) ("R" numbers are its rules). The design reset: "Every use case with more than one step has a visible, navigable quick-start guide."

## How every guide works

**Two forms, by where the work happens:**
- **A journey guide** crosses several views (single responsibility, R2: a new responsibility opens a new view). It's for system design, prep and after the session: work with time and depth. It lives in the right drawer of the view it's in (Loren, 2026-12-21: "the left/right drawer guidance I gave earlier was for in-game, for designer/GM work you could put the quickstart guide in the right drawer"), open beside the work, and stays there as the persona moves from view to view.
- **In a session, the guide is a tab in the right drawer** (Loren, 2026-12-21: "the right drawer can be tabbed, showing both the planning interface and first-time user guide"). In a session the left drawer is the selected character's context or the GM panel, and the right drawer is the planning interface (R9); with a guide in play, the right drawer has two tabs, planning and the guide, and the map is never covered. For a task of two to four steps (asking for a roll, improvising, awarding advancement) the guide tab holds just that task's steps (a step strip), and closes itself when the task is done.
- **Which tab is shown first** (R1, anticipate the most important task): when the persona can act or something is asked of them, planning comes first, since that's what the table is waiting on; when a guide step is waiting and nothing else is, the guide tab comes first. A waiting step never switches tabs while the persona is in the middle of something; it marks the guide tab instead, and switches when they're done.

**What every guide has:**
- **A title in the persona's words** (R17: domain words only, no assumed mechanics).
- **When it appears:** what the platform sees that makes this the most important task now (R1, "the UI anticipates the most important task"). A guide is offered, never forced; it opens on the first step not yet done.
- **Its steps**, each naming its use case, the view it happens in, what's on screen, and how the guide knows the step is done. Done is read from the platform's state (a world exists, a discovery has a grant), never from a checkbox, so work done outside the guide counts too.
- **Navigation:** every step is listed and can be opened at any time (jump); optional steps are marked and can be skipped; leaving keeps the guide's place, remembered per user (R13), and the guide is offered again where it was left (GP13: "open the app on where I left off").

**Rules every guide keeps:**
- It shows only its own steps and the context they need (R16); it never lists everything the persona could do.
- A step that needs something not there yet links straight to making it, and returns to the step (no set-up chains: B2, M4).
- Finishing a guide lands the persona in what they made, or on the next most important task (M1).
- Players never see GM or design guides (R6); admin guides never appear in prep or play.

## The spine: from nothing to your first session

**Who:** the GM, from the first sign-in, with the admin and the players at the points where they're needed.
**When it appears:** a GM with no world, or a campaign with no session yet played.
**Done when:** the campaign's first session has been started with players in it.

| Step | Use case | View | On screen | Done when |
|---|---|---|---|---|
| 0. The table is on the platform | AD1, PF0 | (the admin's, outside the GM's guide) | who's registered | the GM and the players have accounts |
| 1. A system to play | SD1 or SD15, or pick Turn of the Century | the system picker in new world | the shared systems, each with a line on what it is | the world names a system |
| 2. Build the world | GP1–GP6, GP22 (guide "Build a world") | world home | what the world has, and what's missing for a first campaign | the world has a location with a map, a character or creature placed on it, and its character creation |
| 3. Build the campaign | GP7, GP15, GP14 (guide "Build a campaign") | campaign home | the campaign's start place, cast and discoveries | the campaign has a start place, a cast and a discovery assigning an objective |
| 4. Seat the table | GP10, GP11 (guide "Seat the table") | the run's table | who's invited, joined or waiting; their characters | at least one invitation is sent, and each invitee has joined or has a character waiting |
| 5. Session zero | GR14, PW13 (guide "Session zero") | the session | what's agreed; the characters | session zero is ended with characters made |

Anything that would block the first session (GP9) shows as a warning on the step that needs it, with a link to fix it, never as a step of its own. Trying a location as the party will see it (GR1) is offered from any location or map.

## System designer

### Make a system of my own (SD1 or SD15, SD2, SD11, SD8, SD3, SD7, SD4, SD6)

**When it appears:** a system designer with no system, a system with kinds but no rules, or rules without examples.
**Done when:** the system has a character kind, its advancement, and at least one rule with a passing example. The whole system's overview (SD5) is a view, open at any time.

| Step | Use case | View | On screen | Done when |
|---|---|---|---|---|
| 1. Start from scratch, or from a game I know | SD1 or SD15 | new system | the shared systems to extend; what a copy brings | the system exists |
| 2. What my game is made of, starting with the character | SD2, SD11 | the domain model, opening on the character kind | the character's data; then the kinds, their data, how they relate, their events; the platform's own concepts and events | the character kind has data, and at least one kind of my own |
| 3. How characters advance | SD8 | advancement | what can advance, and how | the structure exists |
| 4. Write a rule | SD3, SD7 | the rule | the events it can react to; the values in scope; the rule in plain words; for an action, its requirements and the explanation players will see | a rule exists |
| 5. Prove it with an example | SD4, SD6 | the same rule | each example passing or failing, and why; once they pass, "Try it" (SD6) beside the rule, opening the system's sandbox (no world, campaign or players) | every rule has a passing example |

### Release a change to a system GMs use (SD9)

No journey: a notice in the view being changed (Loren, 2026-12-22: "Yes, update them to match"). **When it appears:** a designer opens a shared system that worlds use. **What it shows:** how many worlds use it (never their campaigns or sessions, which are the GMs'), with "Try it" (SD6) and "Release". **Done when:** the change is released as a new version with a line on what changed, and each GM using it is told; each GM chooses when their world takes it (now or next session).

## GM preparing

### Build a world (GP1, GP2, GP3, GP4, GP5, GP6, GP22)

**When it appears:** after creating a world (GP1 lands in it), and whenever the world has no location with a map.
**Done when:** the world has a location with a map, characters or creatures placed on it, and its character creation. Steps 5 and 6 are optional for a first campaign.

| Step | Use case | View | On screen | Done when |
|---|---|---|---|---|
| 1. Name it, on a system | GP1 | new world | the shared systems | the world exists |
| 2. A location and its map | GP2 | the location | the map filling the screen; upload or generate the image; its scale, measured as the space one token takes up | the location has a map |
| 3. Add illumination | GP3 | map editor, on the Lighting layer | the map's background; the lighting layer's tools (global illumination, light sources); the map as a token would see it | the map has lighting |
| 4. Who and what lives there | GP4 | the location's map | only the fields the system marks required for a stand-in | a character or creature is placed |
| 5. Its items | GP5 (optional) | the item | the item and its image (media purpose: item, R7) | an item exists |
| 6. Its history, lore and secrets | GP6 (optional) | where it's found (a location, a character, an item) | who can find it, and how | a discovery exists in the world |
| 7. How characters are made here | GP22 | character creation | the steps as a player will see them, on the system's character | the world has character creation |

### Build a campaign in it (GP7, GP15, GP14, GP16)

**When it appears:** a world with no campaign, or a campaign with no start place or no discoveries.
**Done when:** the campaign has a start place, a cast and at least one discovery assigning an objective.

| Step | Use case | View | On screen | Done when |
|---|---|---|---|---|
| 1. The premise and where it starts | GP7 | new campaign | the world's locations, or add one for this campaign | the campaign has a start place |
| 2. Its milestones | GP7 (optional) | campaign home | what each gives, in the system's advancement structure (SD8) | a milestone exists |
| 3. Cast it | GP15 | the cast | the world's characters; this campaign's roles | a character has a role |
| 4. What moves the story | GP14 | the discovery | where it's found; the objectives it assigns and what it grants; an objective's reward | a discovery with an objective grant |
| 5. Change the world for this story | GP16 (optional) | the location, character or item, in this campaign | what the world has; what this campaign changes | (optional) |

### Seat the table (GP10, GP11)

**When it appears:** a campaign whose run has no players.
**Done when:** at least one invitation is sent, and each invitee has joined or has a character waiting.

| Step | Use case | View | On screen | Done when |
|---|---|---|---|---|
| 1. Invite the players | GP10 | the run's table | the user roster; who's invited, joined or waiting | invitations sent |
| 2. Their characters | GP11 | the character | the world's character creation; who plays it, or a placeholder | each player has a character or a placeholder |

### Prepare for where the party is heading (GP17, GP18, GP14, GP2–GP6, GP9)

What a GM actually does between sessions (Loren, 2026-12-21, on the first draft: "this feels like testing, rather than what the GM would actually do"): see where the party is and what's pulling them, decide where they're likely to go, and get those scenes ready. Trying a location as the party will see it (GR1) is offered from any location or map, not as a step.

**When it appears:** at the end of "Wrap up tonight", and whenever the GM opens a campaign with a session to come.
**Done when:** a plan for the next session exists and what it needs is in place. Anything missing shows as a warning on the step that needs it (GP9), never as a step of its own.

| Step | Use case | View | On screen | Done when |
|---|---|---|---|---|
| 1. Where they are, and what's pulling them | GP17 | the campaign's story | what they've discovered; their open objectives; what they set in motion (GA5) | (a view) |
| 2. Where they're likely to go next | GP18 | session plan | likely scenes, the characters in them, my notes | a plan exists |
| 3. Get those scenes ready | GP2–GP6, GP14 | each scene's location, characters and discoveries | what each planned scene still needs (a map, a character placed, an encounter, a discovery) | every planned scene has what it needs |

## GM running a session

Every guide in a session is a tab in the right drawer, beside planning (see "Two forms"), never over the map.

| Strip | Use case | Steps | When it appears | Done when |
|---|---|---|---|---|
| Open tonight's session | GR15, GR1, GR4 | start; characters with no player present are offered as GM-played, and the GM confirms only if someone is absent | the GM opens a run with a session ready | the session is started and every character is played by someone |
| Set the scene | GR12 | where; reveal | the party moves to a location, or the GM selects one | the party sees it |
| Ask for a roll | GR3 | who; what (blind or seen by the player and me) | an action or rule calls for one, or the GM asks | each player has answered |
| Improvise | GR6 | what; where | the GM adds something not in the prep | it's on the map |
| Run the encounter | GR7, GR16, GR17 | start it; act for my side; end it with the aftermath | the GM starts it, or the system's rule for when one starts | the encounter is ended |
| Reward progress | GR9 | the milestone or objective; confirm | a milestone is reached or an objective completed | each character's award is given |

### Session zero (GR14, PW13)

A journey inside a session: it lives in the right drawer's guide tab, one step at a time, with the whole list one click away.

**When it appears:** a campaign's first session, before any other.
**Done when:** session zero is ended, with what's agreed kept with the campaign and every player's character made.

| Step | Use case | View | On screen | Done when |
|---|---|---|---|---|
| 1. What we agree: expectations, tone and boundaries | GR14, PW13 | session zero | what the campaign is; what's agreed, each player able to add | the GM marks it agreed (players can still add) |
| 2. Characters | GR14, PW13, PF2 | each player's character creation | the world's steps | every player has a character |
| 3. Ties between them | GR14, PW13 (optional) | the party | all the characters (the GM sees every one), and what ties each to another | (optional) |

## GM after the session

### Wrap up tonight (GA1, GA2, GP19, GA6, GA5, GA7, then "Prepare for where the party is heading")

**When it appears:** as soon as the GM ends a session.
**Done when:** the recap is shared and the world reflects what the party did; the next guide is offered.

| Step | Use case | View | On screen | Done when |
|---|---|---|---|---|
| 1. Set the record straight | GA2 (optional) | the outcome | what changes | (optional) |
| 2. My thoughts | GP19 (optional) | the note, beside tonight's session | the note | (optional) |
| 3. The recap | GA6, GA1 | the recap | the draft beside tonight's log; what's secret; each player's version | the recap is shared |
| 4. What they set in motion | GA5, GA7 | consequences | what the party did; this campaign's world | each change is applied or dismissed |
| 5. Next session | "Prepare for where the party is heading" | — | — | — |

## Player

Players have one journey guide, their first session, and step strips in a session.

### Your first session (PF0, PF1, PF2, PF3)

**When it appears:** from the admin's invitation, and from the GM's invitation to a run.
**Done when:** the player has acted, or answered something asked of them, in a session.

| Step | Use case | View | On screen | Done when |
|---|---|---|---|---|
| 1. Join the platform | PF0 | registration | who invited me, and to what | the account exists |
| 2. Join the run | PF1 | the invitation | what I'm joining, and with whom | the player is in the run |
| 3. My character | PF2 | character creation (the world's steps) | only what the world asks | the character is made, or one is waiting |
| 4. The table | PF3, PF4 | the session (the guide tab in the right drawer from here) | when I can act; what's asked of me | the first action taken or request answered |

| Strip | Use case | Steps | When it appears | Done when |
|---|---|---|---|---|
| Take an action | PW5 | choose; confirm | the player can act | the action is taken |
| Take my advancement | PW10 | choose; confirm | the GM awards it | applied |

## Use cases with one step or none

These need no guide; the view anticipates them instead (R1): SD5 (the system overview), GA1 (tonight's log, beside the recap), GR11 (ending the session offers "Wrap up tonight"), GP8, GP13, GP17 (as a view), GP19, GR2, GR4, GR5, GR8, GR10, GR13, GR18, GA5, PW1–PW4, PW6–PW9, PW11, PW12, PW14, PL1–PL3 (PL3's catch-up is shown on joining). AD1 and AD3 are the admin's, outside prep and play.

## Defaults on the three questions (open to Loren's revision)

1. **Two-step tasks at the table** keep a guide: a short step strip in the guide tab that closes itself when the task is done.
2. **Session zero's agreement** is done when the GM says so; players can still add to it afterwards.
3. **Defining the character** is the first step of defining the domain model: SD11 merged into the SD2 step (both ids kept).

## Review and what changed

Draft 1 was desk-reviewed by the UX Researcher and UX Architect roles. Changes made:
- Done-when made observable throughout: "(shown)" became "(opened)"; the spine's last row (not a step) removed; the spine's done-when matched to its guides; "Seat the table" no longer done with no invitations; the first session is done when the player acts or answers, not on a roll (some tables never roll).
- Fewer clicks: absent players' characters are offered as GM-played; ending the session is one step (no strip); SD9 is a notice, not a journey; GP17 is a view, not a step.
- "Get the next session ready" became "Prepare for where the party is heading": what a GM does (where the party is, where they're likely to go, getting those scenes ready), not checking and testing; readiness became warnings on the steps, and trying a location as the party sees it is offered from any location or map (Loren's comment).
- Steps that were checks or tests became what the persona does (Loren: "this feels like testing, rather than what the GM would actually do"): the spine's "Try it alone" and readiness became an offer and warnings; the designer's "Try it in play" sits beside a rule once its examples pass; the system overview and tonight's log are views, not steps.
- One responsibility per view: session zero's expectations and tone merged; the GM's view of every character moved to the party step.
- "a tap away" became "one click away" (no touch: mobile is off).
