import { listTokenStatuses } from "@/lib/db/tokens";
import { downTokens, listTokens, tokenLabels } from "@/lib/tokens";
import { characterPlayers } from "@/lib/characters";
import { getGmLevelId } from "@/lib/levels";
import { getEncounter, getEncounterWaiting } from "@/lib/db/encounters";
import { getLastRoundLog, getReplay, readyTokens, rollingTokens, getPendingRound, getRoundStories } from "@/lib/db/rounds";
import { listLastingAreas } from "@/lib/levelHazards";
import { currentScope, services } from "@/lib/services";
import { gmStory } from "@/lib/roundStory";
import GmRoundHistory, { type GmRound } from "./GmRoundHistory";
import { endEncounter, gmRollInitiativeFor, resolveRound, rollInitiative, removeLasting } from "./gmActions";
import { planView } from "@/lib/roundPlanServer";
import type { CreaturePlan } from "./CreaturePlans";
import TurnOrder from "./TurnOrder";
import LevelsInPlay from "./LevelsInPlay";
import { planClock } from "./planClock";
import { describeStatus } from "@/lib/status";
import RoundScrubber from "./RoundScrubber";
import { allegianceOf } from "@/lib/sides";

/** The GM's Encounter tool: call for initiative on the party's map, and the turn order as rolls come in. */
export default function EncounterPanel() {
  const levelId = getGmLevelId();
  const enc = levelId === undefined ? undefined : getEncounter(levelId);
  const waiting = levelId === undefined ? [] : getEncounterWaiting(levelId);
  const ready = levelId === undefined ? new Set<number>() : readyTokens(levelId);
  const rolling = levelId === undefined ? new Set<number>() : rollingTokens(levelId);
  const down = levelId === undefined ? new Set<number>() : downTokens(levelId); // sit out planning until revived
  const statuses: ReturnType<typeof listTokenStatuses> = levelId === undefined ? new Map() : listTokenStatuses(levelId);
  const clock = levelId === undefined ? null : planClock(levelId); // the last player planning: their countdown
  // Tokens by id; several with the same name get numbers (Human 1, Human 2) so the GM can tell them apart.
  const labels = levelId === undefined ? new Map<number, string>() : tokenLabels(levelId);
  const names = new Map(
    (levelId === undefined ? [] : listTokens(levelId)).map((t) => [t.id as number, { name: labels.get(t.id)!, player: (t.characterId !== null && characterPlayers().get(t.characterId)) || null, allegiance: allegianceOf(t), character_id: t.characterId }])
  );
  return (
    <div className="space-y-3 text-sm" data-encounter-panel>
      <LevelsInPlay />
      <form action={rollInitiative}>
        <button className="btn btn-primary btn-sm w-full">{enc ? "Roll initiative again" : "Roll initiative"}</button>
      </form>
      <p className="text-xs opacity-60">Players on this map are asked to roll; your creatures roll straight away. Movement is limited while the encounter runs.</p>
      {enc && (
        <>
          <div className="flex items-center font-semibold">
            Round {enc.round}
            {waiting.length > 0 && (
              <form action={gmRollInitiativeFor.bind(null, null)} className="ml-auto">
                <button className="btn btn-xs" data-roll-for-all title="Roll initiative for everyone still rolling">Roll for the {waiting.length} still rolling</button>
              </form>
            )}
          </div>
          <TurnOrder
            rows={[
              ...enc.order.map((o, i) => ({ tokenId: o.token_id, initiative: o.initiative, turn: i === enc.turn })),
              ...waiting.map((id) => ({ tokenId: id, initiative: null, turn: false })),
            ].map((r) => ({ ...r, name: names.get(r.tokenId)?.name ?? "(gone)", player: names.get(r.tokenId)?.player ?? null, down: down.has(r.tokenId), ready: ready.has(r.tokenId), rolling: rolling.has(r.tokenId), statuses: (statuses.get(r.tokenId) ?? []).map((s) => ({ source: s.source, text: describeStatus(s) })), ...(clock?.tokenId === r.tokenId ? { clock: clock.endsAt } : {}) }))}
          />
          <p className="text-xs opacity-60">Click someone in the turn order to plan their round (as their player would).</p>
          {levelId !== undefined && listLastingAreas(levelId).length > 0 && (
            <div className="space-y-1 rounded-box bg-base-100/50 p-2 text-xs" data-lasting-areas>
              <div className="font-semibold">Lasting areas</div>
              {listLastingAreas(levelId).map((l) => {
                const rounds = Math.max(1, Math.round((l.ends - services.calendar.now(currentScope())) * 10));
                return (
                  <form key={l.id} action={removeLasting.bind(null, l.id)} className="flex items-center gap-2">
                    <span className="flex-1">{l.name} <span className="opacity-60">({rounds < 10 ? `${rounds} round${rounds === 1 ? "" : "s"}` : `${Math.round(rounds / 10)} min`} left)</span></span>
                    <button className="btn btn-ghost btn-xs">Remove</button>
                  </form>
                );
              })}
            </div>
          )}
          <form action={resolveRound} className="space-y-1">
            {(() => {
              const notReady = [...enc.order.map((o) => o.token_id), ...waiting].filter((id) => !ready.has(id) && !down.has(id)).length;
              return (
                <>
                  <button className="btn btn-primary btn-sm w-full" data-resolve-round disabled={!!(levelId !== undefined && getPendingRound(levelId))}>Resolve round {enc.round}</button>
                  {levelId !== undefined && getPendingRound(levelId) && <p className="text-xs text-warning">{getPendingRound(levelId)?.save ? "Waiting on a player's save." : "Waiting on your call on a contested move."}</p>}
                  {notReady > 0 && <p className="text-xs opacity-60">{notReady} not ready yet; their plans so far will be used.</p>}
                </>
              );
            })()}
          </form>
          {levelId !== undefined && (() => {
            const r = getReplay(levelId);
            return r ? <RoundScrubber round={r.round} seconds={r.frames.length} /> : null;
          })()}
          {levelId !== undefined && <GmRoundHistory rounds={gmRounds(levelId)} />}
          {levelId !== undefined && (() => {
            // Every round's log with the numbers (rolls, modifiers, DCs, saves, damage), newest first and open; older rounds
            // folded. Rounds resolved before logs were kept fall back to the last round's log.
            const kept = getRoundStories(levelId).filter((r) => r.log?.length).sort((a, b) => b.round - a.round);
            const rounds = kept.length ? kept.map((r) => ({ round: r.round, lines: r.log! })) : getLastRoundLog(levelId).length ? [{ round: 0, lines: getLastRoundLog(levelId).slice(1), title: getLastRoundLog(levelId)[0] }] : [];
            return rounds.length > 0 && (
              <div className="space-y-1" data-round-logs>
                <div className="text-xs font-semibold opacity-80">Round logs (rolls and numbers)</div>
                {rounds.map((r, i) => (
                  <details key={r.round} open={i === 0} className="rounded-box bg-base-100/50 p-2 text-xs" data-round-log>
                    <summary className="cursor-pointer font-semibold opacity-80">{"title" in r ? r.title : `Round ${r.round}`}</summary>
                    {r.lines.map((line, k) => <p key={k} className={line.includes("GM to decide") ? "text-warning" : ""}>{line}</p>)}
                  </details>
                ))}
              </div>
            );
          })()}
          <form action={endEncounter}>
            <button className="btn btn-ghost btn-sm text-error">End encounter</button>
          </form>
        </>
      )}
    </div>
  );
}

/** For planning a creature's round (GM planning mode): everyone in the turn order who can plan, and who they can aim at. */
/** Every round of the level's encounter so far, told for the GM in the order it happened. */
export function gmRounds(levelId: number): GmRound[] {
  const labels = tokenLabels(levelId), name = (id: number) => labels.get(id) ?? "someone";
  const stories = getRoundStories(levelId);
  const replay = getReplay(levelId);
  if (replay && !stories.some((r) => r.round === replay.round)) stories.push({ round: replay.round, showAt: 0, story: replay.story ?? [] }); // resolved before rounds were kept
  return stories.map((r) => ({ round: r.round, seconds: gmStory(r.story, name) }));
}

export function planningData(): { creatures: CreaturePlan[]; targets: { id: number; name: string; allegiance: string; characterId: number | null }[]; history: GmRound[] } {
  const levelId = getGmLevelId();
  const enc = levelId === undefined ? undefined : getEncounter(levelId);
  if (levelId === undefined || !enc) return { creatures: [], targets: [], history: [] };
  const labels = tokenLabels(levelId), down = downTokens(levelId), tokens = listTokens(levelId);
  const targets = tokens.map((t) => ({ id: t.id, name: labels.get(t.id)!, allegiance: allegianceOf(t), characterId: t.characterId }));
  const creatures = [...enc.order.map((o) => o.token_id), ...getEncounterWaiting(levelId)].flatMap((id) => {
    const t = tokens.find((x) => x.id === id), v = !down.has(id) && t ? planView(id) : null;
    return t && v ? [{ tokenId: id, name: labels.get(id)!, player: (t.characterId !== null && characterPlayers().get(t.characterId)) || null, plan: { steps: v.steps, used: v.used, ready: v.ready }, runPerSecond: v.runPerSecond, gear: v.gear, refits: v.refits, puts: v.puts, allegiance: allegianceOf(t), attackRange: v.attackRange, sees: v.sees, forbidden: v.forbidden, shakeable: v.shakeable, doors: v.doors, things: v.things }] : [];
  });
  return { creatures, targets, history: gmRounds(levelId) };
}
