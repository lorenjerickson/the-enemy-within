"use client";
import { alphabetical } from "@wanderlust/contracts";
import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { getAccessToken } from "@auth0/nextjs-auth0";
import { live } from "@wanderlust/client";
import type { AskedRoll, Declare, MyRolls, Party, RunAddress, RunView, Sight } from "@wanderlust/contracts";
import { insidePolygon, type Point } from "@wanderlust/engine/visibility";
import { flickers, lightNow, sightMoment, SIGHT_STEP_MS } from "@wanderlust/engine/flicker";
import { SoftLamps } from "./MapParts";
import { answerLink, declareEvent, encounterDo, moveToken, myRolls, partyNow, pingSpot, placeCharacter, putToken, rollsAsked, settleHold, sightOf } from "../app/run-actions";
import { tieWords } from "../lib/encounter";
import { EncounterPanel } from "./EncounterPanel";
import { RollAsk, RollPrompt, RuleRolls } from "./Rolls";
import { useRouter } from "next/navigation";
import { Attendance } from "./Attendance";
import { NONE_PLAYED } from "../lib/sessionWords";
import { GM_NO_MAP, PLAYER_NO_MAP, clampZoom, panHint, zoomLabel } from "../lib/mapWords";
import { along, goingOn, lengthOf, type Walking } from "../lib/walkView";
import { pressTile, tileLabel, tileNote, tileTitle, type WalkMode } from "../lib/actionWords";
import { doingWords, nextAsk, type Declaring } from "../lib/declare";
import { LiveCommands } from "./LiveCommands";
import { DeclareActions } from "./DeclareActions";
import { imHere } from "../app/players-actions";
import { actingLine, holdReason, linkWords, pingWords, placeLine } from "../lib/runWords";

/** F6b4b, as the old app had them: press and hold this long (without moving) to ping; how long a ping shows (ms). */
const HOLD_MS = 500;
/** F6P8 (the old app): the GM presses and holds a token this long to lift it, then drags it (a quick click acts as it). */
const LIFT_MS = 350;
const PING_MS = 3000;

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

/**
 * F6b1: the play screen, as Figma's "Session · GM free exploration" and "Player free exploration" frames lay it out:
 * a top bar (the run, a GM or Player chip, the state chip), the level filling the middle (tokens as initials in rings:
 * the party teal, the selected one amber, others red), the GM's left panel (who's at the table), a right panel (the
 * selected token or place), and a bottom bar. A player sees only what their character sees (the server's sight).
 * F6b2: live; choosing a spot and "Move here" walks the token there, played on every screen at its walking pace, and
 * a player's fog clears only as their character gets there.
 * F6b3: a walk cut short waits for the GM: the GM's queue of held walks in the left panel, settled one by one (carry
 * on, stop there, step in with a note); a held player sees "Waiting for the GM".
 */
export function PlayScreen({ view, sight: first, party: firstParty, spectators, campaignName, liveUrl, log, me }: {
  view: RunView; sight: Sight; party: Party | null; spectators: string[]; campaignName: string; liveUrl: string; log: ReactNode; me?: string;
}) {
  const gm = view.viewer === "gm";
  const router = useRouter();
  // F6P2 (the old app's "Play as"): the GM playing as an absent player they play for; then they act as that player.
  const [playing, setPlaying] = useState<{ userId: string; name: string } | null>(null);
  const playingRef = useRef<string | null>(null);
  // F6P8 (the old app): the GM acting as a token: a creature they play, or a present player's character they watch.
  const [acting, setActing] = useState<string | null>(null);
  const actingRef = useRef<string | null>(null);
  const acts = gm && !playing && !acting;
  const [party, setParty] = useState(firstParty);
  const run: RunAddress = { worldId: view.scope.worldId, campaignId: view.scope.campaignId, runId: view.id };
  const [sight, setSight] = useState(first);
  const [status, setStatus] = useState(view.state.status);
  const [chosen, setChosen] = useState<string | null>(null);
  const [target, setTarget] = useState<Point | null>(null);
  // F6P5 (the old Actions panel): a player's Move or Run is on, and one click walks (or runs) there.
  const [mode, setMode] = useState<WalkMode>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  // F6P4 (the old play map): drag to pan (the GM right-drags), the wheel zooms toward the pointer, 25% to 800%.
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const panning = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const panned = useRef(false);
  const [mapSize, setMapSize] = useState<{ width: number; height: number } | null>(null);
  const [now, setNow] = useState(0);
  // Map parity F and J: the GM's "Show wall lines", and watching the map as one character sees it.
  const [showWalls, setShowWalls] = useState(true);
  const [watch, setWatch] = useState<string | null>(null);
  const [stepping, setStepping] = useState<string | null>(null);
  const [note, setNote] = useState("");
  // F6b4b: press and hold on the map to ping (as in the old app); the rings showing, each until its 3 seconds are up.
  const hold = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const pinged = useRef(false);
  // F6P8: the token the GM is holding to lift, then the one lifted and where it's dragged (dropped there at once).
  const lift = useRef<{ timer: ReturnType<typeof setTimeout>; id: string } | null>(null);
  const [lifted, setLifted] = useState<{ id: string; at: Point } | null>(null);
  // F6P9 (the old app): who the GM places next in the party's start (first still to place unless they chose another).
  const [placingId, setPlacingId] = useState<string | null>(null);
  const dropped = useRef(false);
  const [declaring, setDeclaring] = useState<Declaring | null>(null);
  const [sending, setSending] = useState(false);
  const [rings, setRings] = useState<{ id: string; name: string; gm: boolean; at: Point; until: number }[]>([]);
  const watching = useRef<string | null>(null);
  const walks = useRef(new Map<string, Walking>());
  const played = useRef(new Set(first.tokens.flatMap((t) => (t.walk ? [`${t.id}@${t.walk.position}`] : []))));
  const svg = useRef<SVGSVGElement | null>(null);
  // F6c1 (the old app's roll requests): the roll a player (or the GM playing as one) is asked for, and every roll asked, for the GM.
  const [myRoll, setMyRoll] = useState<MyRolls>({ open: null, more: 0 });
  const [asked, setAsked] = useState<AskedRoll[]>([]);
  const rollsAgain = () => {
    if (view.viewer === "player" || playingRef.current) void myRolls(run, playingRef.current ?? undefined).then((r) => r && setMyRoll(r));
    else setMyRoll({ open: null, more: 0 });
    if (gm) void rollsAsked(run).then((r) => r && setAsked(r));
  };
  useEffect(rollsAgain, [view.id, playing?.userId]); // eslint-disable-line react-hooks/exhaustive-deps

  // F6P1 (the old play page's check-in): a player is present while their play screen is open. F6P2: one the GM removes
  // goes back to their lobby.
  useEffect(() => {
    if (view.viewer !== "player") return;
    const tick = () => void imHere(run.worldId, run.campaignId!, run.runId).then((r) => {
      if (r.ok && me && r.value.lobby?.who.some((x) => x.userId === me && x.how === "kept-out")) router.push(`/lobby/${run.worldId}/${run.campaignId}/${run.runId}`);
    });
    tick();
    const timer = setInterval(tick, 3000);
    return () => clearInterval(timer);
  }, [view.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // W3b: flicker runs on the server's clock, so every viewer sees the same flare at the same moment.
  const offset = useRef(0);
  const clock = useMemo(() => () => Date.now() + offset.current, []);
  // Live: every change to the run brings this viewer's sight again; a new walk is played from where it started.
  useEffect(() => {
    const c = live({ baseUrl: liveUrl, token: () => getAccessToken() });
    const timeIt = () => void c.clockOffset().then((o) => { if (o !== null) offset.current = o; });
    const clockTimer = setTimeout(timeIt, 1000), again = setInterval(timeIt, 60_000);
    const stop = c.watchRun(run, () => 0, (u) => {
      if (u.kind === "fresh") setStatus(u.view.state.status);
      else setStatus(u.state.status);
      void sightOf(run, watching.current ?? undefined, playingRef.current ?? undefined, actingRef.current ?? undefined).then((s) => s && setSight(s));
      if (gm) void partyNow(run).then((p) => p && setParty(p));
      rollsAgain();
    });
    return () => { stop(); c.close(); clearTimeout(clockTimer); clearInterval(again); };
  }, [liveUrl, view.id]);
  // F6P2: who's here, for the GM's list at the table (asked again every 3 seconds, as the old app refreshed).
  useEffect(() => {
    if (!gm || status !== "in-session") return;
    const timer = setInterval(() => void partyNow(run).then((p) => p && setParty(p)), 3000);
    return () => clearInterval(timer);
  }, [gm, status]); // eslint-disable-line react-hooks/exhaustive-deps
  // Players the GM plays for this session; Play as ends for one they no longer play for.
  const playedFor = gm && status === "in-session" ? alphabetical(party?.members ?? [], (m) => m.player).filter((m) => party?.lobby?.who.some((x) => x.userId === m.userId && x.how === "played-for")) : [];
  useEffect(() => {
    if (playing && !playedFor.some((m) => m.userId === playing.userId)) void playAs(null);
  }, [playedFor.map((m) => m.userId).join(), playing?.userId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    for (const t of sight.tokens) {
      if (!t.walk || played.current.has(`${t.id}@${t.walk.position}`)) continue;
      played.current.add(`${t.id}@${t.walk.position}`);
      walks.current.set(t.id, goingOn(walks.current.get(t.id), { path: t.walk.path, feetPerSecond: t.walk.feetPerSecond, start: performance.now(), length: lengthOf(t.walk.path), skip: t.walk.skip, seen: t.walk.seen }));
    }
    if (walks.current.size) setNow(performance.now());
    const t = Date.now();
    setRings((was) => {
      const fresh = sight.pings.filter((p) => !was.some((r) => r.id === p.id)).map((p) => ({ id: p.id, name: p.mine ? "You" : p.name, gm: p.gm, at: p.at, until: t + PING_MS - p.ago }));
      return fresh.length ? [...was.filter((r) => r.until > t), ...fresh] : was;
    });
  }, [sight]);
  useEffect(() => {
    if (!rings.length) return;
    const next = Math.max(0, Math.min(...rings.map((r) => r.until)) - Date.now());
    const f = setTimeout(() => setRings((was) => was.filter((r) => r.until > Date.now())), next + 20);
    return () => clearTimeout(f);
  }, [rings]);
  useEffect(() => {
    if (!walks.current.size) return;
    const f = requestAnimationFrame(() => {
      const t = performance.now();
      for (const [id, w] of walks.current) if (along(w, (t - w.start) / 1000).done >= 1) walks.current.delete(id);
      setNow(t);
    });
    return () => cancelAnimationFrame(f);
  }, [now]);

  const level = sight.level;
  // W3b (Loren, 2026-12-22: "agreed"): while a light flickers, sight is asked again when a light's 250 ms step goes
  // out, comes back or changes its reach, so a token in a flickering light comes and goes as the server sees it.
  const flickering = useMemo(() => (level?.lights ?? []).filter((l) => l.on && flickers(l)), [level?.lights]);
  useEffect(() => {
    if (!flickering.length) return;
    const stateAt = () => flickering.map((l) => { const n = lightNow(l, sightMoment(clock())); return n.on ? Math.round(n.reach * 20) : -1; }).join();
    let was = stateAt();
    const timer = setInterval(() => {
      const now = stateAt();
      if (now === was) return;
      was = now;
      void sightOf(run, watching.current ?? undefined, playingRef.current ?? undefined, actingRef.current ?? undefined).then((s) => s && setSight(s));
    }, SIGHT_STEP_MS);
    return () => clearInterval(timer);
  }, [flickering, clock]); // eslint-disable-line react-hooks/exhaustive-deps
  const mineId = sight.sight?.token ?? null;
  type Placed = Sight["tokens"][number] & { walking: number | null };
  const placed = sight.tokens.filter((t) => t.level === level?.id).flatMap((t): Placed[] => {
    const w = walks.current.get(t.id);
    if (!w) return t.walk?.gone ? [] : [{ ...t, walking: null }]; // F6P6: walked out of sight: gone once its walk is over
    const a = along(w, (now - w.start) / 1000);
    return a.shown ? [{ ...t, at: a.at, walking: a.done }] : [];
  });
  // A player's fog while their character walks: what it saw from the last step it has reached.
  const mine = placed.find((t) => t.id === mineId);
  const steps = sight.sight?.walk;
  const fog = sight.sight ? (mine?.walking != null && steps?.length ? steps[Math.max(0, Math.ceil(mine.walking * steps.length) - 1)]!.polygon : sight.sight.polygon) : null;
  const tokens = fog ? placed.filter((t) => t.id === mineId || insidePolygon(t.at, fog)) : placed;
  const mapFeet = level?.map && mapSize ? { width: mapSize.width / level.map.pixelsPerFoot, height: mapSize.height / level.map.pixelsPerFoot } : null;
  const box = useMemo(() => {
    // The frame is set from what was there when the screen opened (and the map image), so the map holds still while tokens move.
    if (mapFeet) return { x: 0, y: 0, w: mapFeet.width, h: mapFeet.height };
    const pts = [...first.tokens.map((t) => t.at), ...(first.level?.walls.flatMap((w) => [w.a, w.b]) ?? [])];
    if (!pts.length) return { x: 0, y: 0, w: 100, h: 60 };
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x = Math.min(...xs) - 15, y = Math.min(...ys) - 15;
    return { x, y, w: Math.max(...xs) - x + 15, h: Math.max(...ys) - y + 15 };
  }, [first, mapFeet?.width, mapFeet?.height]); // eslint-disable-line react-hooks/exhaustive-deps
  const w = box.w / zoom, h = box.h / zoom, x = box.x + (box.w - w) / 2 + pan.x, y = box.y + (box.h - h) / 2 + pan.y;
  const view_ = useRef({ zoom, pan, box });
  view_.current = { zoom, pan, box };
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const at = spotOf(e);
      if (!at) return;
      const { zoom: z0, pan: p0, box: b } = view_.current;
      const z1 = clampZoom(z0 * Math.exp(-e.deltaY * 0.0015));
      const w0 = b.w / z0, h0 = b.h / z0, w1 = b.w / z1, h1 = b.h / z1;
      const x0 = b.x + (b.w - w0) / 2 + p0.x, y0 = b.y + (b.h - h0) / 2 + p0.y;
      // Keep the spot under the pointer where it is.
      const fx = (at.x - x0) / w0, fy = (at.y - y0) / h0;
      setZoom(z1);
      setPan({ x: at.x - fx * w1 - (b.x + (b.w - w1) / 2), y: at.y - fy * h1 - (b.y + (b.h - h1) / 2) });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [!!level]); // eslint-disable-line react-hooks/exhaustive-deps
  // Feet per screen pixel, so a ping is drawn the same size at any zoom.
  const px = svg.current?.clientWidth ? Math.max(w / svg.current.clientWidth, h / (svg.current.clientHeight || 1)) : w / 800;
  const mover = acts ? chosen : mineId;
  const picked = tokens.find((t) => t.id === (chosen ?? mineId)) ?? null;
  const playedBy = (characterId: string) => party?.members.find((m) => m.character.id === characterId)?.player ?? null;
  const state = status === "in-session" ? "Exploring" : view.state.lobby?.open ? "Lobby" : status === "ended" ? "Ended" : "Between sessions";
  // F6P2 (parity 28): players count when they're here, as the old app listed presence.
  const atTable = (party?.present.length ?? 0) + spectators.length + 1;
  const held = (id: string | null) => !!id && sight.holds.some((h) => h.token === id);
  const watchingOnly = sight.acting?.how === "watching";
  const placing = acts ? (sight.place?.who.find((c) => c.character === placingId) ?? sight.place?.who[0] ?? null) : null;
  const canMove = !!mover && !held(mover) && !watchingOnly && (acts || status === "in-session");
  // F6b4a: "Go to …?" for the picked token (the GM's any; a player's their own), and the creatures' for the GM.
  // F6P8 (the old app, parity 52): the GM answers only as the token they act as, never for a present player.
  const offer = acts || watchingOnly ? null : sight.offers.find((o) => o.token === mineId) ?? null;
  const creatureOffers: typeof sight.offers = [];

  async function playAs(who: { userId: string; name: string } | null) {
    actingRef.current = null;
    setActing(null);
    setMode(null);
    setDeclaring(null);
    playingRef.current = who?.userId ?? null;
    watching.current = null;
    setWatch(null);
    setChosen(null);
    setTarget(null);
    setPlaying(who);
    const s = await sightOf(run, undefined, who?.userId);
    if (s) setSight(s);
  }

  /** F6P8 (the old app): click a token to act as it; null: back to the GM. A character the GM plays for is Play as. */
  async function actAs(token: string | null) {
    actingRef.current = token;
    watching.current = null;
    setWatch(null);
    setChosen(null);
    setTarget(null);
    setMode(null);
    setDeclaring(null);
    setProblem(null);
    setActing(token);
    const s = await sightOf(run, undefined, undefined, token ?? undefined);
    if (s?.acting?.playAs) {
      const m = party?.members.find((x) => x.userId === s.acting!.playAs);
      return void playAs({ userId: s.acting.playAs, name: m?.player ?? s.acting.name });
    }
    if (s) setSight(s);
  }

  async function watchAs(character: string | null) {
    watching.current = character;
    setWatch(character);
    const s = await sightOf(run, character ?? undefined);
    if (s) setSight(s);
  }

  /** Where on the map (feet) a pointer is. */
  function spotOf(e: { clientX: number; clientY: number }): Point | null {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: Math.round(p.x * 2) / 2, y: Math.round(p.y * 2) / 2 };
  }
  // F6b4b (old app): press and hold without moving to ping, the GM and players while a session is on. Moving more
  // than 6 px or letting go first cancels it; a quick click stays a move.
  const canPing = !!level && view.viewer !== "spectator" && status === "in-session";
  function stopHold() {
    if (hold.current) clearTimeout(hold.current.timer);
    hold.current = null;
  }
  function press(e: PointerEvent<SVGSVGElement>) {
    pinged.current = false;
    panned.current = false;
    // The old app: a player drags to pan; the GM, whose left button acts on the map, right-drags.
    panning.current = e.button === (gm ? 2 : 0) ? { x: e.clientX, y: e.clientY, moved: false } : null;
    stopHold();
    const at = spotOf(e);
    // F6P8 (the old app): the GM, as themself, presses and holds a token to lift it (holding a token never pings).
    const on = (e.target as Element).closest?.("[data-token]")?.getAttribute("data-token");
    if (on && acts && e.button === 0) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const t = sight.tokens.find((x) => x.id === on);
      if (lift.current) clearTimeout(lift.current.timer);
      lift.current = { id: on, timer: setTimeout(() => { lift.current = null; if (t) setLifted({ id: on, at: t.at }); }, LIFT_MS) };
      return;
    }
    if (e.button !== 0 || !canPing || !at) return;
    hold.current = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { hold.current = null; pinged.current = true; void ping(at); }, HOLD_MS) };
  }
  function drag(e: PointerEvent<SVGSVGElement>) {
    if (lifted) { const at = spotOf(e); if (at) setLifted({ id: lifted.id, at }); return; }
    if (hold.current && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 6) stopHold();
    const p = panning.current;
    if (!p || !(e.buttons & (gm ? 2 : 1))) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 6) return;
    p.moved = true;
    panned.current = true;
    const dx = (e.clientX - p.x) * px, dy = (e.clientY - p.y) * px;
    panning.current = { x: e.clientX, y: e.clientY, moved: true };
    setPan((v) => ({ x: v.x - dx, y: v.y - dy }));
  }
  function letGo() {
    stopHold();
    panning.current = null;
    if (lift.current) { clearTimeout(lift.current.timer); lift.current = null; } // let go before it lifted: a click
    if (lifted) {
      const { id, at } = lifted;
      setLifted(null);
      dropped.current = true;
      void putToken(run, id, at).then((r) => (r.ok ? setSight(r.value) : setProblem(r.message)));
    }
  }
  function choose(e: MouseEvent<SVGSVGElement>) {
    if (pinged.current) { pinged.current = false; return; } // the hold pinged: this click isn't a move
    if (panned.current) { panned.current = false; return; } // a drag panned: nor is this
    if (dropped.current) { dropped.current = false; return; } // a token was dropped: nor is this
    const to = spotOf(e);
    if (to && placing) return void place(placing.character, to);
    if (!to || !canMove) return;
    if (!acts) {
      if (declaring) {
        if (!ask?.spot) return;
        if (fog && !insidePolygon(to, fog)) return setProblem("You haven't seen that spot");
        return give(ask.name, { spot: to });
      }
      if (!mode) return; // a player walks with Move (or Run) on
      if (fog && !insidePolygon(to, fog)) return setProblem("You haven't seen that spot");
      setProblem(null);
      return void walkTo(to, mode === "run");
    }
    // F6P8 (Loren, (a)): the GM moves a token by dragging it, or by acting as it; no "Move here".
  }
  async function settle(hold: string, how: "carry-on" | "stop" | "step-in") {
    const r = await settleHold(run, hold, how, how === "step-in" ? note : "");
    if (!r.ok) return setProblem(r.message);
    setProblem(null);
    setStepping(null);
    setNote("");
    setSight(r.value);
  }
  async function ping(at: Point) {
    if (!acts && fog && !insidePolygon(at, fog)) return setProblem("Your character can't see that spot.");
    const r = await pingSpot(run, at, playing?.userId, acting ?? undefined);
    if (!r.ok) return setProblem(r.message);
    setProblem(null);
    setSight(r.value);
  }
  async function answer(id: string, go: boolean) {
    const r = await answerLink(run, id, go, playing?.userId, acting ?? undefined);
    if (!r.ok) return setProblem(r.message);
    setProblem(null);
    setSight(r.value);
  }
  async function place(character: string, at: Point) {
    const r = await placeCharacter(run, character, at);
    if (!r.ok) return setProblem(r.message);
    setProblem(null);
    setPlacingId(null);
    setSight(r.value);
  }
  /** The action a token is doing, until its time is used up or a rule interrupts it. */
  const doing = (token: string) => sight.doing.find((d) => d.token === token);
  // What the world's own system lets them declare, asked for one thing at a time; sent once it has everything.
  const can = sight.sight?.declares ?? [], what = declaring && can.find((d) => d.event === declaring.event), ask = what && nextAsk(what, declaring);
  async function take(next: Declaring) {
    const d = can.find((x) => x.event === next.event);
    setProblem(null);
    setMode(null);
    if (d && nextAsk(d, next)) return setDeclaring(next);
    setDeclaring(null);
    setSending(true);
    const r = await declareEvent(run, next, playing?.userId, acting ?? undefined);
    setSending(false);
    if (!r.ok) return setProblem(r.message);
    setSight(r.value);
  }
  const give = (name: string, value: Declare["given"][string]) => void (declaring && take({ ...declaring, given: { ...declaring.given, [name]: value } }));
  async function walkTo(to: Point, running: boolean) {
    if (!mover) return;
    const r = await moveToken(run, mover, to, playing?.userId, running, acting ?? undefined);
    if (!r.ok) return setProblem(r.message);
    setSight(r.value);
  }
  async function encounter(what: string) {
    setProblem(null); setMode(null); setDeclaring(null); setSending(true);
    const r = await encounterDo(run, what, playing?.userId, acting ?? undefined);
    setSending(false);
    if (!r.ok) return setProblem(r.message);
    setSight(r.value);
  }
  const running = sight.sight?.speeds?.running ?? 0;

  return (
    <div className={`play ${gm ? "play-gm" : "play-player"}`}>
      <header className="play-top">
        <h1>{view.name}</h1>
        <span className={`chip ${gm ? "chip-amber" : "chip-teal"}`}>{gm ? "GM" : view.viewer === "player" ? "Player" : "Spectator"}</span>
        <span className="chip">{sight.encounter ? `Encounter · round ${sight.encounter.round}` : state}</span>
        {sight.watching && <span className="chip chip-teal">Watching as {sight.watching}</span>}
        {placing && sight.place && (
          // F6P9 (the old app): "Place the party." over the map, a button for each still to place.
          <span className="play-place row" role="status">
            <span><strong>Place the party.</strong> {placeLine(placing)}</span>
            {sight.place.who.map((c) => (
              <button key={c.character} type="button" className={`small${c.character === placing.character ? "" : " secondary"}`} aria-pressed={c.character === placing.character} onClick={() => setPlacingId(c.character)}>{c.name}</button>
            ))}
          </span>
        )}
        {sight.acting && (
          <span className="play-acting row" role="status">
            <span className={`chip ${sight.acting.how === "watching" ? "chip-amber" : "chip-teal"}`}>{actingLine(sight.acting)}</span>
            <button type="button" className="small secondary" onClick={() => void actAs(null)}>Back to GM</button>
          </span>
        )}
        {playing && (
          <span className="play-acting row" role="status">
            <span className="chip chip-teal">Playing as {playing.name}</span>
            {playedFor.filter((m) => m.userId !== playing.userId).map((m) => (
              <button key={m.userId} type="button" className="small secondary" onClick={() => void playAs({ userId: m.userId, name: m.player })}>Play as {m.player}</button>
            ))}
            <button type="button" className="small" onClick={() => void playAs(null)}>Back to GM</button>
          </span>
        )}
      </header>
      {gm && (
        <aside className="play-left" aria-label="At the table">
          <h2 className="eyebrow">At the table</h2>
          <ul className="plain people">
            <li><span className="avatar amber">GM</span><span><strong>You</strong><small>GM</small></span></li>
            {alphabetical(spectators, (s) => s).map((s) => <li key={s}><span className="avatar">{initials(s)}</span><span><strong>{s}</strong><small>Spectator</small></span></li>)}
          </ul>
          {/* F6P2, as the old app's Session tool: the players' attendance, changed during play too, and Play as. */}
          {party && (status === "in-session" ? <Attendance run={run} party={party} manage onDone={setProblem} /> : (
            <ul className="plain people">
              {alphabetical(party.members, (m) => m.player).map((m) => (
                <li key={m.userId}><span className="avatar teal">{initials(m.player)}</span><span><strong>{m.player}</strong><small>Player · {m.character.name}</small></span></li>
              ))}
            </ul>
          ))}
          {status === "in-session" && (
            <>
              <h2 className="eyebrow play-section">Players you play</h2>
              {playedFor.length ? (
                <div className="row">
                  {playedFor.map((m) => <button key={m.userId} type="button" className="small" onClick={() => void playAs({ userId: m.userId, name: m.player })}>Play as {m.player}</button>)}
                </div>
              ) : <p className="muted small">{NONE_PLAYED}</p>}
            </>
          )}
          {status === "in-session" && !playing && (
            <RollAsk run={run} who={[...(party?.members ?? []).map((m) => ({ id: m.character.id, name: m.character.name })), ...sight.tokens.filter((t) => t.of.kind === "character" && !(party?.members ?? []).some((m) => m.character.id === t.of.id)).map((t) => ({ id: t.of.id, name: t.name }))]}
              asked={asked} onAsked={rollsAgain} />
          )}
          {!!(sight.holds.length || creatureOffers.length || sight.encounter?.tie) && (
            <>
              <h2 className="eyebrow play-section">Waiting for you</h2>
              <ol className="plain play-holds">
                {sight.encounter?.tie && (
                  <li>
                    <p>{tieWords(sight.encounter.tie)}</p>
                    <ul className="plain play-tie">
                      {sight.encounter.tie.who.map((w) => (
                        <li key={w.token}><span><strong>{w.name}</strong> <span className="muted small">{w.words}</span></span>
                          <button type="button" className="small" disabled={sending} onClick={() => void encounter(`ties/${sight.encounter!.tie!.id}/${encodeURIComponent(w.token)}`)}>{w.name} goes first</button></li>
                      ))}
                    </ul>
                  </li>
                )}
                {sight.holds.map((h, i) => (
                  <li key={h.id}>
                    <p><strong>{h.name}</strong> {h.cause ? holdReason(h.cause) : ""}</p>
                    {i === 0 && (stepping === h.id ? (
                      <div className="play-step-in">
                        <label className="play-field">What happens
                          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
                        </label>
                        <button type="button" className="small" onClick={() => void settle(h.id, "step-in")}>Done</button>
                        <button type="button" className="link" onClick={() => setStepping(null)}>Cancel</button>
                      </div>
                    ) : (
                      <div className="play-hold-actions">
                        <button type="button" className="small" onClick={() => void settle(h.id, "carry-on")}>Carry on</button>
                        <button type="button" className="small secondary" onClick={() => void settle(h.id, "stop")}>Stop there</button>
                        <button type="button" className="small secondary" onClick={() => setStepping(h.id)}>Step in</button>
                      </div>
                    ))}
                  </li>
                ))}
                {creatureOffers.map((o) => (
                  <li key={o.id}>
                    <p><strong>{o.name}</strong> reached the way to {o.to}. Go to {o.to}?</p>
                    <div className="play-hold-actions">
                      <button type="button" className="small" onClick={() => void answer(o.id, true)}>Go</button>
                      <button type="button" className="small secondary" onClick={() => void answer(o.id, false)}>Stay</button>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}
          <h2 className="eyebrow play-section">The map</h2>
          <label className="play-check"><input type="checkbox" checked={showWalls} onChange={(e) => setShowWalls(e.target.checked)} /> Show wall lines</label>
          {!!party?.members.length && (
            <label className="play-field">Watch as
              <select value={watch ?? ""} onChange={(e) => void watchAs(e.target.value || null)}>
                <option value="">Yourself: everything</option>
                {alphabetical(party.members, (m) => m.character.name).map((m) => <option key={m.character.id} value={m.character.id}>{m.character.name}</option>)}
              </select>
            </label>
          )}
        </aside>
      )}
      <main className="play-map" aria-label={level ? `Map of ${level.name}` : "The map"}>
        {!level ? <p className="muted play-empty">{gm ? GM_NO_MAP : PLAYER_NO_MAP}</p> : (
          <svg ref={svg} viewBox={`${x} ${y} ${w} ${h}`} preserveAspectRatio="xMidYMid meet" style={{ background: level.background }} onClick={choose}
            onPointerDown={press} onPointerMove={drag} onPointerUp={letGo} onPointerCancel={letGo} onPointerLeave={letGo} onContextMenu={(e) => (hold.current || gm) && e.preventDefault()}>
            <defs>
              {fog && <mask id="play-sight"><rect x={x - 1000} y={y - 1000} width={w + 2000} height={h + 2000} fill="white" /><polygon points={fog.map((p) => `${p.x},${p.y}`).join(" ")} fill="black" /></mask>}
            </defs>
            {/* F6P4 (the old play map): the map image, then its tiles, under the fog and the tokens (G1: no grid, anywhere). */}
            {level.map && mapFeet && <image href={level.map.url} x={0} y={0} width={mapFeet.width} height={mapFeet.height} preserveAspectRatio="none" />}
            {level.tiles.map((t, i) => (
              <image key={i} href={t.url} x={t.x} y={t.y} width={t.width} height={t.height} preserveAspectRatio="none"
                transform={t.rotation ? `rotate(${t.rotation} ${t.x + t.width / 2} ${t.y + t.height / 2})` : undefined} />
            ))}
            {/* W3b: the level's lighting, as the editor draws it, flickering on the server's clock. */}
            <SoftLamps lamps={level.lights} perFoot={1} view={mapFeet ?? { width: 100, height: 100 }} illumination={level.illumination} clock={clock} />
            {gm && showWalls && level.walls.map((s, i) => <line key={i} x1={s.a.x} y1={s.a.y} x2={s.b.x} y2={s.b.y} className={s.door ? (s.open ? "play-door open" : "play-door") : "play-wall"} />)}
            {placing && sight.place && sight.place.level === level.id && (
              <rect className="play-start" x={Math.min(sight.place.a.x, sight.place.b.x)} y={Math.min(sight.place.a.y, sight.place.b.y)}
                width={Math.abs(sight.place.a.x - sight.place.b.x)} height={Math.abs(sight.place.a.y - sight.place.b.y)} />
            )}
            {target && <g className="play-target"><circle cx={target.x} cy={target.y} r={1.6} /><circle cx={target.x} cy={target.y} r={0.3} /></g>}
            {(lifted ? tokens.map((t) => (t.id === lifted.id ? { ...t, at: lifted.at } : t)) : tokens).map((t, i) => (
              <g key={t.id} data-token={t.id} className={`play-token ${t.id === (chosen ?? mineId) ? "picked" : t.from === "party" ? "party" : "other"}${lifted?.id === t.id ? " lifted" : ""}`} role="button" aria-label={t.name}
                onClick={(e) => {
                  e.stopPropagation();
                  if (dropped.current) { dropped.current = false; return; }
                  if (declaring && ask?.token) return give(ask.name, { token: t.id });
                  // F6P8 (the old app): the GM clicks a token to act as it (or another, to switch); players pick.
                  if (gm && !playing) return void actAs(t.id === acting ? null : t.id);
                  setChosen(t.id); setTarget(null);
                }}>
                <circle cx={t.at.x} cy={t.at.y} r={2.2} />
                <text x={t.at.x} y={t.at.y + 0.6} textAnchor="middle" className="play-initials">{initials(t.name)}</text>
                <title>{t.name}</title>
                {/* A name under each token, unless an earlier one stands within 8 ft (then it shows when picked). */}
                {(t.id === chosen || !tokens.slice(0, i).some((o) => Math.hypot(o.at.x - t.at.x, o.at.y - t.at.y) < 8)) && <text x={t.at.x} y={t.at.y + 4.6} textAnchor="middle" className="play-name">{t.name}</text>}
              </g>
            ))}
            {/* It lies over the tokens, so it lets a click through while one of them is asked for. */}
            {fog && <rect x={x - 1000} y={y - 1000} width={w + 2000} height={h + 2000} className="play-fog" mask="url(#play-sight)" style={ask?.token ? { pointerEvents: "none" } : undefined} />}
            {rings.map((r) => {
              // As the old app drew them: two rings growing from 6 to 40 px a second, a 4 px dot and the name 14 px
              // above, the same size at any zoom; the GM's yellow, a player's blue. Started where the ping is up to.
              const late = -(PING_MS - (r.until - Date.now()));
              return (
                <g key={r.id} className={`play-ping ${r.gm ? "gm" : ""}`} aria-label={pingWords(r.name)} style={{ animationDelay: `${late}ms` }}>
                  {[0, 250].map((lag) => (
                    <circle key={lag} cx={r.at.x} cy={r.at.y} r={40 * px} vectorEffect="non-scaling-stroke" className="play-ping-ring" style={{ animationDelay: `${late - lag}ms` }} />
                  ))}
                  <circle cx={r.at.x} cy={r.at.y} r={4 * px} className="play-ping-dot" />
                  <text x={r.at.x} y={r.at.y - 14 * px} textAnchor="middle" className="play-ping-name" style={{ fontSize: 12 * px, strokeWidth: 3 * px }}>{r.name}</text>
                </g>
              );
            })}
          </svg>
        )}
        {level && <p className="play-level">{level.name}</p>}
        {level?.map && <img src={level.map.url} alt="" className="map-probe" onLoad={(e) => setMapSize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}
          ref={(el) => { if (el?.complete && el.naturalWidth) setMapSize((v) => v ?? { width: el.naturalWidth, height: el.naturalHeight }); }} />}
        <div className="play-zoom">
          <span className="muted small">{panHint(gm)}</span>
          <span className="chip">{zoomLabel(zoom)}</span>
          <button type="button" className="small secondary" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>Reset view</button>
        </div>
      </main>
      <aside className="play-right" aria-label="Selected">
        {picked ? (
          <>
            <h2>{picked.name}{picked.of.kind === "character" && playedBy(picked.of.id) ? ` · ${playedBy(picked.of.id)}` : ""}</h2>
            <p className="muted">{picked.walking != null ? "Walking" : held(picked.id) ? "Waiting for the GM" : sight.encounter ? "In the encounter" : status === "in-session" ? "Free movement" : "Waiting for the session"}</p>
            <dl className="play-facts"><dt>Doing</dt><dd>{doing(picked.id) ? doingWords(doing(picked.id)!) : picked.walking != null ? "Walking" : held(picked.id) ? "Stopped" : sight.encounter ? (sight.encounter.second === null ? "Planning" : "Nothing") : status === "in-session" ? "Exploring" : "Resting"}</dd><dt>On</dt><dd>{level?.name}</dd></dl>
            {acts && <p className="muted small">Click a token to act as it; hold and drag one to move it there at once.</p>}
          </>
        ) : <p className="muted">Choose a token on the map to see it here.</p>}
        {sight.encounter ? <EncounterPanel of={sight.encounter} gm={gm && !playing} busy={sending} go={(what) => void encounter(what)} act={(token) => void actAs(token)} />
          : gm && !playing && status === "in-session" && <p className="play-actions"><button type="button" className="secondary" disabled={sending} onClick={() => void encounter("encounter/start")}>Start an encounter</button></p>}
        {!watchingOnly && status === "in-session" && <LiveCommands run={run} playing={playing?.userId} token={chosen ?? mineId ?? null} changed={sight} />}
        {!acts && !watchingOnly && mineId && status === "in-session" && (
          <section className="play-actions" aria-label="Actions">
            <h2>Actions</h2>
            {doing(mineId) && <p role="status">{doingWords(doing(mineId)!)}</p>}
            {can.length > 0 && <DeclareActions can={can} now={declaring} busy={sending || held(mineId) || !!doing(mineId) || (!!sight.encounter && sight.encounter.second !== null)} begin={(d) => { setProblem(null); if (d) void take({ event: d.event, given: {} }); else setDeclaring(null); }} give={give} />}
            {!sight.sight?.ruled && !sight.encounter && <div className="play-tiles">
              {(["move", "run"] as const).map((id) => (
                <button key={id} type="button" className={`play-tile${mode === id ? " on" : ""}`} aria-pressed={mode === id} title={tileTitle(id, running)}
                  disabled={!canMove || (id === "run" && running <= 0)} onClick={() => { setDeclaring(null); setMode((m) => pressTile(m, id, running)); }}>
                  <strong>{tileLabel(id)}</strong>{tileNote(id, running) && <span className="small muted">{tileNote(id, running)}</span>}
                </button>
              ))}
            </div>}
            {mode && <p className="muted small">{tileTitle(mode, running)}</p>}
          </section>
        )}
        {!gm && mineId && status !== "in-session" && <p className="muted">Only during a session</p>}
        {!gm && held(mineId) && picked?.walking == null && <p className="play-waiting" role="status">Waiting for the GM</p>}
        {offer && tokens.find((t) => t.id === offer.token)?.walking == null && (
          // F6P7 (the old app): a dialog over the map, "Go to X?" with "Stay here" and "Go to X", in the app's dialog look.
          <dialog open className="confirm play-link" aria-labelledby="play-link-title">
            <h2 id="play-link-title">{linkWords(offer.to).title}</h2>
            <p className="actions end">
              <button type="button" className="secondary" onClick={() => void answer(offer.id, false)}>{linkWords(offer.to).stay}</button>
              <button type="button" autoFocus onClick={() => void answer(offer.id, true)}>{linkWords(offer.to).go}</button>
            </p>
          </dialog>
        )}
        <RuleRolls run={run} rolls={sight.rolls} gm={gm && !playing} playing={playing?.userId} acting={acting ?? undefined} onSight={setSight} />
        {myRoll.open && <RollPrompt run={run} rolls={myRoll} playing={playing?.userId} onChange={setMyRoll} />}
        {problem && <p className="error" role="alert">{problem}</p>}
      </aside>
      <footer className="play-bottom">
        <a className="link" href="#play-log">Log</a>
        <span className="muted">{atTable} at the table</span>
        <span className="muted play-where">{campaignName} · Session {Math.max(1, view.state.session)}</span>
      </footer>
      <section id="play-log" className="play-log" aria-label="The run's log">{log}</section>
    </div>
  );
}
