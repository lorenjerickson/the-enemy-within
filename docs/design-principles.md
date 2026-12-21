# Design principles

From Loren, 2026-12-21 (BACKLOG item W). Every view for every persona ([personas.md](personas.md)) is designed and reviewed against this page. It wins over any earlier design guidance except Loren's own later words.

## The five principles (Loren's words)

- **modal:** relevant to the current platform context and role
- **contextual:** shows only information relevant to the current user journey
- **personalized:** provides an experience that uniquely complements the things that the current user and role would want to know or do
- **transparent:** the meaning and intent should be patently obvious
- **focused:** the most important function is front-and-center.
- **truth** (Loren, added the same day): "there is a single source of it, and it exists entirely within the platform, if the GM has to result to Notion or Obsidian to do their job we've failed."

"Foundry, and all other systems, fail on every one of these points. Wanderlust will either be different, or it will not exist at all."

The goal behind them: "to produce contextually relevant, personalized views for every persona who participates in any capacity in this platform."

## Rules from what Foundry gets wrong

Each rule comes from Loren's account below and can be checked on a design.

1. **What the task needs is already on screen.** Foundry: whatever you want to do "is most likely going to require a view that is not on the screen at the moment", so you shuffle floating windows, "closing one just to have to re-open it later". Check: walk the journey; count every window opened, closed or moved. The target is none.
2. **Views follow intent, not the domain model.** Foundry's UI "is carved up along domain model lines rather than being focused on the user's intent". Check: each view's name and contents answer "what is this person trying to do?", not "which kind of record is this?".
3. **The numbers a person reaches for are where they look.** "where is my spell DC again?" Check: for each persona's top three tasks, every value needed to do them is visible in that view without a click.
4. **"Show me everything I can do" is answered in one place.** In Foundry (D&D 5e) the answer is "spread across three tabs"; the old app's planning view answered it. Check: everything the character can do is in one view; count the views needed to answer "what can I do?". The target is one.
5. **Homebrew is part of the system, not resolved by hand.** In Foundry, creating homebrew or extending a known system is "exquisitely painful", so the GM authors just enough "to know that a customization exists and then resolve it manually at the table". Check: in the play journey, a homebrew addition to the system (made by its designer: "GMs do not own systems, designers do") takes effect (applied, prompted or rolled by the app) with no manual step by the GM.
6. **Nobody sees tools that aren't theirs.** Foundry shows players design tools: "Why should I be able to access the sequencer layer as a player?" Check: list every control in a player's (or spectator's) view; none is a GM or authoring tool.
7. **Media is found by what it's for.** Foundry's media "get scattered all over creation on the file system and it's impossible to find media that I uploaded for a certain purpose". Media "inherits a purpose from the place where it was uploaded or generated from": a map or level view gives a level, a character sheet gives a token, an item gives item media (answer 6). Check: no upload or generation asks for a purpose or a folder; media is found from the thing it belongs to and by that purpose, never by a file path.
8. **One mode, only its tools.** "When a GM is authoring a map (more on this later; answer 7: the map's size 'either when editing or in-play', and map tools in the latest app exposed in a way that 'is clumsy'), they should see ONLY tools that help them do that. The interface should be modal for whatever the current user context is." Check: every control in an authoring view serves that authoring task.
9. **The map fills the screen, in play and when editing.** The in-play map "is the players interface to the game during play", yet it was "confined to a fixed width well that took up less than 30% of my UWHD monitor". That was "the death knell". The target is a 16:9 widescreen or wider, never a fixed-width well (Loren, 2026-12-21: "with allowance for wider screens, don't make a 1920px wide well": no 1920px cap); mobile is off the table (answer 3). In play, two drawers share the screen with the map: the left drawer "is always the selected character's context, or the GM panel for the GM if no token is selected"; the right "is aways the planning interface, when relevant" (answer 2). Check: on a 16:9 screen and on an ultrawide one, the map takes the full width and height behind or beside the drawers, for players and the GM, in play and in the map editor; no fixed-width well.
10. **No one-size-fits-all.** A one-size-fits-all UI "imposes an unnecessary cognitive burden on the user during normal play at the table". Check: where roles' needs differ, their views differ; no role sees a view shaped for another.

11. **Only valid actions are offered, and each explains itself as it's invoked.** Loren, of what Wanderlust should do: "debate at the the table ends about why something happened, or how something should happen". At the table this is "procedural questions about how a player should employ a particular skill", which "devolves into the player or GM reading from a handbook"; instead "only actions that are valid are offered, their mechanics are clearly spelled out in the instructions given to players and GMs … the interface only offers it if it's valid and explains how it works as it's invoked" (answer 10). Check: in any play state, no invalid action is offered; invoking one shows what's required and how it works, to the player and the GM; and an outcome shows why it happened (the rule, the roll and its sources). Nobody needs a handbook.
12. **The platform does the bookkeeping.** Loren: "players shouldn't be robbed of roleplay opportunities by bookkeeping or other busy work (the impetus for creating a platform managed journal)". Check: walk a session; list every value a player had to record or update by hand (bookkeeping, not notes they choose to write). The target is none. The GM too: "the GM has the hardest bookkeeping job of all" (answer 9); the platform keeps a running log of the run "in a format that they can go back and examine it later to see what actually happened", and captures "as much run/session context as possible in a human and data consumable form". The journal (answer 8): a revealed discovery is recorded in the finder's journal, with any notes they add; players can write their own records; the platform provides the journal's interface.
13. **Personalized means an assistant, not just settings.** Answer 1: remembered settings, but also "intelligent suggestions about how to play their particular character more effectively, such as chaining complementary actions … to help players to recognize options that are unique to their character". Check: a player's planning interface suggests options and combinations unique to that character.
14. **"Show me everything I can do" is the planning interface.** Answer 5: it "surfaces in the planning interface, which exists in and out of combat, it's basically the same view we have today". Check: the planning interface is reachable in the right drawer in and out of combat, and is where rule 4 is met.

15. **The platform is the single source of truth.** Loren: "the structure of the story must be built in the app, this actually raises another principle that I forgot to mention: truth, as in there is a single source of it, and it exists entirely within the platform, if the GM has to result to Notion or Obsidian to do their job we've failed." Check: walk each GM and player journey (world, campaign, run, session, after); list everything kept outside the app (notes, story structure, NPC motives, session plans, consequences, recaps) and anything entered twice. The target is none of either.
16. **Disclose only what's relevant.** Loren, 2026-12-21: "there should be a small roster component with badges for current status, the GM can click on a roster member to see their view. we need to be careful here about disclosing too much info that might not be relevant". A summary (a roster, a list, a panel) shows status only; the detail is one click away, in place. Check: for each summary, list what it shows; anything that isn't status for the task at hand moves to the detail.
17. **Domain language.** Loren, 2026-12-21: "use domain language please: \"characters\"". Docs and UI use the domain's own words for game things (characters, creatures, locations, items, discoveries), one word per concept, the same word in the docs, the UI and the model. Everyday words are kept only for real users ("six people at the table"). Check: every noun for a game thing in a view or doc is the domain's word for it. Player- and GM-facing words also assume no mechanic the system doesn't define (Loren, 2026-12-21: "be careful about assuming gameplay mechanics"): turns, rounds, initiative, health or combat appear only as examples ("such as a roll"), unless the platform itself guarantees them (dice, time, movement, sight, knowledge).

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
- [ ] **Only valid actions, self-explaining** (rule 11). **No bookkeeping** for players or the GM; the run log and journal are kept (rule 12). **Personal suggestions** in planning (rule 13).
- [ ] **Truth:** nothing the task needs lives outside the platform (rule 15).
- [ ] **Domain language:** game things are named with the domain's words, one word per concept (rule 17).
- [ ] **Only what's relevant:** each summary shows status only; detail is one click away (rule 16).
- [ ] **Intent, not the domain model** (rule 2); **one place for "what can I do"** (rule 4); **media by purpose** (rule 7).
- [ ] **Screen use:** designed for 16:9 or wider, with no fixed-width well; the map fills the screen, ultrawide included, in play and editing; left drawer is the selected character (or the GM panel), right drawer the planning interface (rule 9).
- [ ] **Quick start** *(reset)*: if the use case takes more than one step, a visible, navigable quick-start guide.
- [ ] **Aesthetic** *(reset)*: follows the Figma file's look (colour, type, components; [visual-design.md](visual-design.md)).

## Two more pains (Loren, 2026-12-21, after the message below)

- "debate at the the table ends about why something happened, or how something should happen"
- "players shouldn't be robbed of roleplay opportunities by bookkeeping or other busy work (the impetus for creating a platform managed journal)"

## Loren's answers to the review's questions (2026-12-21), word for word

1. **Personalized:** "it can be partly be remembering settings, etc., but it should also be intelligent suggestions about how to play their particular character more effectively, such as chaining complementary actions, etc. kind of like a assistant to help players to recognize options that are unique to their character"
2. **The GM's play view:** "there should be a left drawer and right drawer, the left drawer is always the selected character's context, or the GM panel for the GM if no token is selected, the right panel is aways the planning interface, when relevant"
3. **Screens:** "i only mentioned ultrawide because of how it exacerbated the tiny size of the map, the design should target a 16:9 widescreen, mobile is off the table"
4. **Spectators:** "leave them out for now"
5. **"Show me everything I can do":** "this surfaces in the planning interface, which exists in and out of combat, it's basically the same view we have today"
6. **Media's purpose:** "media inherits a purpose from the place where it was uploaded or generated from. An image uploaded from the map/level view is a "level", an image provided on a character sheet is a token, items provide item media, etc."
7. **Map authoring:** "this was mainly the comment about how inappropriate the size of the map experience is, either when editing or in-play, but also the way that map tools are exposed in the latest version of this app is clumsy"
8. **The journal:** "we've discussed this before, when a discovery is revealed it is recorded in the finders journal along with any notes the user wants to add, the platform provides the interface to manage the journal, the discovery mechanism leverages that, players can write their own journal records as well"
9. **The GM's bookkeeping:** "of course it does, the GM has the hardest bookkeeping job of all, which can take them out of the narrative flow. A running log of the campaign run should be kept on behalf of the GM in a format that they can go back and examine it later to see what actually happened, but the platform should automatically capture as much run/session context as possible in a human and data consumable form"
10. **"How something should happen":** "what this looks like at the table is procedural questions about how a player should employ a particular skill. what's required, what are the prerequisites, etc. Often this devolves into the player or GM reading from a handbook to determine the correct course of action. when I say the UI is contextual, none of that should happen, only actions that are valid are offered, their mechanics are clearly spelled out in the instructions given to players and GMs. There is no need to re-learn how a given action works because the interface only offers it if it's valid and explains how it works as it's invoked"
11. **System scope:** "I'm probably going to regret this, but I'm going to expand the scope of this effort to include creation of a system, to support a world and campaign. so there's another persona for you to document: the system designer, and all the accompanying use cases"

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
