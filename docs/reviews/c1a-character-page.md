# Review: the character page (C1a's New character), 2026-12-23

Loren asked for this review, 2026-12-23 04:44 UTC: "I need a thorough UX review of the new character page." Their eight points are quoted below, each with what I found and what I propose. It's a review only: nothing is built from it until Loren approves a plan.

## The short answer

The old app (the spec) got this right, and the new app drifted from it. In the old app, a new character page **is the creature form**, prefilled from the creature it's based on ("Based on": Human by default). The GM edits any field, and only what differs from the creature is stored (`legacy/.../characters/new/page.tsx` renders `CreatureForm` with the creature's values; `campaignCharacters.ts` keeps `own` as the differences). The new app (F3a) kept the storage, which is right, but put the storage's mechanism on the screen:
- one "Change for this character" button per field;
- a "What it takes from Human" table;
- no artwork, no actions and no equipment slots to edit;
- a separate editor that looks nothing like the creature's.

That was never a decision of Loren's. It's a difference from the old app that nobody approved, and I should have caught it when I drew 2c.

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

**Found:** the storage is already a template with overrides:
- a character's `own` values shadow the creature's;
- what it doesn't set is read from the creature as it is now.

Only the screen treats the creature as fixed, with an opt-in button per field.

**In OOP terms** it's prototype delegation, as in JavaScript's `Object.create(human)`:
- The creature is the prototype.
- The character is an object whose own properties shadow it.
- Any property it hasn't set is looked up on the prototype, live: a later change to Human reaches every character that hasn't set that field.

It isn't class inheritance (a character isn't a subtype of Human with new members), and it isn't a copy (a copy would lose later changes to the creature).

**Proposal:**
- Every field is editable directly, as on the creature page.
- An inherited value is shown with a quiet "from Human" mark.
- Changing it makes it the character's own, marked with a single "Use Human's" reset.
- That one affordance, the same on every field, replaces the six bespoke buttons and the "What it takes" table.

### 3. Equipment
> "Gear: what if i want to grant a character based on a creature additional gear slots? and by the way, where did "gear" come from? this has always been "equipment""

**Found:**
- "Gear" came in with F3b. It's the carried-items model (stacks, containers, an emptied quiver) beside the worn slots ("equipment").
- docs/domain-language.md uses both words: the creature has "gear", the character "equipment".
- The character page shows a "Gear" section, and below it "Human has no slots, so it carries nothing", with no way to add a slot.
- The storage already lets a character have its own slots (`own.equipment` with its own `slots`).

**Proposal:**
- **One word on screen: Equipment**, for what's worn and what's carried. "Gear" goes from the screens and from domain-language.md's creature row. It's renamed in code only where code is changed anyway, as the working agreement says.
- The character's Equipment tab is the creature's: its slots (inherited, "from Human"), plus "Add a slot" for one of the character's own, plus what's in each.

### 4. Actions
> "the actions of the base creature are nowhere to be found on the character page. I think I'd want to see the complete picture, don't you?"

**Found:**
- The page says "Its portrait, tokens, effects and actions are Human's" but doesn't show them.
- "What it can do" lists them only after saving, read-only.

**Proposal:** the Attributes and skills tab shows every action and effect:
- the creature's ("from Human");
- the rank's ("from Journeyman, Smiths' Guild");
- the character's own.

The GM can add an action, or remove one of the creature's for this character. The storage supports this: `own.actions` and `own.effects` replace the creature's list when set.

### 5. Character first
> "promoting the concept of creature over character is hampering the creativity of the GM."

**Found:** the page leads with the creature: "Built on" sits among the first fields, followed by "What it takes from Human, and what's its own".

**Proposal:**
- The page is the character's: its name, its picture and its story first.
- The creature is a starting point, named once in the header ("Started from Human", with "Change").
- New character opens on the Description tab, prefilled from the world's default creature (Human, as in the old app). The GM picks another creature first only if they want to.

### 6. Artwork
> "there's no artwork input offered a character, which is exactly the first thing a GM is going to want to change"

**Found:** none on the page, though the storage has the character's own portrait and tokens (`PICTURES` links).

**Proposal:** an **Artwork** tab, the creature page's own: the portrait and map tokens, each "from Human" until replaced, then "Use Human's".

### 7. Same page
> "WHY DOESN'T THE CHARACTER PAGE LOOK EXACTLY LIKE THE CREATURE PAGE, just prefilled with what the creature offers?"

**Proposal:** it does, as in the old app.
- **The same component**, the creature page's TabbedEditor, in a character mode:
  - Description, with name, description and the character's background;
  - Artwork;
  - Attributes and skills;
  - Equipment;
  - Discoveries, as a tab once TE2 lands.
- **Prefilled** from the creature, with the "from Human" marks.
- **Character-only parts:**
  - profession and rank, on Description;
  - later, its player, for C1c.
- **One page everywhere:** the world's, a campaign's and a run's character pages all use it. One page, one behavior.

### 8.
> "this was very poorly conceived, and I apologize for not keeping a tighter rein on how this creature->character relationship evolved."

The drift is mine to own, not Loren's. F3a's planning should have read the old app's character page (the spec) before designing a new one, and 2c should have been drawn from the creature page. I've recorded the lesson in the domain-rules skill: show a template's overrides with the template's own editor, and read the old app's screen before designing over it.

## What it means for the rest

- **Data model:** nothing new for the fields. The character's `own` already holds a per-field override of any creature field, with pictures, slots, equipment, actions and effects. The one open point is the carried items, the F3b stacks: whether "Equipment" on screen covers them too (question 1 below).
- **Migration:** none. The stored shape doesn't change. C1a's walkthrough character was removed.
- **C1a:** keep its API, the world's routes, the Professions entry, the navigation counts and the home tile. Replace its New character and character page with the character mode of the creature page. Frame **2c** is redrawn as the creature page, prefilled. Frame **2b** keeps its rows, with "Journeyman, Smiths' Guild" style ranks.
- **C1b:** unchanged. Campaign and run character pages get the same page for free.
- **C1c:** a player's Character creation keeps its steps (frame 5), but it shows the same sheet as its preview, and the profession-then-rank choice.

## Recommendation and size

- **Don't merge C1a as is.** Its main screen is the page Loren is reviewing. Rework it on the same branch: redraw 2c and adjust 2b first, for Loren's approval, then build.
- **Size:** about 0.5 points for the frames, and about 2 points for the build, covering:
  - the creature editor's character mode, with "from Human" marks and "Use Human's";
  - profession then rank;
  - actions and effects listed with add and remove;
  - Artwork;
  - Equipment slots of the character's own;
  - "Gear" renamed to "Equipment" on screen;
  - the campaign's and run's pages moved onto it;
  - tests and a walkthrough.

**Questions, with my recommendations:**
1. **Carried items:** should "Equipment" on screen cover what's worn and what's carried (the old "gear")? *Recommendation: yes, one Equipment tab with the slots first, then what's carried.*
2. **A new character's starting creature:** Human by default, as in the old app? *Recommendation: the world's first playable creature, which is Human in today's worlds, changeable from the header.*
3. **Removing a creature's action for one character:** allowed? *Recommendation: yes, shown struck through with "Use Human's" to bring it back.*
