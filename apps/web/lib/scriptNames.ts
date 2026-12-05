import { listCharacters } from "@/lib/characters";
import { listVfx, listLights } from "@/lib/mapThings";
import { listLocations } from "@/lib/db/maps";
import { listStructures } from "@/lib/structures";
import { currentScope, services } from "@/lib/services";
import { listTokens } from "@/lib/tokens";
import { listLastingAreas } from "@/lib/levelHazards";
import type { ScriptNames } from "./scriptSchema";
import { listLibraryScripts } from "./scriptLibrary";

/**
 * Real names for the script editor's autocomplete. With a map level (map button scripts), lights, effects,
 * doors and actors are that level's; without one there's no current location, so they're left out.
 */
export function scriptNames(levelId?: number): ScriptNames {
  const names: ScriptNames = {
    character: listCharacters().map((c) => c.name),
    location: listLocations(currentScope().worldId).map((l) => l.name),
    timer: services.calendar.timers(currentScope()).map((t) => t.name),
    objective: services.story.objectives(currentScope()).map((o) => o.title),
    var: Object.keys(services.scriptState.vars(currentScope())),
    script: listLibraryScripts(currentScope().worldId, currentScope().campaignId).map((s) => s.name), // run('…')
  };
  names.about = Object.fromEntries(listLibraryScripts(currentScope().worldId, currentScope().campaignId).filter((s) => s.description).map((s) => [s.name, s.description]));
  if (levelId !== undefined) {
    const tokens = listTokens(levelId);
    names.actor = tokens.map((t) => t.name);
    names.creature = tokens.filter((t) => t.creatureId).map((t) => t.name);
    names.light = listLights(levelId).map((l) => l.name);
    names.vfx = listVfx(levelId).map((e) => e.name);
    names.hazard = listLastingAreas(levelId).map((h) => h.name);
    names.door = listStructures(levelId).filter((s) => s.kind === "door").map((s) => s.name ?? `Door ${s.id}`);
  }
  // Each name once (several rats share a name).
  for (const k of Object.keys(names) as Exclude<keyof ScriptNames, "about">[]) if (Array.isArray(names[k])) names[k] = [...new Set(names[k])];
  return names;
}
