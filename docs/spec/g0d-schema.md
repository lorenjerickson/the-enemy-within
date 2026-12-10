# G0d. The PostgreSQL schema

**Status: approved by Loren, 2026-12-10.** Part of G0 ([greenfield-plan.md](../greenfield-plan.md)). The tables, keys, constraints and queries that hold the
approved model ([g0b-domain-model.md](g0b-domain-model.md)) and event store ([g0c-run-as-events.md](g0c-run-as-events.md)):
how the layer stack, versions and pins are stored and folded, how artifacts and their facets are kept, the links
table and its walks, the event store and snapshots, the run's and characters' projections, how tenancy is enforced,
the schema draft's open questions (b:29) answered, and every table of today's SQLite database mapped (plan, check 4).

**What this is and isn't.** Tables and their columns that matter, keys, constraints, indexes that shape the design,
row-level security, and the queries the model depends on (the fold, the graph walk, the append). Not the full DDL
(G1 writes it from this), not API shapes (G0e).

**Reading it:** rules are numbered D1, D2… In brackets, where a rule comes from: G0b (M13…), G0c (EV20…), a G0a
capability (A3…), the draft ([schema-draft.prisma](../schema-draft.prisma), `sd`), a backlog item (`b:`). Table
descriptions use a short form: `table (column, column…)`, **key** in bold, then constraints. Every table that holds
a world's data has `world_id` (D4) and it's left out of the column lists below unless it matters. Questions for
Loren are in section 14.

## 0. The language

These terms join G0b's and G0c's lists.

| Term | Meaning |
|---|---|
| Layer | One scope's place in the layer stack: a world, a campaign or a run (M13). One row per scope (D7). |
| Revision | One state of one artifact in one layer: the fields that layer sets for it, numbered per artifact per layer (D9). |
| Manifest | A version's list of which revision of each artifact it holds (D10). |
| Fold | Reading an artifact through a layer stack: each layer's revision merged over the one below, field by field (D12, M13). |
| Tombstone | A revision that says "removed in this layer" (D11). |

## 1. The shape in one page

- **One database, one schema, the world in every key.** Tenancy is the world key plus row-level security (EV45–EV48).
- **Authoring is revisions and manifests.** Every artifact's every edit in a layer is a revision row holding the
  fields that layer sets (whole for the layer that made it, sparse for layers that overlay it). Publishing a version
  writes a manifest: which revision of each artifact the version holds. Nothing is copied, and versions are immutable
  because revisions and manifests are never updated.
- **A fold is a merge of JSON objects.** An artifact's fields are a JSONB object; folding the stack is
  `world || campaign || run`, done in SQL or in code, with tombstones for removals.
- **What the database must enforce is typed.** Identity, scope, ownership, kind, name where it must be unique, and
  every reference that can be checked are real columns with keys and constraints. The rules' shapes (attributes,
  movement, an effect's rules) live in the fields object, validated by the domain's schemas, as the draft already
  decided (sd conventions).
- **Links are rows.** One links table, its rows in layers like revisions, walked by recursive SQL (M62–M64).
- **The event store is two tables and an index.** Streams and events, with positions; snapshots beside them.
- **The run's state is the run layer plus a handful of run tables,** all projections, updated in the append's
  transaction (EV20), all rebuildable.

## 2. Conventions

- **D1. PostgreSQL** 17 or later, in Docker locally (plan G1). Extensions: `pgcrypto` only if needed; no graph
  extension (question 3 of G0b).
- **D2. Identities are UUIDv7,** made by the server (EV5), globally unique and never reused (M15, b:52). Time-ordered,
  so indexes stay compact and an export's identities are recognized on another server (A9). Today's integer ids are
  mapped to new identities by the importer, which keeps the mapping (section 13).
- **D3. Names:** snake_case tables and columns; plural nouns are avoided (`artifact`, not `artifacts`). Times are
  `timestamptz`; **game time** is `bigint` seconds since the run's epoch (months and years: b:P2-D13).
- **D4. The world in every key.** Every table holding a world's data has `world_id`, first in its primary key or in a
  unique key, and every reference between such tables includes `world_id` (a composite foreign key), so a row can't
  point into another world (EV48, b:51).
- **D5. The toolkit:** schema, migrations and queries in TypeScript with **Drizzle** (approved, section 14, question 1), with
  plain SQL where the fold, the walk or row-level security need it.
- **D6. JSON shapes are versioned.** Every JSONB shape the rules read (an artifact's fields, an event's payload, a
  snapshot) carries the version of its schema, so an upcaster (EV43) or a migration knows what it's reading.

## 3. People, worlds and layers

- **D7. Accounts and scopes:**
  - `app_user` (**id**, email citext unique, auth0_subject unique nullable, created_at, removed_at) (M1, A2). Not in a
    world (EV45).
  - `user_role` (**user_id, role**) role ∈ player, gm, admin, spectator (M1). An admin count is checked by the service
    (never fewer than one, A4).
  - `invitation` (**id**, email, roles[], invited_by, created_at, sent_at, accepted_at) (M2, A3, J7). Making it makes
    the `app_user` in the same transaction.
  - `world` (**id**, gm_user_id, name, naming_theme, created_at) (M5, M27a). `world_id = id` for its own row.
  - `campaign` (**world_id, id**, name, pinned_world_version_id, created_at) (M7). The pin references
    `version (world_id, id)` and must be a version of the world's layer (checked by a constraint trigger, D10).
  - `run` (**world_id, id**, campaign_id, name, status ∈ set-up, playing, ended, ended_how, pinned_campaign_version_id,
    game_time, created_at) (M9, M11). `pinned_campaign_version_id` and `game_time` are projections (RunRebased,
    ClockAdvanced: EV37, EV41).
  - `layer` (**world_id, id**, kind ∈ world, campaign, run, scope_id, parent_layer_id) unique (world_id, kind,
    scope_id); a campaign layer's parent is its world's, a run layer's its campaign's (M13). Every revision, link and
    run row names its layer (M13: every write is tagged with its layer).
- **D8. Spectators admitted to a run:** `run_spectator` (**world_id, run_id, user_id**) (M4, question 7 of G0b).

## 4. Artifacts, revisions and versions

- **D9. Artifacts and revisions.**
  - `artifact` (**world_id, id**, kind, origin_layer_id, author_user_id, author_role ∈ gm, player, created_at) (M15,
    M3). The identity: never deleted, so nothing that names it can dangle. `kind` is one of G0b's kinds (item,
    creature, effect, action, profession, rank, script, location, level, each map part kind, terrain, placement,
    discovery, objective, character, faction, media, story…).
  - `revision` (**world_id, artifact_id, layer_id, number**, fields jsonb, gm_fields jsonb, shape_version, tombstone
    bool, name text generated from `fields->>'name'`, author_user_id, created_at) (M13, M16). The layer that made the
    artifact holds whole revisions; any other layer holds sparse ones (only the fields it changes). `gm_fields` holds
    the GM-only facet's fields (M16), so a player's read never selects that column (D24).
  - Constraints: a revision's layer is the artifact's origin layer or one descended from it (a world's artifact can
    be overlaid in its campaigns' and runs' layers; a run's artifact never appears in its campaign's, M13), checked by
    a constraint trigger. **Discoveries can't be overlaid** (M42): a revision of a discovery in a layer
    other than its origin is refused.
  - **Drafts:** a world's or campaign's draft is its latest revision of each artifact that no version's manifest
    holds yet; the GM sees it, nobody else does (M6).
- **D10. Versions and pins.**
  - `version` (**world_id, id**, layer_id, number, base_version_id, published_by, published_at) unique (layer_id,
    number) (M6, M8, A7). `base_version_id` is the campaign version's world pin when it's a campaign version.
  - `manifest_entry` (**world_id, version_id, artifact_id**, revision_layer_id, revision_number) (section 0: manifest).
    Publishing a version writes one entry per artifact the layer holds at that moment (its latest revision, or its
    tombstone). Entries are never updated or deleted: a version is immutable because nothing it points at can change.
  - A campaign's pin is `campaign.pinned_world_version_id`; a run's is `run.pinned_campaign_version_id`, which
    carries its world pin through `version.base_version_id` (M9).
- **D11. Removal.** Removing an artifact in a layer is a tombstone revision; the artifact row stays (D9). A tombstone
  in a lower layer that a higher layer still uses is a merge conflict at the next rebase (M10a).
- **D12. The fold.** Reading artifact A for a run with pins (Wv, Cv) and run layer R:

  ```sql
  -- one row per layer that has A, lowest first; jsonb || merges top-level fields, upper wins
  select coalesce(w.fields, '{}') || coalesce(c.fields, '{}') || coalesce(r.fields, '{}') as fields, ...
  from artifact a
  left join manifest_entry we on we.version_id = :Wv and we.artifact_id = a.id
  left join revision w on (w.layer_id, w.artifact_id, w.number) = (we.revision_layer_id, a.id, we.revision_number)
  left join manifest_entry ce on ce.version_id = :Cv and ce.artifact_id = a.id
  left join revision c on ...
  left join lateral (select * from revision where layer_id = :R and artifact_id = a.id
                     order by number desc limit 1) r on true
  where a.world_id = :world and a.id = :A
  ```

  The topmost tombstone wins over everything below it. Fields are merged at the top level only ("keyed by artifact
  and field", M13), so a character overriding `attributes` overrides the whole attributes object; where a finer
  grain matters (one attribute), the field's schema splits it into its own top-level fields. The same fold runs in
  code on cached immutable versions (EV49): a world or campaign version's folded artifacts can be cached forever,
  keyed by version, and only the run layer is read fresh.
- **D13. Merge conflicts** (M10a) need no extra storage: base, upstream and own are three revisions found by two
  manifests and the downstream layer. The GM's choices are part of the rebase's record (EV37: in a run, the
  RunRebased event; in a campaign, the draft revisions the choices write).
- **D14. What the database enforces on artifacts** (b:51, M15): the world key (D4); the kind (an enum); names unique
  where the model says so, by unique indexes on the origin revision's `name` (a unique index can't see a fold, so a
  rename in an upper layer is checked by the service): discoveries unique within their scope (Q15), scripts unique
  case aside within their world (B7);
  and references (D14a).
- **D14a. References live only in links, never in the JSON** (Loren, r:389: does JSON complicate content links?).
  If a reference were kept in the fields *and* as a link, the two could disagree. So:
  - an artifact's fields hold **no identities** of other artifacts: values and shapes only (weight, dice, an effect's
    rules, a hazard's shape). Every reference (a creature's actions, an action's grantor, a placement's creature, an
    item's container, a level's location, a discovery's subject) is a **link row** (D15), with foreign keys at both
    ends, in the same layer as the revision that made it. Reading an artifact returns its folded fields together with
    its folded links, so the engine and the screens see one object, as today;
  - **copies are not references**: where the model says a copy is taken (an effect copy on an item, M22; a journal
    entry's frozen copy, M47), the copy's fields are in the JSON and a "copied from" link records the source;
  - **text that mentions artifacts** (an assertion's statement, a description with links a player can follow: Q6)
    stores each mention as a token naming the artifact in the text, and the write that saves the text derives its
    "mentions" links from those tokens in the same transaction, replacing the revision's previous ones. The links are
    an index of the text, made by the only code path that writes it, so they can't drift; a mention of an artifact
    that doesn't exist (or isn't in the stack) is refused like any other bad reference (EV47).
  The shape validators (D6) reject any identity found in a field, so a reference can't sneak into the JSON.

## 5. The links table

- **D15. Links** (M62–M64):
  - `link` (**world_id, layer_id, id**, from_artifact_id, kind, to_artifact_id, attrs jsonb, gm_only bool, tombstone
    bool, number, created_by_event jsonb null) with foreign keys from both ends to `artifact (world_id, id)` (M18). A
    link is identified across layers by (from, kind, to): an upper layer can add one or tombstone one below it.
  - Authored links (world and campaign layers) are versioned like revisions: `manifest_link` (**world_id,
    version_id, link_id**). Run links ("knows", run-made relationships) are rows in the run layer, written by the
    projection of the run's events (M64).
  - Indexes on (world_id, from_artifact_id, kind) and (world_id, to_artifact_id, kind), so a walk goes either way.
- **D16. Walking the graph.** A view per stack, `links_in_stack(:Wv, :Cv, :R)`, unions the two manifests' links and the
  run layer's, minus tombstones; walks are recursive CTEs over it, behind the graph interface (M64), for example
  "everything the party knows about the Red Abbot":

  ```sql
  with recursive reach(id, depth) as (
    select :abbot, 0
    union
    select l.from_artifact_id, depth + 1 from links_in_stack(:Wv, :Cv, :R) l join reach on l.to_artifact_id = reach.id
    where l.kind in ('is about', 'mentions') and depth < 3)
  select ... from reach join links_in_stack(...) k on k.kind = 'knows' and k.to_artifact_id = reach.id ...
  ```

  Walks have a depth limit and run inside the caller's transaction and row-level security (D23).

## 6. Characters

- **D17. A character is an artifact** (kind character, M27) whose fields overlay its creature's: reading a
  character folds its creature through the stack, then the character through the stack, and merges the second over
  the first (the template layer of M13), plus what a player's character carries from run to run:
  - `player_character` (**world_id, character_id**, player_user_id nullable, status ∈ active, retired, fallen,
    current_run_id nullable, stream_id) (M28, M29). `current_run_id` is null in the Tavern (inferred, never set: it's
    the projection of JoinedRun and LeftRun, EV2). A player's character's own fields (name, overrides) are revisions
    in its world's layer, authored by the player.
  - `character_state` (**world_id, character_id, run_id nullable**, health_max, health, health_temp, strain jsonb,
    ranks jsonb, money, tags[], updated_position) (M33, M35). For a player's character, one row with `run_id` null:
    its state wherever it is (J6, EV21). For campaign and run characters, one row per run they're in (`run_id` set):
    the run's state for them (M28).
  - `item_instance` (**world_id, id**, item_artifact_id, holder_character_id, run_id nullable, container_instance_id
    nullable, slot, quantity, durability, equipped bool) (M34, b:M, b:44). Containers are item instances that others
    point at.
  - `effect_instance` (**world_id, id**, character_id, run_id nullable, effect_copy jsonb, source_artifact_id,
    rounds_left, ends_at_game_time, lasting bool) (M22, M33). Lasting ones carry `run_id` null, so they go with a
    player's character (J6; settles sd question 3).
  - `relationship` (**world_id, layer_id, from_id, to_id**, stance ∈ ally, enemy, neutral) and faction membership are
    link rows (D15), not tables (M32).
- **D18. Knowledge and the journal** (M46, M47):
  - "knows" is a link (character → discovery) in the layer it was learned in, with attrs (run, position, path,
    shared_from) (M62).
  - `reveal_attempt` (**world_id, run_id, id**, character_id, discovery_id, path, roll jsonb, dc, outcome, position)
    (M46, DR10), so retries work.
  - `journal_entry` (**world_id, id**, character_id, discovery_or_objective_id, frozen jsonb, learned_world_id,
    learned_campaign_id, learned_run_id, shared_from_character_id, position) (M47, Q3).
  - `journal_note` (**world_id, id**, journal_entry_id, text, author_user_id, edited_by_gm bool, updated_at) (Q17,
    Q17a). Not copied when an entry is shared.

## 7. The event store

- **D19. Streams and events** (EV1–EV5, EV11):
  - `stream` (**world_id, id**, kind ∈ run, character, run_id nullable, character_id nullable, last_position,
    closed bool) with exactly one of run_id or character_id set (a CHECK) (EV1, EV2).
  - `event` (**world_id, stream_id, position**, type, type_version, recorded_at, game_time, session_id, actor_id,
    given_by_user_id, idempotency_key, correlation_id, cause_position, layer_id, payload jsonb, gm_payload jsonb,
    look jsonb) (EV11, EV12, EV14). Append-only: no update or delete is granted on it to the application's database
    role (D23). Unique (world_id, stream_id, idempotency_key) gives EV9.
  - `event_touch` (**world_id, stream_id, position, artifact_id**) (EV4), indexed by (world_id, artifact_id,
    stream_id, position) for a character's history and the GM's log by actor.
  - `event_witness` (**world_id, stream_id, position, character_id**, how ∈ saw, heard, result) (EV13), indexed by
    character for playback and "Previously on…".
- **D20. Appending** (EV7, EV8): in one transaction, `select ... from stream where id = :s for update` (the per-run
  lock, so every server's commands for a run take their turn: EV8a), check `last_position` against the expected
  one, insert the events at `last_position + 1…`, insert touches and witnesses, update projections (D22), update
  `last_position`, commit. Partitioning `event` by world (list) or by hash of stream is left until the table's size
  asks for it (EV48).
- **D21. Snapshots** (EV24–EV27): `snapshot` (**world_id, stream_id, position**, rules_version, pins jsonb, state
  bytea (compressed JSON), digest, digest_version, bytes, took_ms, created_at). Superseded snapshots are kept for the
  last few sessions and then pruned; the events they came from never are. Rebuild metrics (EV24) go to monitoring,
  not tables.

## 8. The run's projections

- **D22. The run's state** (M52, EV19), every row naming its run's layer or run, all rebuilt from the stream:
  - **the run layer's revisions and links** (D9, D15): the run's own overlays of definitions (a door's open and
    locked, a light's on, a hazard's active and spent, terrain's traits, a tile moved: M39) and the artifacts made in
    play (characters, map parts, discoveries, improvisations: M40). Run values are just the run layer's fields, so
    "starting value and run value" (M39) is the fold, with no extra tables;
  - `token` (**world_id, run_id, character_id**, level_id, x_ft, y_ft, facing, hidden bool) (M41, M32: one presence,
    so the key is the character); `placeholder` (**world_id, run_id, character_id, level_id**, x_ft, y_ft) (M32);
  - the **roster** is a query: the run's living characters with no token (M28), not a table;
  - `fog` (**world_id, run_id, character_id, level_id**, explored geometry bytea) (E6, s:28);
  - `standing_order` (**world_id, run_id, character_id**, mode, target_character_id) (E4);
  - `token_status` (**world_id, run_id, id**, character_id, status jsonb, ends_at_game_time) (sd run_token_statuses);
  - `lingering_harm` (**world_id, run_id, character_id, hazard_id**, level, updated_game_time) (M38);
  - `aura_pass` (**world_id, run_id, character_id, effect_instance_id**) (s:37);
  - `session` (**world_id, run_id, id**, opened_game_time, begun_at, ended_at, summary) and `session_member`
    (**world_id, session_id, user_id**, state ∈ present, gm-plays, left-out) (M14, M54);
  - `encounter` (**world_id, run_id, id**, level_id, status) and `encounter_member` (**world_id, encounter_id,
    character_id**, initiative) (M58);
  - `round` (**world_id, run_id, id**, encounter_id, number, phase ∈ planning, resolving, paused, playback, done,
    seed, countdown_started_at) and `plan` (**world_id, round_id, character_id**, steps jsonb, dice jsonb, ready bool)
    (M59); plans are readable only by their planner and the GM until the round resolves (D24);
  - `roll_request` (**world_id, run_id, id**, for_character_id, asked_by ∈ gm, rules, cause jsonb, type, bonuses,
    advantage, visibility, queue_place, settled_position) (M57, 13.6 of G0c);
  - `timer` (**world_id, run_id, name**, started_game_time, duration), `on_trigger` (**world_id, run_id, id**,
    condition, action, armed bool), `script_var` (**world_id, run_id, key**, value jsonb) (M61);
  - `objective_state` (**world_id, run_id, objective_id**, status, revealed, details_revealed, assigned_to jsonb,
    deadline_game_time) (M48);
  - `improvisation` is an artifact made in the run (M23a), its ask, ruling and outcome in its revision fields;
  - `acting_as` (**world_id, run_id, user_id**, character_id nullable) and `control_lent` (**world_id, run_id,
    character_id**, user_id) for the GM's view and lent hirelings (M55, s:17);
  - nothing for walks in progress, pings, link prompts, map effects played once or the plan clock: they're events
    and updates (EV23), not state (sd: "become WebSocket messages, with no table").
- **D22a. Usage** (EV52): `usage` (**world_id, day, kind**, count, bytes, cost) for OpenAI calls, media bytes and runs
  in session, written by the services that spend them, no caps by default (G0c question 6).

## 9. Media

- **D22b. Media** (M26, G6): `media_asset` (**world_id, id**, kind ∈ image, audio, video, usage, storage_key,
  content_type, bytes, created_by) as an artifact (its `artifact` row, kind media). The bytes are in object storage
  (G6); the row is what everything references, so a replay shows the portrait a character had then (s:78).

## 10. Tenancy and access in the database

- **D23. Roles and row-level security** (EV48, M4):
  - the application connects as a role that owns nothing and can't bypass row-level security; migrations run as
    another;
  - every transaction begins with `set local app.world_id`, `app.user_id` and `app.as` (gm, player, spectator,
    admin), from the address proved by the service (EV47);
  - every world table has a policy `world_id = current_setting('app.world_id')::uuid`; tables players read get a
    second policy limiting rows to what their character may see where that's a row-level question (their own
    journal, notes, plans before resolution, their own character state). Column-level facets (D24) are handled by
    views;
  - `event` grants insert and select only, never update or delete (D19);
  - admins (EV55) reach `app_user`, `user_role`, `invitation`, `usage` and operational views, and no world's content
    tables unless they're also that world's GM or a player in it.
- **D24. Player-facing views.** For each table with a GM-only part (`revision.gm_fields`, `event.gm_payload`, links
  with `gm_only`), a view without it; the player's and spectator's database role reads the views, never the base
  tables, so a GM-only fact can't leave the database on a player's request even by a coding mistake (M16).

## 11. The schema draft's open questions (b:29)

1. **Presence and off-map creatures** (sd 1): one token per character per run (D22, key on character); a character
   leaving a level by a link leaves its encounter (E5, M58); off-map is "no token" (the roster), so a token's level
   is never null.
2. **Rarity and quality** (sd 2): two fields with their own scales (M19, b:25; Loren, 2026-12-10): **rarity**
   mundane, uncommon, rare, legendary, unique; **quality** crude, common, fine, exquisite, masterwork. The two are
   independent (Loren: an exquisite blade can be uncommon), so nothing correlates them, and each has a neutral
   default (rarity mundane, quality common) for new items. Today's one field mixes both, so the importer maps each
   value to **the one axis it was about** and gives the other its default; the GM sets the other afterwards:

   | Today | Rarity | Quality |
   |---|---|---|
   | unique | unique | common (default) |
   | legendary | legendary | common (default) |
   | epic | rare | common (default) |
   | fine | mundane (default) | fine |
   | common | mundane (default) | common (default) |
   | ramshackle | mundane (default) | crude |
3. **Lasting effects** (sd 3): on the character, `effect_instance.lasting` with `run_id` null (D17, M33, J6).
4. **Lists of ids** (sd 4): none are kept as lists. What were lists (activatedOn, seenBy, firedFor, targets, waiting)
   are rows: witnesses (D19), link rows, `roll_request`, `encounter_member` (D22), each with foreign keys.

## 12. Tracing back: every table to the model

Every table above names the rules it holds; every G0b rule that keeps data has a table:

| G0b | Tables |
|---|---|
| M1–M4 people and rights | app_user, user_role, invitation, run_spectator; row-level security (D23) |
| M5–M14 scopes, versions, pins, layers, sessions | world, campaign, run, layer, version, manifest_entry, session, session_member |
| M15–M18 artifacts, facets, knowledge, references | artifact, revision (fields, gm_fields), link |
| M19–M26 the catalogue | artifact and revision by kind; media_asset |
| M27–M35 characters and the actor | artifact (character), player_character, character_state, item_instance, effect_instance, link (relationships, factions); the actor is never stored (M31) |
| M36–M41 maps, terrain, tokens | artifact and revision by kind (levels, map parts, terrain, placements); run layer revisions (run values); token, placeholder |
| M42–M49 discoveries, objectives, knowledge, journal | artifact and revision (discovery, objective), link (knows, is about, mentions, qualifies…), reveal_attempt, journal_entry, journal_note, objective_state |
| M50–M53 the event store | stream, event, event_touch, event_witness, snapshot |
| M54–M59 play | session, session_member, acting_as, control_lent, roll_request, encounter, encounter_member, round, plan, token_status, standing_order, fog, lingering_harm, aura_pass |
| M60–M61 scripts | artifact (script), timer, on_trigger, script_var |
| M62–M64 the graph | link, manifest_link, links_in_stack |

## 13. Today's data, mapped (the importer's specification, F8)

Every table in today's SQLite database (90, from `apps/web/lib/db` and `lib/`), where it goes. Today's integer ids
become UUIDv7 identities, with a mapping table kept by the importer (`import_map (source_table, source_id,
artifact_id)`) so a second import of the same data recognizes it (A9). Today's **versions** (`world_versions`,
`campaign_versions` and the `<table>_v` copies) become versions with manifests, each copied row a revision. Today's
**runs have no event history**: each imported run's stream begins with one `RunImported` event carrying the run's
state at import as its outcome, followed by a snapshot (an addition to G0c 13.1, flagged for Loren). Tables that only
existed during a migration (`*_new`, `*_by_run`, `migrations_done`, `seeded_effects`) carry no data of their own.

| Today | New |
|---|---|
| users, user_roles | app_user, user_role (passwords dropped: Auth0, A2); emails from the importer's account map, unmapped users become unclaimed accounts (G0e API-6a) |
| logins | dropped (Auth0 sessions) |
| worlds, world_versions | world, layer, version, manifest_entry |
| campaigns, campaign_versions | campaign, layer, version, manifest_entry |
| runs | run, layer, stream (RunImported) |
| items, creatures, effects, actions, professions, ranks, rank_advancements, rank_items, rank_modifiers | artifact + revision by kind; grants as links (action → grantor; rank → item) |
| library_scripts | artifact (script) + revision |
| locations, map_levels, level_hidden_layers | artifact (location, level) + revision; hidden layers in the level's fields |
| map_structures, map_tiles, light_sources, map_notes, map_controls, map_vfx, positional_sounds, ambient_sounds, ambient_clips, level_ambient, map_triggers, hazards (run_id null), map_placements, world_party_start | artifact (each map part kind, terrain where a hazard was really terrain: oil, water, ice) + revision; links (inside, placed as, leads to) |
| hazards (run_id set) | run layer artifacts (run-made, M40) |
| map_secrets, discoveries, discovery_links | artifact (discovery) + revision; links (contradicts, reinforces, attached to); secrets become placed discoveries (G0a D12) |
| objectives | artifact (objective) + revision |
| assets | media_asset + artifact (media) |
| campaign_characters | artifact (character) in the campaign layer + revision |
| player_characters, player_container_items | artifact (character) + player_character + character_state + item_instance |
| run_characters | run-made characters (artifact in the run layer) or the run's character_state for a campaign character |
| run_container_items | item_instance (run_id set) |
| run_tokens | token |
| run_structures, run_switches, run_triggers, run_secrets | run layer revisions (doors, lights and effects switched, triggers sprung and found, secrets revealed) |
| run_discoveries, run_journal_entries | link (knows), journal_entry |
| run_objectives, run_objective_characters | objective_state |
| effect_instances (today's, any name), run_effect_instances | effect_instance |
| run_strain | character_state.strain |
| run_token_statuses | token_status |
| run_token_hidden | token.hidden |
| run_token_follows | standing_order |
| run_token_exposures | the actor's exposure is recomputed from sources (M31): dropped |
| run_aura_passes | aura_pass |
| run_sightings | fog |
| run_encounters | encounter, encounter_member |
| run_round_plans, run_plan_clock | round, plan (a round in progress at import is imported as planning) |
| run_roll_requests | roll_request |
| run_assists | an open Assisted carried as the request's advantage, else dropped |
| run_improvisations | artifact (improvisation) in the run layer |
| calendar | run.game_time |
| timers | timer |
| game_vars | script_var |
| script_triggers | on_trigger |
| game_sessions, session_members, session_presence | session, session_member (presence is live state, not imported) |
| session_events | the run's RunImported event carries them as its history notes |
| run_gm_view | acting_as / the GM's view (not imported) |
| run_token_walks, run_pings, run_link_prompts, run_map_fx | not state: dropped (EV23) |

## 14. Questions for Loren

1. **The database toolkit** (plan: G0 decides it). The candidates are Prisma (the draft's), Drizzle and Kysely.
   *Proposed:* **Drizzle**: schema and migrations in TypeScript, an SQL-shaped query builder, row-level security
   policies declared with the schema, and plain SQL where needed (the fold, the walk). Prisma is the most "buy", but
   row-level security per transaction, JSONB merging and recursive walks all fight its model; Kysely is an excellent
   query builder but has no schema or migrations of its own. Comparisons:
   [Drizzle vs Prisma (Bytebase)](https://bytebase.com/blog/drizzle-vs-prisma),
   [Kysely vs Drizzle (Marmelab)](https://marmelab.com/blog/2025/06/26/kysely-vs-drizzle.html).
   *Answered (Loren, 2026-12-10):* Drizzle approved.
2. **Artifacts as one table of revisions with JSON fields, rather than a table per kind** (D9). This departs from the
   plan's wording ("tiers as tables: world_, campaign_, run_, player_") and from the draft's table per kind.
   *Proposed:* one `artifact` and one `revision` table, with the rules' shapes in JSONB validated by the domain's
   schemas, because the approved model makes every kind layer the same way (M13: any field overridable, sparse
   overlays, folds, merge conflicts, change requests later). A table per kind per tier would be about 25 kinds × 3
   tiers of near-identical tables and three copies of the fold. What the database must enforce stays typed (D14):
   world, layer, kind, names, and every reference as a foreign-keyed link (D14a). What it costs elsewhere:
   - **validation** of the fields moves to the domain's schemas (zod, per kind and shape version), run on every write;
     the database checks only the typed columns. Key invariants can still get CHECK constraints on JSON expressions
     where they matter (a health maximum never negative);
   - **changing a shape** is no `ALTER TABLE`: revisions are immutable, so old versions keep their old shapes and are
     upcast as they're read, like events (EV43). That's one more set of upcasters to keep, for authored data;
   - **queries on a field** (all items heavier than 10 lb) are JSON expressions, indexed with expression or GIN
     indexes where a screen needs them; ad hoc reporting in SQL is clumsier than with columns;
   - **Drizzle** types each kind's fields with a TypeScript type per kind (a union on `kind`), so code stays typed;
   - **in return:** one fold, one merge-conflict comparison, one export and import path and one change-request path
     for every kind, sparse overlays that stay small, and no table to add when a kind is added (a background, b:28).
   *Answered (Loren, 2026-12-10):* approved.
3. **Today's rarity values mapped to the new scales** (section 11, item 2; scales from Loren, 2026-12-10). *Proposed:*
   the table there, editable after import.
   *Answered (Loren, 2026-12-10):* approved.
4. **`RunImported`** (section 13): an addition to the approved G0c, so today's runs can be imported without the
   history they never recorded. *Proposed:* yes, as described.
   *Answered (Loren, 2026-12-10):* approved; added to G0c 13.1.
