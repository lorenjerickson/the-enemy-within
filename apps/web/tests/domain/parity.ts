/**
 * Compile-time parity between the domain model (@tew/domain) and the app's own types, checked by tsc (pnpm typecheck):
 * the domain type, with its ids' brands removed and its names written as the app writes them (camelCase → snake_case),
 * must be exactly the app's type. Deliberate differences are named in each check (a boolean where the app keeps 0 / 1;
 * one field for the app's several). Phase 2 replaces the app's types with the domain's, and these checks go.
 */
import type { z } from "zod";
import type * as D from "@tew/domain";
import type { Action, Character, Creature, Item, Profession, Rank } from "@/lib/db/catalog";
import type { ActionOwnerColumn } from "@/lib/db/catalog";
import type { EffectInstance as AppEffectInstance, Effect, EffectDef, Lifecycle, Modifier } from "@tew/engine/effects";
import type { Location, MapLevel, PartyStart } from "@/lib/db/maps";
import type { MapStructure, MapTile } from "@/lib/structures";
import type { LightSource, MapControl, MapVfx, MapNote } from "@/lib/db/mapThings";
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
  Expect<Same<Unbrand<D.Item>, Item>>, // the domain's fields (since I1)
  Expect<Same<Unbrand<D.Creature>, Creature>>, // the domain's fields (since C1)
  Expect<Same<Unbrand<D.Profession>, Profession>>,
  Expect<Same<Unbrand<D.Rank>, Rank>>, // the domain's fields (since A4a; professionId)
  // A character: a creature's fields (the domain's, since C1), plus where it started from (the app's `started_from`, with its joined name).
  Expect<Same<Pick<Unbrand<D.Character>, Exclude<keyof Creature, "id">>, Pick<Character, Exclude<keyof Creature, "id">>>>,
  Expect<Same<Unbrand<D.Character>["startedFrom"], Character["started_from"]>>,
  // Action: the domain's fields and booleans (since A1, A1b), but one `grantedBy` for its three owner columns (A2).
  Expect<Same<Omit<Unbrand<D.Action>, "effects" | "grantedBy">, Omit<Action, "effects" | ActionOwnerColumn>>>,
  Expect<Same<keyof D.Action["effects"][number], keyof Action["effects"][number]>>, // its effects' fields (ids branded, copies the domain's Effect)
  // Effects. Modifiers member by member (the app's `given`, the effect filled in when read, isn't the domain's).
  // Every modifier field is the domain's (E2).
  Expect<SameByKind<Unbrand<D.Modifier>, DistOmit<Modifier, "given">>>,
  // The lifecycle is the domain's (since E1); field by field, since the app's Lifecycle leaves defaulted fields optional.
  Expect<Same<Partial<Unbrand<D.Lifecycle>>, Partial<Lifecycle>>>,
  Expect<Same<Partial<Omit<Unbrand<D.Effect>, "modifiers">>, Partial<Omit<Effect, "modifiers">>>>,
  // An effect as it landed is the same Effect (since E3b-3: the app's Condition is gone).
  Expect<Parity<D.EffectRules, EffectDef, "modifiers">>,
  // An effect instance: the domain's fields (since E3a); its effect is the Effect above. The app's row id isn't the domain's.
  Expect<Same<Omit<Unbrand<D.EffectInstance>, "effect">, Omit<AppEffectInstance, "effect" | "id">>>,
  // Maps: a world definition plus the campaign overlay's state (without its link ids) is the app's one record. Booleans for 0 / 1;
  // the domain's level and owner links; the app's joined-in names and urls.
  Expect<Same<Omit<Unbrand<D.Location>, "worldId">, Location>>, // the domain's names (since A1a); one world until Phase 5
  Expect<Same<Unbrand<D.Level>, MapLevel>>, // the domain's names (since A1b)
  Expect<Same<Unbrand<D.MapImage>, MapImage>>, Expect<Same<Unbrand<D.TemplateColors>, TemplateColors>>, Expect<Same<Unbrand<D.MapBackground>, MapBackground>>, Expect<Same<Unbrand<D.MapGrid>, MapGrid>>,
  Expect<Same<Omit<Unbrand<D.Structure & State<D.StructureState, "structureId">>, "levelId">, Omit<MapStructure, "targetName">>>, // the domain's names (since B1a); the linked level's name joined in
  Expect<Same<Omit<Unbrand<D.Light & State<D.LightState, "lightId">>, "levelId">, LightSource>>, // the domain's names (since C1a)
  Expect<Same<Omit<Unbrand<D.MapVfx & State<D.MapVfxState, "mapVfxId">>, "levelId">, MapVfx>>, // the domain's names (since C1b)
  Expect<Parity<D.Secret & State<D.SecretState, "secretId">, MapSecret, "revealed", "level_id">>,
  Expect<Same<Omit<Unbrand<D.MapTile>, "levelId">, Omit<MapTile, "name" | "url">>>, // the domain's names (since B1b); the asset's name and url joined in
  Expect<Parity<D.MapNote, MapNote, never, "level_id">>,
  Expect<Parity<D.MapControl, MapControl, never, "level_id">>,
  Expect<Parity<D.PartyStart, PartyStart, never, never, "location_id" | "location" | "level">>,
  Expect<Parity<D.Asset, Asset, never, "owner">>,
  Expect<Parity<D.AmbientSound, AmbientSound, "clips", "level_id">>,
  Expect<Parity<D.AmbientClip, AmbientClip, never, never, "name" | "url">>,
  Expect<Parity<D.PositionalSound, PositionalSound, "loop", "level_id", "name" | "url">>,
  // Tokens. The app's MapToken is a read model (names and art joined from creatures and characters), so only what it's made of is checked here;
  // Phase 2's token repository maps it. A status's effects are Effects (checked above).
  Expect<Same<D.Allegiance, Allegiance>>,
  Expect<Same<D.StandingOrder["mode"], StandingMode>>,
  Expect<SameByKind<Deep<D.RollTweak>, RollTweak>>,
  Expect<Parity<D.Status, Status, "effects">>, // its effects: the app's Effect (above), ids unbranded
  // Hazards and map triggers (the app keeps these in camelCase already). Compared field by field (the domain's defaults
  // make optional fields required). The domain's place (location, level, shape as one value) and owner for the app's
  // area and `drawn`; a trigger's area in the hazards' shape (AreaAt) where the app keeps its drawn shape; effects with
  // booleans; null for "not activated yet" where the app leaves it out; a "hazard" outcome (activate / deactivate) where
  // the app says "area" (on / off / set off). The activate vocabulary (Loren) where the app says set off, sprung, off,
  // springs: the same values under the domain's names, checked one by one below.
  Expect<SameFields<Unbrand<D.Hazard & State<D.HazardState, "hazardId">>, Hazard, "activeUntil" | "effects", "owner" | "place" | HazardRenamed, "area" | "drawn" | "setOffBy" | "byTrigger" | "off" | "sprung">>,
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
