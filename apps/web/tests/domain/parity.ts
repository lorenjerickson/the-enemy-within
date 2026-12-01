/**
 * Compile-time parity between the domain model (@tew/domain) and the app's own types, checked by tsc (pnpm typecheck):
 * the domain type, with its ids' brands removed and its names written as the app writes them (camelCase → snake_case),
 * must be exactly the app's type. Deliberate differences are named in each check (a boolean where the app keeps 0 / 1;
 * one field for the app's several). Phase 2 replaces the app's types with the domain's, and these checks go.
 */
import type { z } from "zod";
import type * as D from "@tew/domain";
import type { Action, Character, Creature, Item } from "@/lib/db/catalog";
import type { ActionOwnerColumn } from "@/lib/db/catalog";
import type { Affliction, Condition, Effect, EffectDef, Lifecycle, Modifier } from "@/lib/conditions";
import type { Location, MapLevel, MapStructure, MapTile, PartyStart } from "@/lib/db/maps";
import type { LightSource, MapControl, MapEffect, MapNote } from "@/lib/db/mapThings";
import type { MapSecret } from "@/lib/db/story";
import type { AmbientClip, AmbientSound, Asset, PositionalSound } from "@/lib/db/media";
import type { MapBackground, MapGrid, MapImage, TemplateColors } from "@/lib/maps";
import type { RollTweak, Status } from "@/lib/status";
import type { Allegiance } from "@/lib/sides";
import type { StandingMode } from "@/lib/db/tokens";
import type { Hazard } from "@/lib/hazards";
import type { MapTrigger, TriggerOutcome } from "@/lib/triggers";
import type { Discovery, JournalEntry, Objective } from "@/lib/story";
import type { ScriptTrigger, VarValue } from "@/lib/db/story";
import type { Timer } from "@/lib/db/calendar";
import type { GameSession } from "@/lib/db/sessions";
import type { RollAction, RollRequest } from "@/lib/db/rolls";
import type { RolledPart, RollSpec } from "@/lib/rolls";
import type { EncounterRow } from "@/lib/db/encounters";
import type { GearAction, PlanStep, Put, Refit, StepDice } from "@/lib/roundPlan";
import type { AreaSpec } from "@/lib/aoe";
import type { ActionStatuses } from "@/lib/status";
import type { Targeting } from "@/lib/sides";
import type { Template } from "@/lib/templates";
import type { Agreed, ImproviseOutcome, ImproviseRoll, Improvisation } from "@/lib/improvise";

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
/** The same fields, each assignable both ways (structural sameness: strict Equal trips over how mapped types are spelled). */
type Same<A, B> = Equal<keyof A, keyof B> extends true ? ([A] extends [B] ? ([B] extends [A] ? true : false) : false) : false;
type Expect<T extends true> = T;

/** A branded id as the plain number the app uses; recursively through objects and arrays. */
type Unbrand<T> = T extends z.core.$brand<string> ? (T extends number ? number : T extends string ? string : T)
  : T extends (infer E)[] ? Unbrand<E>[]
  : T extends object ? { [K in keyof T]: Unbrand<T[K]> }
  : T;
type CamelToSnake<S extends string> = S extends `${infer H}${infer R}` ? `${H extends Lowercase<H> ? H : `_${Lowercase<H>}`}${CamelToSnake<R>}` : S;
type SnakeKeys<T> = { [K in keyof T as K extends string ? CamelToSnake<K> : K]: T[K] };
/** Unbrand and snake_case all the way down (union members, nested objects, arrays). */
type Deep<T> = T extends z.core.$brand<string> ? (T extends number ? number : T extends string ? string : T)
  : T extends (infer E)[] ? Deep<E>[]
  : T extends object ? { [K in keyof T as K extends string ? CamelToSnake<K> : K]: Deep<T[K]> }
  : T;
/** Deep, but keeping the camelCase of fields the app already says the domain's way (modifiers move field by field, E2). */
type DeepKeeping<T, Keep extends string> = T extends z.core.$brand<string> ? (T extends number ? number : T extends string ? string : T)
  : T extends (infer E)[] ? DeepKeeping<E, Keep>[]
  : T extends object ? { [K in keyof T as K extends Keep ? K : K extends string ? CamelToSnake<K> : K]: DeepKeeping<T[K], Keep> }
  : T;
/** Omits a key from every member of a union. */
type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** Every member of two unions (by `kind`) the same. */
type SameByKind<A extends { kind: string }, B extends { kind: string }> = Equal<A["kind"], B["kind"]> extends true
  ? (false extends { [K in A["kind"]]: Same<Extract<A, { kind: K }>, Extract<B, { kind: K }>> }[A["kind"]] ? false : true)
  : false;

/**
 * The domain type `Dom` as the app writes it equals the app's type `App`, but for `Differ` (on both sides, compared
 * by name only), `DomOnly` and `AppOnly` (fields one side has and the other doesn't).
 */
type Parity<Dom, App, Differ extends string = never, DomOnly extends string = never, AppOnly extends string = never> =
  Same<Omit<SnakeKeys<Unbrand<Dom>>, Differ | DomOnly>, Omit<App, Differ | AppOnly>> extends true
    ? ([Differ] extends [keyof SnakeKeys<Dom> & keyof App] ? true : false)
    : false;

export type Checks = [
  Expect<Parity<D.Item, Item>>,
  Expect<Parity<D.CreatureKind, Creature>>, // the app's "creature" is the catalogue's creature kind
  // A character: the domain's player and world; `startedFrom` is the app's `started_from` (with its joined name).
  Expect<Parity<D.Character, Character, never, "player_id" | "world_id", "started_from_name">>,
  // Action: booleans for the app's 0 / 1; one `grantedBy` for the app's three owner columns; `effects` where the app still says `conditions` (D5b).
  Expect<Parity<D.Action, Action, "split" | "save_half" | "area_lasts", "granted_by" | "effects", ActionOwnerColumn | "conditions">>,
  // Effects. Modifiers member by member (the app's `given`, the effect filled in when read, isn't the domain's).
  // Fields the app already says the domain's way: trigger fields (E2a), modifiers' own saves (E2b), damage types (E2c).
  Expect<SameByKind<DeepKeeping<D.Modifier, "conditionOn" | "saveHalves" | "damageTo" | "amountMod" | "savePct" | "saveAttr" | "saveDc" | "damageType">, DistOmit<Modifier, "given">>>,
  // The lifecycle is the domain's (since E1); field by field, since the app's Lifecycle leaves defaulted fields optional.
  Expect<Same<Partial<Unbrand<D.Lifecycle>>, Partial<Lifecycle>>>,
  Expect<Same<Partial<Omit<Unbrand<D.Effect>, "modifiers">>, Partial<Omit<Effect, "modifiers">>>>,
  // The app's Condition (an effect as it landed, its rules as a list) is the domain's Effect (one list of modifiers).
  Expect<Same<Partial<Omit<Unbrand<D.Effect>, "modifiers" | "duration">>, Partial<Omit<Condition, "effects">>>>,
  Expect<Parity<D.EffectRules, EffectDef, "modifiers">>,
  // An effect instance (the app's Affliction): its effect (the app's Condition, above) and rounds left; the app's row id and its old save count aren't the domain's.
  Expect<Parity<D.EffectInstance, Affliction, never, "effect" | "rounds_left", "id" | "saved" | "condition" | "left">>,
  Expect<Same<D.EffectInstance["roundsLeft"], Affliction["left"]>>,
  // Maps: a world definition plus the campaign overlay's state (without its link ids) is the app's one record. Booleans for 0 / 1;
  // the domain's level and owner links; the app's joined-in names and urls.
  Expect<Parity<D.Location, Location, never, "world_id">>,
  Expect<Parity<D.Level, MapLevel, "hide_walls", "map_image" | "template_colors", "mapImage" | "templateColors">>,
  Expect<Same<Unbrand<D.MapImage>, MapImage>>, Expect<Same<Unbrand<D.TemplateColors>, TemplateColors>>, Expect<Same<Unbrand<D.MapBackground>, MapBackground>>, Expect<Same<Unbrand<D.MapGrid>, MapGrid>>,
  Expect<Parity<D.Structure & State<D.StructureState, "structureId">, MapStructure, "open" | "locked", "level_id", "target_name">>,
  Expect<Parity<D.Light & State<D.LightState, "lightId">, LightSource, "flicker", "level_id" | "on", "enabled">>,
  Expect<Parity<D.MapEffect & State<D.MapEffectState, "mapEffectId">, MapEffect, never, "level_id" | "on", "enabled">>,
  Expect<Parity<D.Secret & State<D.SecretState, "secretId">, MapSecret, "revealed", "level_id">>,
  Expect<Parity<D.MapTile, MapTile, never, "level_id", "name" | "url">>,
  Expect<Parity<D.MapNote, MapNote, never, "level_id">>,
  Expect<Parity<D.MapControl, MapControl, never, "level_id">>,
  Expect<Parity<D.PartyStart, PartyStart, never, never, "location_id" | "location" | "level">>,
  Expect<Parity<D.Asset, Asset, never, "owner">>,
  Expect<Parity<D.AmbientSound, AmbientSound, "clips", "level_id">>,
  Expect<Parity<D.AmbientClip, AmbientClip, never, never, "name" | "url">>,
  Expect<Parity<D.PositionalSound, PositionalSound, "loop", "level_id", "name" | "url">>,
  // Tokens. The app's MapToken is a read model (names and art joined from creatures and characters), so only what it's made of is checked here;
  // Phase 2's token repository maps it. A status's effects are the app's own Condition (0 / 1 flags; checked above).
  Expect<Same<D.Allegiance, Allegiance>>,
  Expect<Same<D.StandingOrder["mode"], StandingMode>>,
  Expect<SameByKind<Deep<D.RollTweak>, RollTweak>>,
  Expect<Parity<D.Status, Status, never, "effects", "conditions">>,
  // Hazards and map triggers (the app keeps these in camelCase already). Compared field by field (the domain's defaults
  // make optional fields required). The domain's place (location, level, shape as one value) and owner for the app's
  // area and `drawn`; a trigger's area in the hazards' shape (AreaAt) where the app keeps its drawn shape; effects with
  // booleans; null for "not activated yet" where the app leaves it out; a "hazard" outcome (activate / deactivate) where
  // the app says "area" (on / off / set off). The activate vocabulary (Loren) where the app says set off, sprung, off,
  // springs: the same values under the domain's names, checked one by one below.
  Expect<SameFields<Unbrand<D.Hazard & State<D.HazardState, "hazardId">>, Hazard, "activeUntil", "owner" | "place" | "effects" | HazardRenamed, "area" | "drawn" | "setOffBy" | "byTrigger" | "off" | "sprung" | "conditions">>,
  Expect<Same<D.Hazard["activatedBy"], NonNullable<Hazard["setOffBy"]>>>, Expect<Same<D.HazardState["deactivated"], NonNullable<Hazard["off"]>>>, Expect<Same<Unbrand<D.HazardState["activatedOn"]>, NonNullable<Hazard["sprung"]>>>,
  Expect<SameFields<Unbrand<D.MapTrigger & State<D.TriggerState, "triggerId">>, MapTrigger, "outcomes", "place" | "firesWhen" | "firedFor", "area" | "springs" | "sprung">>,
  Expect<Same<D.MapTrigger["firesWhen"], MapTrigger["springs"]>>, Expect<Same<Unbrand<D.TriggerState["firedFor"]>, MapTrigger["sprung"]>>,
  Expect<SameByKind<Unbrand<Exclude<D.TriggerOutcome, { kind: "hazard" }>>, Exclude<TriggerOutcome, { kind: "area" }>>>,
  // Story: each belongs to a story (or a campaign); where a discovery is found as one value for the app's three columns (and its
  // joined name); whom an objective is for (the app keeps them apart); booleans for 0 / 1.
  Expect<Parity<D.Discovery, Discovery, "found", "story_id" | "found_with", "found_with_location_id" | "found_with_character_id" | "found_with_item_id" | "owner_name">>,
  Expect<Parity<D.Objective, Objective, "revealed" | "details_revealed", "story_id" | "character_ids">>,
  Expect<Parity<D.JournalEntry, JournalEntry, never, "campaign_id">>,
  Expect<Parity<D.ScriptTrigger, ScriptTrigger, never, "campaign_id">>,
  Expect<Same<D.VarValue, VarValue>>,
  Expect<Parity<D.Timer, Timer, never, "campaign_id">>,
  // Sessions and rolls: a session's campaign; `purpose` for the app's `action` (not an action: what the roll is for; the old
  // trap saves the app still settles aren't the domain's); an encounter's campaign, level and initiative waiting list.
  Expect<Parity<D.GameSession, GameSession, never, "campaign_id">>,
  Expect<Same<Unbrand<D.RollSpec>, RollSpec>>, Expect<Same<Unbrand<D.RolledPart>, RolledPart>>,
  Expect<SameByKind<Unbrand<D.RollPurpose>, Exclude<RollAction, { kind: "trapSave" }>>>,
  Expect<Parity<D.RollRequest, RollRequest, never, "purpose", "action">>,
  Expect<Parity<D.Encounter, EncounterRow, "order", "campaign_id" | "level_id" | "waiting">>,
  Expect<Same<Deep<D.Encounter["order"]>, EncounterRow["order"]>>,
  // Round plans. A usable action is the app's GearAction (an action as the actor can use it now); statuses carry effects (0 / 1 flags in
  // the app, checked above). An action step compared without its `use` (checked on its own). An improvisation's campaign; a placed
  // hazard's settings in the domain's hazard terms (the app's lasting-area fields), so its "area" and "effect" outcomes by name only.
  Expect<SameFields<Unbrand<D.UsableAction>, GearAction, "statuses">>,
  Expect<Same<D.AreaSpec, AreaSpec>>, Expect<Same<D.Targeting, Targeting>>, Expect<SameFields<D.ActionStatuses, ActionStatuses, "self" | "target">>,
  Expect<Same<Unbrand<D.Refit>, Refit>>, Expect<Same<Unbrand<D.Put>, Put>>, Expect<Same<D.StepDice, StepDice>>,
  Expect<Same<Extract<D.PlanStep, { kind: "move" }>, Extract<PlanStep, { kind: "move" }>>>,
  Expect<Same<Unbrand<Omit<Extract<D.PlanStep, { kind: "action" }>, "use">>, Omit<Extract<PlanStep, { kind: "action" }>, "use">>>,
  Expect<Same<D.Template, Template>>, Expect<Same<D.ImproviseRoll, ImproviseRoll>>,
  Expect<SameByKind<Unbrand<Exclude<D.ImproviseOutcome, { kind: "effect" | "area" | "map" }>>, Exclude<ImproviseOutcome, { kind: "effect" | "area" | "map" }>>>,
  Expect<SameFields<D.Agreed, Agreed, "success" | "failure">>,
  Expect<Parity<D.Improvisation, Improvisation, "agreed", "campaign_id">>,
];
type HazardRenamed = "activatedBy" | "activatedByTrigger" | "deactivated" | "activatedOn";
/** The same field names (but for those named), each the same type, optionality aside. */
type SameFields<Dom, App, Differ extends string = never, DomOnly extends string = never, AppOnly extends string = never> =
  Equal<Exclude<keyof Dom, DomOnly>, Exclude<keyof App, AppOnly>> extends true
    ? Same<Partial<Omit<Dom, Differ | DomOnly>>, Partial<Omit<App, Differ | AppOnly>>>
    : false;
/** A campaign overlay's state, without its link ids (campaignId, and the thing's id). */
type State<T, Link extends keyof T> = Omit<T, "campaignId" | Link>;
