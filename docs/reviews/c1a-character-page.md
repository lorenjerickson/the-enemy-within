# Review: the character page (C1a's New character), 2026-12-23 (revised)

Loren asked for this review, 2026-12-23 04:44 UTC: "I need a thorough UX review of the new character page." Their eight points are quoted below, with what I found and what I propose. Loren's comments on the first version (04:53 UTC) are folded in. It's a review only: nothing is built from it until Loren approves a plan.

## The short answer (revised)

**A character is initialized from a creature, and that's all.** Loren, 04:53 UTC: "the character's properties don't "shadow" anything, they are simply initialized from a template (creature), stop assuming that there's any relationship between creature and character except that one was bootstrapped from the other."

So New character works like this:
- The GM picks any creature from the Bestiary (a player, in C1c, only one marked "Players can start as this").
- The creature page opens, filled in with that creature's values. It's the same page, the same tabs, nothing marked "from Human", and no reset.
- The GM changes whatever they like and saves. The character holds every value itself.
- A later change to the creature doesn't touch the character. To start from a different creature, the GM starts over.

**This differs from the old app, by Loren's decision.** The old app showed the creature form, filled in, but it stored only what differed and read the rest through to the creature, so a later change to the creature reached its characters. The new app kept that live read-through (F3a's `own` over the creature) and showed its mechanism on screen. Loren's decision above overrides the old app here: no read-through, and nothing of it on screen.

## Loren's points

### 1. Profession and rank
> "think about having dozens of professions, each with 6-8 ranks. selecting a rank directly really the best way to select a profession? what about ranks that have similar or same names: Apprentice, Journeyman, etc?"

**Found:**
- One "Rank" select lists every rank in the world, grouped by profession (`<optgroup>`).
- With 30 professions of 7 ranks, that's 210 options in one dropdown.
- "Apprentice" appears many times, and the selected value shows the rank alone, so "Apprentice" doesn't say whose apprentice.
- The profession is never chosen; it's implied by the rank.

**Proposal:** two choices, in the order a GM thinks.
- **Profession** (searchable, since there are dozens), then **Rank**, listing only that profession's ranks in their order (first rank first, with "comes after" where a chain branches).
- The character shows "Journeyman, Smiths' Guild" everywhere, never a bare rank name.
- "No profession" is the default.
- The storage doesn't change: a character still links to one rank, and its profession is that rank's.

### 2. The creature as a template
> "there are six "change this for this character", doesn't that suggest that perhaps we should treat the creature as a fully customizable template rather than a concrete pattern? think about how this would be expressed in OOP."

**Revised** (Loren: "simply initialized from a template"):
- The creature is a template the character is made from once: in OOP terms, a factory or copy at creation, not inheritance or delegation.
- After that there's no relationship. Every field is just the character's own, edited as on the creature page.
- There are no "from Human" marks and no reset.

### 3. Equipment
> "Gear: what if i want to grant a character based on a creature additional gear slots? and by the way, where did "gear" come from? this has always been "equipment""

**Found:**
- "Gear" came in with F3b. It's the carried-items model (stacks, containers, an emptied quiver) beside the worn slots ("equipment").
- docs/domain-language.md uses both words: the creature has "gear", the character "equipment".
- The character page shows a "Gear" section, and below it "Human has no slots, so it carries nothing", with no way to add a slot.
- The storage already lets a character have its own slots (`own.equipment` with its own `slots`).

**Proposal:**
- **One word on screen: Equipment**, for what's worn and what's carried. "Gear" goes from the screens and from domain-language.md's creature row. It's renamed in code only where code is changed anyway, as the working agreement says.
- The character's Equipment tab is the creature's: its slots (copied from the creature, then its own), adding or removing slots **from the system's defined list only**, with no new kinds of slot (Loren: "as long as this means slots from the defined list, no new slot creation"), and what's in each.
- Later, the Equipment tab becomes a paper doll: a silhouette with boxes for the equipped items' icons, and a grid of slots for each container the character or creature carries (Loren: "we'll (eventually) get to fleshing this out"). It's not part of this rework.

### 4. Actions
> "the actions of the base creature are nowhere to be found on the character page. I think I'd want to see the complete picture, don't you?"

**Found:**
- The page says "Its portrait, tokens, effects and actions are Human's" but doesn't show them.
- "What it can do" lists them only after saving, read-only.

**Proposal:** the character's actions and effects (copied from the creature when it's made) are on its Attributes and skills tab, edited exactly as the creature's are. The rank's are shown beside them, read-only, since they come with the rank. Nothing more (Loren, on striking out one of the creature's: "no, too complicated, don't invent requirements").

### 5. Character first
> "promoting the concept of creature over character is hampering the creativity of the GM."

**Found:** the page leads with the creature: "Built on" sits among the first fields, followed by "What it takes from Human, and what's its own".

**Proposal:**
- The page is the character's: its name, its picture and its story first.
- New character asks one thing first: which creature to start from (for the GM, any creature in the Bestiary). Then the page opens, filled in from that creature.
- The creature can't be changed afterward (Loren: "if they want a different base then start over").

### 6. Artwork
> "there's no artwork input offered a character, which is exactly the first thing a GM is going to want to change"

**Found:** none on the page, though the storage has the character's own portrait and tokens (`PICTURES` links).

**Proposal:** an **Artwork** tab, the creature page's own: the portrait and map tokens, copied from the creature and replaced like any other value.

### 7. Same page
> "WHY DOESN'T THE CHARACTER PAGE LOOK EXACTLY LIKE THE CREATURE PAGE, just prefilled with what the creature offers?"

**Proposal:** it does, as in the old app.
- **The same component**, the creature page's TabbedEditor, in a character mode:
  - Description, with name, description and the character's background;
  - Artwork;
  - Attributes and skills;
  - Equipment;
  - Discoveries, as a tab once TE2 lands.
- **Filled in** from the creature when it's made, with nothing marked.
- **Character-only parts:**
  - profession and rank, on Description;
  - later, its player, for C1c.
- **One page everywhere:** the world's, a campaign's and a run's character pages all use it. One page, one behavior.

### 8.
> "this was very poorly conceived, and I apologize for not keeping a tighter rein on how this creature->character relationship evolved."

The drift is mine to own, not Loren's. F3a's planning should have read the old app's character page (the spec) before designing a new one, and it shouldn't have invented a live link between character and creature. I've recorded the lesson in the domain-rules skill: a template initializes an instance and is then gone, unless the user says otherwise; don't invent relationships or requirements.

## What it means for the rest (revised)

- **Data model:** a character stores all its values itself: the creature's field set, plus name, profession and rank, and later its player. The live read-through (`own` values over the creature's, F3a's `overlay`) goes, and so does the character's `creature` link. The engine's character sheet reads the character alone.
- **Migration, run once, with a backup and a reverse script:** every existing character (a world's, a campaign's, a run's, a player's) gets every value it now reads from its creature written into it, so nothing it shows changes. Its creature link then goes. As with C1's migration, it lists what it will do on today's data first.
- **C1a:** keeps its API routes, the navigation, the counts and the home tile. New character becomes: choose a creature that supports characters, then the creature page, filled in. Frame **2c** is redrawn as that page. Frame **2b** keeps its rows, with ranks as "Journeyman, Smiths' Guild".
- **C1b:** unchanged. The migration of campaign characters to the world becomes simpler, since nothing reads through to a creature any more.
- **C1c:** the player's Character creation starts the same way, from a creature marked "Players can start as this", then its steps.

## Recommendation and size (revised)

- **Don't merge C1a as is.** Rework it on the same branch: redraw 2c (and adjust 2b) first for Loren's approval, then build.
- **Size:**
  - Frames: about 0.5 points.
  - The storage change, the engine's sheet and the migration: about 1.5 points.
  - The page (the creature page in a character mode, the start-from choice, profession then rank, Artwork, Equipment slots from the defined list, "Equipment" on screen) and moving campaign and run characters onto it: about 1.5 points.
  - In all, about 3.5 points, in two steps with a "merge it" each: storage and migration first, then the page.

**Questions:** none open. Loren, 04:57 UTC: "players can only make characters from creatures marked as "players can start as this", the GM can create a character from any creature". So the GM's New character offers every creature in the Bestiary; a player's Character creation (C1c) offers only those marked "Players can start as this" (the existing `playable` mark). No new mark.

**Approved** (Loren, 2026-12-23 04:57 UTC: "budget is approved, proceed"): the rework at about 3.5 points (frames 0.5; storage and migration 1.5; the page 1.5), baseline 6% of the 5-hour window; stop and ask before exceeding it.
