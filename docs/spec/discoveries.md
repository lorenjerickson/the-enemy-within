# Discoveries: requirements and domain model

Backlog item 54. Built from a blank page (Loren, 2026-12-09): Loren gives short factual statements; the model below
is derived from them incrementally. Questions are held in the notes until Loren says the statements are done.

## Statements (Loren, verbatim)

- **DR1.** Discoveries are named entities.
- **DR2.** Discoveries ca be created in the either the world, campaign or run scopes
- **DR3.** Discoveries have GM-facing and player-facing descriptions
- **DR4.** Discoveries are undiscovered (hidden) by default
- **DR5.** Discoveries can include an assertion about the world, campaign, or run, or any artifact therein, and that assertion can be either a fact, a belief, a rumor, or a falsehood
- **DR6.** Discoveries may include grants, which may be one or more of: items, temporary or permanent attribute or skill modifiers, knowledge of map locations, (the assertions mentioned previously could be considered a type of grant)
- **DR7.** Discoveries can be revealed through: a map trigger, at the table play, assignment or completion of a story objective, proximity (automatically or with a search or skill check against a DC), conversation with an NPC, and probably other mechanism
- **DR8.** Discoveries, including their name, player-facing description and the grants they include are written into the player's journal(s)
- **DR9.** Discoveries can be placed on a location map at a specific position
- **DR10.** Discoveries can be attached to creatures, such that encountering a creature for the first time reveals the discovery, either automatically or after a skill check of some kind against a DC, failed skill checks can be retried on the next encounter with that creature type
  *(The retry is replaced by DR18: one roll per character; each other character gets their own roll.)*
- **DR11.** (2026-12-16) A single item, location, character, etc., can have multiple discoveries that would be revealed on successful DC checks at various difficulties, also that DC check result might be mapped to different reveals. For example, a roll of 4 against a DC check of 12 might reveal a falsehood, while a roll of 18 might reveal an extended version of the truth.
- **DR12.** (2026-12-16) It's also true that a failed DC check could reveal nothing.
- **DR13.** (2026-12-16) Discoveries can literally be attached to anything in the world, campaign, or run. Items found on the ground, NPCs, an objective reward, almost anything.
- **DR14.** (2026-12-16) Some discoveries are revealed only after a successful skill or attribute check, defined with the discovery; when a check is required the system prompts the GM to request the check, which they can allow or cancel.
- **DR15.** (2026-12-16) A discovery can also complete an objective.
- **DR16.** (2026-12-16) Each grant needs to declare the scope of recipients, for example, an item grant is associated with the player who revealed the discovery, while objectives and other types of grants might automatically be shared with the party (or reserved for the revealing player).
- **DR17.** (2026-12-16) Corollary: the band itself is not revealed, we probably need to make banded checks blind rolls so the player can't infer veracity from their roll result.
- **DR18.** (2026-12-16) I might want to have a no-retry policy, otherwise players could just sit and spam re-rolls until they get a different result. So regardless of the outcome, no retry is allowed by the same player. (Replaces the retry in DR10 and Q12.) Clarified (Loren): a different player gets their own attempt at discovery (their own check roll).
- **DR19.** (2026-12-16) Each discovery gets its own check roll, so no, there should be no overlapping bands.
- **DR20.** (2026-12-16) A check's result doesn't depend on the character's own knowledge: that kind of advantage should manifest through modifiers that increase or decrease the effectiveness of related check rolls.
- **DR21.** (2026-12-16) Players don't see anything the GM doesn't want them to see, but some items carrying discoveries might be obvious, for example, a skeleton with a golden ring on one finger, where possession of the ring reveals a discovery. Players would definitely see the skeleton, the presence of the ring might be a discovery against an Investigation check, and the modifiers granted by the ring might be discovered only upon equipping it.
  *QD (agreed, Loren):* the character sheet hides a secret item's effects until its discovery is revealed; the effects still count toward totals from the moment the item is equipped.

## Model (derived so far)

### Discovery
An entity with its own identity.

| Attribute | Type | From |
|---|---|---|
| id | identity | DR1 |
| name | text, required; unique within the scope it's made in (Q15) | DR1, Q15 |
| scope | one of: world, campaign, run (the scope it was created in) | DR2 |
| owner | the world, campaign or run it belongs to | DR2 |
| gmDescription | text, seen only by the GM (the GM's knowledge, G0a J5) | DR3 |
| playerDescription | text, what players see once they know it | DR3 |
| placement | optional, at most one: a location map (and its level) and a position on it, in feet (maps are gridless, G0a D2); shown as a marker once discovered, hidden before (Q18) | DR9, Q18 |

Scopes follow the fork chain (world, campaign forks a world version, run forks the campaign; G0a J1), so a
discovery made in a world is inherited by its campaigns and runs; one made in a run lives only in that run
(unless carried back by a change request, deferred).

A placed discovery has a place proximity can be measured from (DR7), without needing an artifact to hang it on.

### Grant
What a discovery gives when it's discovered. A discovery has zero or more grants (DR6); each is one of the kinds
below. Assertions (DR5) are one kind of grant: the grant of a piece of knowledge.

| Attribute | Type | From |
|---|---|---|
| discovery | the discovery it belongs to | DR6 |
| kind | item, modifier, map knowledge, assertion, objective | DR6; objective: Loren, G0b review |

**Item grant**

| Attribute | Type | From |
|---|---|---|
| item | the item definition granted | DR6 |
| quantity | number (assumed; default 1) | DR6 |

**Modifier grant**

| Attribute | Type | From |
|---|---|---|
| target | an attribute or a skill | DR6 |
| amount | the modifier | DR6 |
| duration | permanent, or temporary for an amount of game time, often long (1 day, 2 weeks; Q8) | DR6, Q8 |

**Map knowledge grant**

| Attribute | Type | From |
|---|---|---|
| location | a map location (a map, a level, an area or spot on it) | DR6 |

**Objective grant** (Loren, G0b review): assigns an objective, which is how the story typically advances. The
objective belongs to the story, not to the discovery; the grant points at it.

| Attribute | Type | From |
|---|---|---|
| objective | the story's objective it assigns | G0b M43 |

**Assertion grant** (DR5)

| Attribute | Type | From |
|---|---|---|
| subject | a reference to the world, campaign or run, or any artifact in it (a creature, an item, a location, a map, another discovery...) | DR5 |
| statement | free text with links to named artifacts the player can follow to inspect them (Q6) | DR5, Q6 |
| veracity | truth, belief, rumor or falsehood ("truth" where DR5 says "fact", for consistency: Loren, G0b review); GM-only (Q4) | DR5, Q4 |
| holder | optional: who holds a belief, or the source of a rumor or falsehood; visible to players (only the veracity is hidden) | Q5 |

Links in a statement (Q6) are references to artifacts, like the subject, held as edges in the graph of artifacts (a links table in PostgreSQL, Q6a),
so the app can resolve them, show the artifact, and find every statement that mentions it. Following a link shows the
player only what their character knows of that artifact.

The assertion's subject is a reference to any artifact, so artifacts need a common, referenceable identity (G0a D12,
"things the players can interact with", widened to anything in a world, campaign or run).

The grant kinds are an open list: G0a's waiting item 42 ("a discovery, or anything, grants items, effects and other
things") suggests grants may later hang off things other than discoveries, so Grant is modelled on its own, not as a
part of Discovery.

### Reveal path
A way a discovery can become discovered. A discovery has zero or more reveal paths (DR7), each of one kind; the kinds
are an open list ("and probably other mechanisms").

| Attribute | Type | From |
|---|---|---|
| discovery | the discovery it reveals | DR7 |
| kind | map trigger, table play, story objective, proximity, NPC conversation, creature encounter, (others later) | DR7, DR10 |

| Kind | Its settings | From |
|---|---|---|
| Map trigger | the trigger that fires it (the trigger's outcome reveals the discovery) | DR7 |
| Table play | none: the GM reveals it by hand, for what happened at the table | DR7 |
| Story objective | the objective, and when: on assignment or on completion | DR7 |
| Proximity | where (a spot, an area, an artifact), the distance, and how: automatic, or a search or skill check (which skill) against a DC | DR7 |
| NPC conversation | the NPC; the GM reveals it by hand, the NPC recorded as the reason (conversations aren't modelled, Q13) | DR7, Q13 |
| Creature encounter | the creature type (its definition), or one specific creature (Q14); an encounter is that creature coming into a character's view, in or out of rounds; and how: automatic, or a skill check (which skill) against a DC. Fires on the first encounter with that type; a failed check may be retried at the next encounter with that type | DR10 |

Either side may point at the other: a map trigger's outcome names a discovery, and the discovery lists the trigger as
a path. The model keeps one link (the reveal path) and shows it from both sides.

### Check (DR11, DR12)
A check is how a roll decides what's revealed. A thing (an item, a location, a character, a creature, a door, a
spot...) can have several discoveries behind one check, each at its own result: the roll's total picks the band it
falls in, and that band's discoveries are revealed. A band can reveal nothing (DR12), and a low band can reveal a
falsehood while a high one reveals a fuller truth (DR11). A proximity, creature encounter or interact path that isn't
automatic is a check.

| Attribute | Type | From |
|---|---|---|
| subject | what it's made with (the thing the players interact with) | DR7, DR10, DR11 |
| skill | the skill or attribute rolled | DR7, DR10 |
| bands | ordered by the lowest total each starts at: up to the first band, nothing; bands never overlap (DR19); each band reveals one discovery, and a total in no band reveals nothing | DR11, DR12 |
| retry | whether a failed (nothing revealed) roll can be tried again at the next encounter or approach | DR10, Q12 |

The DC is the lowest total of the first band that reveals something; "against a DC of 12" is a band starting at 12.

### Discovery state (in a run)
Whether a discovery has been discovered is play state, so it lives in the run (an event, G0a G4), not on the
definition. Every discovery the run can see (its own and those inherited from its campaign and world) starts
undiscovered.

| Attribute | Type | From |
|---|---|---|
| discovery | the discovery | DR4 |
| status | undiscovered (default) or discovered | DR4 |
| revealedBy | the reveal path (or the GM by hand) that revealed it, and when (game time) | DR7 |

### Reveal attempt (in a run)
Checks against a DC can fail and be retried (DR10), so the run records attempts, not only success: who tried, which
path, the roll, the outcome, and when. For a creature encounter, a failed attempt lets the next encounter with that
creature type try again; a success, or an automatic reveal, ends it. (Recorded as events, G0a G4.)

| Attribute | Type | From |
|---|---|---|
| discovery, path | what was attempted | DR10 |
| who | the character who rolled (assumed) | DR10 |
| encounter | the encounter it happened in (for a creature encounter) | DR10 |
| roll, DC, outcome | the check and whether it succeeded | DR10 |
| at | game time | DR10 |

### Journal entry
When a discovery is revealed, an entry is written into the journal of each player it reaches (DR8). The entry holds
the discovery's name, its player-facing description and its grants, as they read at that moment (assumed from
G0a C7, "as written when learned": a later edit to the discovery doesn't rewrite entries already written).

| Attribute | Type | From |
|---|---|---|
| journal | the journal it's written in (whose: see the notes) | DR8 |
| discovery | the discovery it records | DR8 |
| name | copied from the discovery | DR8 |
| playerDescription | copied from the discovery | DR8 |
| grants | what was granted, as players see it (an assertion's veracity left out if it's GM-only) | DR8 |
| writtenAt | game time | DR8, G0a C7 |
| world, campaign, run | where it was learned, so the journal can group and filter by scope (Q2) | Q2 |
| sharedFrom | optional: the character whose entry this was replicated from, when a player shared it (Q1) | Q1 |

**Journal note.** A player can add notes to a discovery in their journal (Q17): each note has its text, the entry it
belongs to, and when it was written. Notes don't change the entry, which stays frozen (Q3). The GM can read them; sharing the entry doesn't copy them (Q17a).

A player may share a discovery with party members (Q1): the entry is replicated, as it reads in the sharer's journal,
into each recipient's journal. A recipient counts as having discovered it and gets its knowledge (assertions, map
knowledge), but not its items or modifiers, which stay with the finder (Q1a).

DR8 lists the name with the player-facing parts, so the name is player-facing (partly answers the DR3 note).

## Questions for Loren (statements done, 2026-12-09)

Each has a proposed answer; "agree" accepts it.

**Who knows what**
- **Q1. Who learns a discovery** (DR4, DR8, DR10): per character. Each character has their own discovered state and
  their own journal; a reveal reaches the character who found it, and the GM can share it with others present.
  *Proposed:* yes, per character.
  *Answered (Loren):* agreed; also, the player may choose to share a discovery with party members. Sharing replicates
  the journal record into the other characters' journals. **Follow-up Q1a:** does a character who receives a shared
  entry also count as having discovered it, and get its grants? Proposed: they count as having discovered it and get
  its knowledge (assertions, map knowledge), but not its items or modifiers, which stay with the finder.
  *Answered (Loren):* agreed.
- **Q2. Does knowledge cross runs** (DR10, G0a J6)? A character who learned about ghouls in one campaign still knows
  it in the next. *Proposed:* yes; a character's journal and discovered state travel with the character.
  *Answered (Loren):* agreed; the journal must be able to categorize, filter or group entries by scope (world,
  campaign, run), or it becomes cumbersome.
- **Q3. Journal entries are frozen copies** (DR8): a later edit to the discovery doesn't rewrite entries already
  written. *Proposed:* yes.
  *Answered (Loren):* agreed.
- **Q4. Veracity is GM-only** (DR5): players see the statement, never whether it's a truth, belief, rumor or
  falsehood. *Proposed:* yes.
  *Answered (Loren):* agreed.

**Assertions**
- **Q5. Telling the kinds apart** (DR5): a belief is held sincerely by someone (and names who), a rumor's source and
  truth are unknown, a falsehood is a deliberate lie (and may name the liar). *Proposed:* as stated; holder or source
  optional.
  *Answered (Loren):* agreed, with the caveat that the character never knows the assertion's type (Q4). The holder
  or source is visible to players: a shopkeeper can send the party after an artifact that doesn't exist, and the
  players know the shopkeeper told them, just not that it's a lie (Loren, correcting Claude's first reading). An
  unattributed rumor simply has no source.
- **Q6. Is the statement free text** (DR5), or structured so the app can act on it ("this door is trapped")?
  *Proposed:* free text for now, with the subject as the only structured part.
  *Answered (Loren):* free text, but it includes links to named artifacts that the player can follow to inspect the
  artifact; the links come from the graph database. **Follow-up Q6a:** the plan so far has PostgreSQL only; see the
  note under the model.
  *Answered (Loren):* the architecture includes a graph of artifacts (first named as LevelGraph; then, since LevelGraph
  runs outside PostgreSQL, a links table in PostgreSQL: Loren's decision, 2026-12-09). It was missing from the plan; added to
  docs/greenfield-plan.md (G0) on 2026-12-09, to be specified before any code.

**Grants**
- **Q7. Who receives a grant** (DR6): an item goes to the character who found it; modifiers and knowledge go to
  everyone who learns the discovery (Q1). *Proposed:* as stated.
  *Answered (Loren):* agreed, though it may be tweaked later (so the rule should be easy to change).
- **Q8. A temporary modifier's length** (DR6): game time (minutes, hours, days), like other durations.
  *Proposed:* game time, plus "until the end of the encounter".
  *Answered (Loren):* discoveries happen in or out of encounters, most often outside, so the length is just an
  amount of game time, often longer than other effects' (1 day, 2 weeks). No "until the end of the encounter".
- **Q9. Knowledge of a map location** (DR6): marks the location on the player's map as known, showing what's there,
  without a walk (bug 48). *Proposed:* yes.
  *Answered (Loren):* agreed.
- **Q10. Withdrawing a discovery** (DR6): if the GM takes back a reveal, its grants are undone too (items removed,
  modifiers ended, the journal entry struck). *Proposed:* yes, as an event that reverses it.
  *Answered (Loren):* fine if easy, but it's error correction, not a common play case. So no discovery-specific
  withdrawal: it's the run's general undo of events (G0c), which reverses the reveal and its grants together.
  *Revised 2026-12-10 (Loren):* G0c has no undo. The GM corrects instead: retracting the reveal from a character and
  taking back what it granted, as ordinary events (G0c section 8).

**Reveal paths**
- **Q11. Several paths per discovery** (DR7): found by searching the desk, or told by the butler. *Proposed:* yes, any
  number; the first to succeed reveals it.
  *Answered (Loren):* agreed.
- **Q12. Proximity** (DR7): checked when a character's token comes within range, each with their own skill; a failed
  check retries the next time they come within range (like DR10). *Proposed:* yes.
  *Answered (Loren):* agreed.
  *Replaced 2026-12-16 (DR18):* no retry; each character rolls once at a check, and every other character gets their
  own roll.
- **Q13. NPC conversation and table play** (DR7): both are the GM revealing it by hand, with the NPC or the scene
  recorded as the reason. The app doesn't model conversations. *Proposed:* yes, for now.
  *Answered (Loren):* yes; the app will probably never model conversations.
- **Q14. Creature encounters** (DR10): attached to a creature type; "an encounter" is a creature of that type coming
  into a character's view, in or out of rounds. Attaching to one specific creature also allowed. *Proposed:* yes.
  *Answered (Loren):* agreed.

**Scope, naming and placement**
- **Q15. Names** (DR1): unique within the scope they're made in (a world, a campaign, a run). *Proposed:* yes.
  *Answered (Loren):* agreed.
- **Q16. Inherited discoveries** (DR2): a campaign or run can't change a discovery it inherited, only add its own;
  changes go upstream by change request (deferred). *Proposed:* yes.
  *Answered (Loren):* agreed.
  *Clarified (Loren, G0b review):* inherited discoveries are immutable: a child scope can't change or extend one. To
  qualify one, the GM adds a new discovery in their own scope that links to it.
- **Q17. Who creates discoveries in a run** (DR2): only the GM. *Proposed:* yes; players' own notes are a separate
  journal feature, if wanted.
  *Answered (Loren):* correct, but players can add notes to a discovery in their journal. **Follow-up Q17a:** are a
  player's notes copied when they share the discovery, and can the GM read them? Proposed: not copied; the GM can
  read them.
  *Answered (Loren):* agreed.
- **Q18. Placement** (DR9): one placement at most; shown on the map as a marker once discovered, hidden before.
  *Proposed:* yes.
  *Answered (Loren):* agreed.
