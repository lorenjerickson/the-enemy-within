import { actionsService } from "@tew/services/actions";
import { calendarService } from "@tew/services/calendar";
import { creaturesService } from "@tew/services/creatures";
import { effectsService } from "@tew/services/effects";
import { itemsService } from "@tew/services/items";
import { mapsService } from "@tew/services/maps";
import { structuresService } from "@tew/services/structures";
import { mapThingsService } from "@tew/services/mapThings";
import { triggersService } from "@tew/services/triggers";
import { hazardsService } from "@tew/services/hazards";
import { charactersService } from "@tew/services/characters";
import { professionsService } from "@tew/services/professions";
import { gameSessionsService } from "@tew/services/gameSessions";
import { scriptStateService } from "@tew/services/scriptState";
import { storyService } from "@tew/services/story";
import { usersService } from "@tew/services/users";
import { SINGLE, type CampaignScope, type RunScope } from "@tew/services/scope";
import { sqliteCalendar } from "@/lib/db/calendarRepository";
import { sqliteActions, sqliteCreatures, sqliteEffects, sqliteItems, sqliteProfessions, sqliteRankGrants } from "@/lib/db/catalogRepository";
import { sqliteUsers } from "@/lib/db/usersRepository";
import { sqliteMaps } from "@/lib/db/mapsRepository";
import { sqliteStructures } from "@/lib/db/structuresRepository";
import { sqliteMapThings } from "@/lib/db/mapThingsRepository";
import { sqliteTriggers } from "@/lib/db/triggersRepository";
import { sqliteHazards } from "@/lib/db/hazardsRepository";
import { sqliteCharacters } from "@/lib/db/charactersRepository";
import { sqliteTokens } from "@/lib/db/tokensRepository";
import { runScope, sqliteWorlds } from "@/lib/db/worldsRepository";
import { worldsService } from "@tew/services/worlds";
import { tokensService } from "@tew/services/tokens";
import { leaveEncounter, recordSighting } from "@/lib/db/tokens";
import { endAreaEffects } from "@/lib/db/effects";
import { sqliteGameSessions } from "@/lib/db/gameSessionsRepository";
import { sqliteJournal } from "@/lib/db/journalRepository";
import { sqliteScriptState } from "@/lib/db/scriptStateRepository";
import { sqliteStory } from "@/lib/db/storyRepository";
import { runOneUntilConverted } from "@/lib/db/runState";

/**
 * The application services, built on the SQLite repositories (productization Phase 2). Server actions and pages call
 * these, never lib/db; areas move here one at a time (docs/productization.md).
 */
const calendar = calendarService(sqliteCalendar);
const items = itemsService(sqliteItems);
const characters = charactersService(sqliteCharacters, (scope, id) => items.item(scope, id));

export const services = {
  actions: actionsService(sqliteActions),
  calendar,
  creatures: creaturesService(sqliteCreatures),
  effects: effectsService(sqliteEffects),
  items,
  maps: mapsService(sqliteMaps),
  structures: structuresService(sqliteStructures),
  mapThings: mapThingsService(sqliteMapThings),
  triggers: triggersService(sqliteTriggers),
  // TRANSITIONAL (P5b-7d-5): the World area's map editor has no run, so a hazard it times uses Run 1's clock.
  hazards: hazardsService(sqliteHazards, { now: (scope) => calendar.now("runId" in scope ? (scope as RunScope) : runOneUntilConverted()), endEffects: (_scope, id) => endAreaEffects(id) }),
  characters,
  worlds: worldsService(sqliteWorlds),
  tokens: tokensService(sqliteTokens, { sighted: (_s, id) => recordSighting(id), leftLevel: (_s, id, from) => leaveEncounter(id, from) }),
  professions: professionsService(sqliteProfessions, sqliteRankGrants),
  users: usersService(sqliteUsers),
  gameSessions: gameSessionsService(sqliteGameSessions, calendar),
  scriptState: scriptStateService(sqliteScriptState, calendar),
  // The whole party: from the tokens area until it moves to its own service.
  story: storyService(sqliteStory, sqliteJournal, calendar, (scope) => characters.party(scope).map((c) => c.id)),
};

/**
 * TRANSITIONAL (breaks the storage and scope rules; goes by P5b-7d-6, docs/work-areas.md): Run 1's scope, for code not
 * yet given its run from the boundary.
 */
export const currentScope = (): RunScope => runScope(1) as RunScope;
/** The campaign as it is now, not a run's version of it (the story page, P5b-7c-2): Run 1's campaign, without the run. */
export const campaignScope = (): CampaignScope => { const { worldId, campaignId } = currentScope(); return { worldId, campaignId }; };
