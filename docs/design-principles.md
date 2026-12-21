# Design principles

From Loren, 2026-12-21 (BACKLOG item W). Every view for every persona ([personas.md](personas.md)) is designed and reviewed against this page. It wins over any earlier design guidance except Loren's own later words.

## The five principles (Loren's words)

- **modal:** relevant to the current platform context and role
- **contextual:** shows only information relevant to the current user journey
- **personalized:** provides an experience that uniquely complements the things that the current user and role would want to know or do
- **transparent:** the meaning and intent should be patently obvious
- **focused:** the most important function is front-and-center.

"Foundry, and all other systems, fail on every one of these points. Wanderlust will either be different, or it will not exist at all."

The goal behind them: "to produce contextually relevant, personalized views for every persona who participates in any capacity in this platform."

## Rules from what Foundry gets wrong

Each rule comes from Loren's account below and can be checked on a design.

1. **What the task needs is already on screen.** Foundry: whatever you want to do "is most likely going to require a view that is not on the screen at the moment", so you shuffle floating windows, "closing one just to have to re-open it later". Check: walk the journey; count every window opened, closed or moved. The target is none.
2. **Views follow intent, not the domain model.** Foundry's UI "is carved up along domain model lines rather than being focused on the user's intent". Check: each view's name and contents answer "what is this person trying to do?", not "which kind of record is this?".
3. **The numbers a person reaches for are where they look.** "where is my spell DC again?" Check: for each persona's top three tasks, every value needed to do them is visible in that view without a click.
4. **"Show me everything I can do" is answered in one place.** In Foundry (D&D 5e) the answer is "spread across three tabs"; the old app's planning view answered it. Check: everything the character can do is in one view; count the views needed to answer "what can I do?". The target is one.
5. **Homebrew is part of the system, not resolved by hand.** In Foundry, creating homebrew or extending a known system is "exquisitely painful", so the GM authors just enough "to know that a customization exists and then resolve it manually at the table". Check: in the play journey, a GM's homebrew addition takes effect (applied, prompted or rolled by the app) with no manual step by the GM.
6. **Nobody sees tools that aren't theirs.** Foundry shows players design tools: "Why should I be able to access the sequencer layer as a player?" Check: list every control in a player's (or spectator's) view; none is a GM or authoring tool.
7. **Media is found by what it's for.** Foundry's media "get scattered all over creation on the file system and it's impossible to find media that I uploaded for a certain purpose". Check: media is found from the thing it belongs to and by its purpose, never by a file path.
8. **One mode, only its tools.** "When a GM is authoring a map (more on this later), they should see ONLY tools that help them do that. The interface should be modal for whatever the current user context is." Check: every control in an authoring view serves that authoring task.
9. **The in-play map fills the screen.** The in-play map "is the players interface to the game during play", yet it was "confined to a fixed width well that took up less than 30% of my UWHD monitor". That was "the death knell". Check: the in-play map view uses the full width and height of the screen, ultrawide included, for players, the GM and spectators ("what the player, GM  and spectators need").
10. **No one-size-fits-all.** A one-size-fits-all UI "imposes an unnecessary cognitive burden on the user during normal play at the table". Check: where roles' needs differ, their views differ; no role sees a view shaped for another.

11. **Why it happened, and how it will happen, are on screen.** Loren, of what Wanderlust should do: "debate at the the table ends about why something happened, or how something should happen". Check: for any outcome (damage, a save, an effect), the view shows why: the rule, the roll and its sources; and before an action resolves, it shows how it will resolve.
12. **The platform does the bookkeeping.** Loren: "players shouldn't be robbed of roleplay opportunities by bookkeeping or other busy work (the impetus for creating a platform managed journal)". Check: walk a session; list every value a player had to record or update by hand (bookkeeping, not notes they choose to write). The target is none; the journal is platform-managed. (Whether the GM's bookkeeping is in scope too: question 9.)

## Checklist for every view

Every view design is reviewed against these, with the relevant agents and persona context. A "no" is a design defect, not a footnote. Items marked *(reset)* come from Loren's design-reset message of the same day ([working-agreement.md](working-agreement.md)).

- [ ] **Persona and journey:** it names the persona, the use case and the step of the journey it serves.
- [ ] **One responsibility** *(reset: "every view adheres strictly to the single responsibility principle, when a different responsibility is needed a different view is loaded")*: it does one job. Steps within one job (a roll during play) stay in the view (rule 1).
- [ ] **Modal:** only this role's and this mode's tools are present (rules 6, 8).
- [ ] **Contextual:** everything the task needs is on screen, and nothing else (rules 1, 3).
- [ ] **Personalized:** it complements what the current user and role would want to know or do (rule 10).
- [ ] **Transparent:** a first-time user of that persona can say what it's for and what each control does, in the user's own words, with no product jargon.
- [ ] **Focused:** the most important task is the first and most prominent thing; it anticipates the most important task along the journey *(reset)*.
- [ ] **No unnecessary clicks or state transitions** *(reset)*: count the steps for the top task; every step is justified.
- [ ] **Transparent outcomes:** why it happened and how it will resolve are visible (rule 11). **No bookkeeping:** nothing recorded by hand (rule 12).
- [ ] **Intent, not the domain model** (rule 2); **one place for "what can I do"** (rule 4); **media by purpose** (rule 7).
- [ ] **Screen use:** the in-play map fills the screen for every role, ultrawide included (rule 9).
- [ ] **Quick start** *(reset)*: if the use case takes more than one step, a visible, navigable quick-start guide.
- [ ] **Aesthetic** *(reset)*: follows the Figma file's look (colour, type, components; [visual-design.md](visual-design.md)).

## Two more pains (Loren, 2026-12-21, after the message below)

- "debate at the the table ends about why something happened, or how something should happen"
- "players shouldn't be robbed of roleplay opportunities by bookkeeping or other busy work (the impetus for creating a platform managed journal)"

## Open questions for Loren (from the review)

1. What does "personalized" mean beyond role: per character, per player's preferences, a remembered layout?
2. What shares the GM's full-screen play view with the map (the six players' status, roll requests)?
3. Which screens must views be designed for: ultrawide only, or laptops and tablets too, and whose screen is ultrawide?
4. Spectators: what do they see (a player's view of the fog, the party's, a camera-like view), and are they designed now or only left room for?
5. "Show me everything I can do": on the play map, or a separate view during play? Which parts of the old planning view carry over?
6. Media "for a certain purpose": is the purpose the thing it belongs to (a map, a token), a label the GM chooses, or both?
7. Map authoring: the "more on this later".
8. What does the platform-managed journal hold (a log of events, the party's notes, a player's own prose), and who writes and reads it?
9. Is the GM's bookkeeping in scope for rule 12, or only players'?
10. "How something should happen": a preview before an action resolves, or the rule shown during a dispute, or both? Can the GM override what's shown? (Rule 11 reads it as a preview for now.)

## Loren's message, word for word (2026-12-21)

> We have played primarily on Foundry VTT, but some of us have experience with other VTT systems, like D&D Beyond, Roll20, etc. Foundry is the most complete of any of these solutions but it is far from a turnkey solution for the average GM wanting to explore system building, world building, campaign building. My UI/UX complaints with Foundry are numerous and virulent. The way the UI is constructed means that whatever you want to do as a GM or player, is most likely going to require a view that is not on the screen at the moment, this leads to shuffling floating windows, closing one just to have to re-open it later. The UI is carved up along domain model lines rather than being focused on the user's intent. I am constantly having to ask "where is my spell DC again?" As a GM, trying to create homebrew content or just extensions of a known system, is exquisitely painful, and most of the time I author enough content to know that a customization exists and then resolve it manually at the table. The UI presents options to players that ought not to be present, such as some of the design tools in the left palette. Why should I be able to access the sequencer layer as a player? the way foundry manages media is appalling. It get scattered all over creation on the file system and it's impossible to find media that I uploaded for a certain purpose. Bottom line is the UI/UX is a one-size fits all solution, but it doesn't. It imposes an unnecessary cognitive burden on the user during normal play at the table. This is one of the main drivers for the planning view in the old system: "show me everything I can do". The answer to that question is spread across three tabs in Foundry (D&D 5e). My primary goal with this current effort is to produce contextually relevant, personalized views for every persona who participates in any capacity in this platform. When a GM is authoring a map (more on this later), they should see ONLY tools that help them do that. The interface should be modal for whatever the current user context is. The breaking point for me before this latest redirect, was that the in-play map view was completely inappropriate.  That view is the players interface to the game during play and yet it was confined to a fixed width well that took up less than 30% of my UWHD monitor. That was the death knell that convinced me that we had lost sight of what the player, GM  and spectators need. The primary principles are simple: 
>
> * modal: relevant to the current platform context and role
> * contextual: shows only information relevant to the current user journey 
> * personalized: provides an experience that uniquely complements the things that the current user and role would want to know or do
> * transparent: the meaning and intent should be patently obvious 
> * focused: the most important function is front-and-center.
>
> Foundry, and all other systems, fail on every one of these points. Wanderlust will either be different, or it will not exist at all.
