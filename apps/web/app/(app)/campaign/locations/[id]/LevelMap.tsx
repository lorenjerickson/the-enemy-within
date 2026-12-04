import { timed } from "@/lib/timing";
import { currentScope, services } from "@/lib/services";
import { playerReplay } from "@/lib/replayView";
import { blockingSegments } from "@/lib/visibility";
import { type PlanTarget, getReplay } from "@/lib/db/rounds";
import { getPartyPlacement, listHidden } from "@/lib/db/tokens";
import { tokenLabels, downTokens, listTokens } from "@/lib/tokens";
import { getCharacterPlayer } from "@/lib/characters";
import { listSecrets } from "@/lib/db/story";
import { forPlayers, triggerSeen } from "@/lib/triggers";
import { auraLooks } from "@/lib/auraSync";
import type { Level as MapLevel } from "@tew/domain";
import { listCharacters } from "@/lib/characters";
import { listAmbientSounds, listPositionalSounds, listAssets } from "@/lib/db/media";
import { allegianceOf, relation } from "@/lib/sides";
import { scriptNames } from "@/lib/scriptNames";
import MapView from "./MapView";
import { listAgreedImprovisations, templateOf } from "@/lib/improvise";
import { FOG_SIGHT_FT, inFog, listLastingAreas } from "@/lib/levelHazards";
import { blindRangeOf, wearsOff } from "@tew/engine/effects";

import { seenBy, type Hazard } from "@/lib/hazards";
import { sensesOf } from "@/lib/creatureChanges";
import type { Contest } from "@/lib/resolveRound";
import type { DockTool } from "../../../../(play)/play/PlayDock";

/** One map level with everything on it, editable: used by the location editor and the GM's session view. */
export default function LevelMap(p: Parameters<typeof LevelMapNow>[0]) {
  return timed("page", "play:map", () => LevelMapNow(p)); // timed by part (P4-1)
}

function LevelMapNow({
  locationId,
  level,
  levels,
  readOnly = false,
  fog,
  dock,
  gmPlans,
  replayName = null,
  planTargets = [],
  planRoutes = [],
  contest = null,
  selectedTarget = null,
  planExplored,
  linkPrompt = null,
  switchable = null,
}: {
  switchable?: "all" | "side" | null; // the GM in a session: clicking a token switches to acting as it (from the GM view: any; from someone's view: their side)
  locationId: number;
  linkPrompt?: { id: number; to: string; back: { x: number; y: number }; showAt?: number } | null; // a level link a player's character reached in a round: take it?
  level: MapLevel;
  levels: MapLevel[];
  readOnly?: boolean;
  replayName?: string | null; // a player's character name (they see only playback lines about them)
  planTargets?: PlanTarget[]; // planned attacks / pursuits / evasions to draw (from where they'll be)
  planRoutes?: { token: number; points: { col: number; row: number }[] }[]; // planned moves, as trails of waypoints
  contest?: Contest | null; // a contested move waiting on the GM (GM only)
  selectedTarget?: number | null; // a player's selected target (player only)
  planExplored?: Record<number, { x: number; y: number }[]>; // GM planning as a character: where it has stood (its fog of war)
  gmPlans?: Record<number, { from: { col: number; row: number }; feetLeft: number; perSecond?: number; runPerSecond?: number }>; // GM planning creatures' rounds
  fog?: { viewers: number[]; explored: { x: number; y: number }[]; move?: { tokenId: number; feet: number; free: boolean; from?: { col: number; row: number }; perSecond?: number; runPerSecond?: number } | null }; // a player's fog of war (and movement: left, and whether it's free)
  dock?: { side: "left" | "right"; tools: DockTool[]; initial?: string | null; opposite?: { tools: DockTool[]; initial?: string | null } }; // in a session: full screen, with this dock
}) {
  // A player's view gets nothing GM-only (notes, controls, scripts, sounds, the creature list).
  const gm = !readOnly;
  // A round's playback: the GM sees the full log; a player sees only their own story of it (no numbers, nothing
  // about anyone they didn't deal with). The raw events never reach a browser.
  const raw = getReplay(level.id);
  const labels = tokenLabels(level.id);
  const mine = gm ? [] : listTokens(level.id).filter((t) => (fog?.viewers ?? []).includes(t.id)).map((t) => t.id); // fog.viewers: the tokens they see through (their characters, or a creature the GM plays)
  const replay = raw && (gm ? { ...raw, story: undefined } : playerReplay(raw, mine, (id) => labels.get(id) ?? "someone", blockingSegments(services.structures.structures(currentScope(), level.id))));
  const s0 = services.maps.partyStart(currentScope()), sLevel = s0 && services.maps.level(currentScope(), s0.levelId);
  const start = s0 && sLevel ? { ...s0, location: services.maps.location(currentScope(), sLevel.locationId)?.name ?? "?", level: sLevel.name } : undefined;
  // Senses: a player doesn't get invisible tokens (unless one of their characters sees invisible things), and a blind
  // character of theirs sees only what's around it.
  const all = listTokens(level.id);
  const seeInvisible = !gm && mine.some((id) => sensesOf(id, level.id).seeInvisible);
  // Hidden tokens (Hide) only for those on their side (and the GM, who sees them marked).
  const hidden = listHidden(level.id), mySide = allegianceOf(all.find((t) => mine.includes(t.id)) ?? { characterId: 1 });
  const unhidden = gm ? all : all.filter((t) => !hidden.has(t.id) || mine.includes(t.id) || relation(mySide, allegianceOf(t)) === "friendly");
  const sensed = gm || seeInvisible ? unhidden : unhidden.filter((t) => mine.includes(t.id) || !sensesOf(t.id, level.id).invisible);
  // Fog: someone in it is lost to sight beyond 15 ft (from every one of theirs).
  const fogReach = blindRangeOf(FOG_SIGHT_FT);
  const tokens = gm ? sensed : sensed.filter((t) => mine.includes(t.id) || !inFog(level.id, { x: t.col + 0.5, y: t.row + 0.5 }) || all.some((m) => mine.includes(m.id) && Math.hypot(m.col - t.col, m.row - t.row) <= fogReach));
  const sight = gm ? undefined : Object.fromEntries(all.filter((t) => mine.includes(t.id) && sensesOf(t.id, level.id).blind).map((t) => [t.id, sensesOf(t.id, level.id).blindRange]));
  const darkvision = gm ? undefined : Object.fromEntries(all.filter((t) => mine.includes(t.id)).flatMap((t) => { const dv = sensesOf(t.id, level.id).darkvision; return dv ? [[t.id, dv]] : []; }));
  const players = new Map(gm ? services.users.players().map((u): [number, string] => [u.id, u.name]) : []);
  const placement = getPartyPlacement();
  // The GM's tokens to click into: from the GM's view, anyone (their view: play a creature or an absent player, watch a
  // present one); from inside someone's view, anyone else on that one's side (others there are targets, as for players).
  const switchTo = switchable === "all" ? all.map((t) => t.id) : switchable === "side" ? all.filter((t) => !mine.includes(t.id) && tokens.some((x) => x.id === t.id) && relation(mySide, allegianceOf(t)) === "friendly").map((t) => t.id) : [];
  return (
    <MapView templates={templatesOn(level.id, gm ? null : mine)} gameNow={services.calendar.now(currentScope())} switchTo={switchTo} hiddenTokens={gm ? [...hidden.keys()] : []} linkPrompt={linkPrompt} downTokens={[...downTokens(level.id)]} lasting={gm ? (listLastingAreas(level.id) as Hazard[]).filter((h) => !h.spent) : (listLastingAreas(level.id) as Hazard[]).filter((h) => seenBy(h, -1) || mine.some((id) => seenBy(h, id)))} /* shown, found, or seen going off by one of theirs (not off or spent) */ auraLooks={auraLooks(level.id, gm ? undefined : tokens.map((t) => t.id))} /* auras with a look, round those they can see */ planTargets={planTargets} planRoutes={planRoutes} contest={contest} selectedTarget={selectedTarget} planExplored={planExplored} replay={replay} replayName={gm ? replayName : null} gmPlans={gmPlans} fog={fog && { ...fog, sight, darkvision }} triggers={gm ? services.triggers.triggers(currentScope(), level.id) : services.triggers.triggers(currentScope(), level.id).filter(triggerSeen).map(forPlayers)} /* players: found or shown ones, without what they do */ trapEffects={gm ? services.effects.effects(currentScope()).filter(wearsOff) : []} secrets={gm ? listSecrets(level.id) : listSecrets(level.id).filter((s) => s.revealed).map((s) => ({ ...s, discovery_id: null }))} discoveries={gm ? services.story.discoveries(currentScope()).map(({ id, title, text, found }) => ({ id, title, text, found })) : []} hideWalls={level.hideWalls} readOnly={readOnly} dockSide={dock?.side} dockTools={dock?.tools} dockInitial={dock?.initial} dockOpposite={dock?.opposite} key={level.id} locationId={locationId} levelId={level.id} hidden={level.hidden} background={level.background} mapImage={level.mapImage} grid={level.grid} templateColors={level.templateColors}
      tileAssets={gm ? listAssets({ type: "image", usage: "tile" }) : []}
      tiles={services.structures.tiles(currentScope(), level.id)}
      structures={services.structures.structures(currentScope(), level.id)}
      tokens={tokens}
      sounds={gm ? listAmbientSounds(level.id) : []}
      positional={gm ? listPositionalSounds(level.id) : []}
      illumination={level.illumination}
      figureHeight={level.figureHeight}
      lights={services.mapThings.lights(currentScope(), level.id)}
      notes={gm ? services.mapThings.notes(currentScope(), level.id) : []}
      vfx={services.mapThings.vfx(currentScope(), level.id)}
      scriptNames={gm ? scriptNames(level.id) : {}}
      controls={gm ? services.mapThings.controls(currentScope(), level.id) : []}
      audioAssets={gm ? listAssets({ type: "audio", usage: "ambient" }) : []}
      creatures={!gm ? [] : [
        ...listCharacters().map(({ id, name, type, image, tokenOverhead, tokenSide, height }) => ({
          kind: "character" as const, id, name, type, image, tokenOverhead, tokenSide, height,
          player: players.get(getCharacterPlayer(id) ?? -1) ?? null, // so same-named characters can be told apart
        })),
        ...services.creatures.creatures(currentScope()).map(({ id, name, type, image, tokenOverhead, tokenSide, height }) => ({ kind: "creature" as const, id, name, type, image, tokenOverhead, tokenSide, height })),
      ]}
      toPlace={gm && placement && placement.start.level_id === level.id ? placement.unplaced : []}
      partyStart={start && start.levelId === level.id ? { x: start.x, y: start.y, w: start.w, h: start.h } : null}
      partyStartElsewhere={start && start.levelId !== level.id ? `${start.location} › ${start.level}` : null}
      otherLevels={levels.filter((l) => l.id !== level.id).map(({ id, name }) => ({ id, name }))}
    />
  );
}

/** Improvisations' templates put down on this level (the GM's: all; a player's: their own), with where each comes from. */
function templatesOn(levelId: number, mine: number[] | null) {
  const tokens = listTokens(levelId);
  return listAgreedImprovisations(levelId).flatMap((i) => {
    const t = templateOf(i), me = tokens.find((x) => x.id === i.token_id);
    if (!t || !i.placed || !me || (mine && !mine.includes(i.token_id))) return [];
    return [{ id: i.id, template: t, at: i.placed, from: { x: me.col + 0.5, y: me.row + 0.5 } }];
  });
}
