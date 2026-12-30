/** A world played on a drawn system: a level, creatures on it, and players whose characters stand on it, mid-session. */
import assert from "node:assert/strict";
import { NEW_CREATURE } from "@wanderlust/contracts";
import type { start } from "./drawing.ts";

type Pt = { x: number; y: number };
type S = Pick<Awaited<ReturnType<typeof start>>, "t" | "gm" | "sys">;
export async function table(s: S, o: { players: Record<string, Pt>; /** In the run, and not on the map yet. */ unplaced?: string[]; creatures?: Record<string, Pt>; structures?: object[]; triggers?: object[]; hazards?: object[] }) {
  const call = (path: string, who: string, json?: unknown, method = json === undefined ? "GET" : "POST") => s.t.call(path, who, json === undefined && method === "GET" ? {} : { method, json });
  const ok = async (path: string, who: string, json?: unknown, method?: string) => { const r = await call(path, who, json, method); assert.ok(r.status < 300, `${path}: ${JSON.stringify(r.body)}`); return r.body; };
  const { gm } = s, w = "/worlds/" + (await ok("/worlds", gm, { name: "Throwaway world", systemId: s.sys.id })).id;
  const place = (await ok(w + "/locations", gm, { fields: { name: "A yard", description: "", parent: null } })).id;
  const level = (await ok(w + "/levels", gm, { fields: { name: "Yard", location: place }, place: null })).id as string;
  const add = (part: string, fields: object) => ok(`${w}/${part}`, gm, { fields: { level, ...fields } });
  const body = (await ok(w + "/creatures", gm, { fields: { ...NEW_CREATURE, name: "Someone", type: "humanoid", health: "5d1", playable: true } })).id;
  for (const x of o.structures ?? []) await add("structures", x);
  for (const x of o.triggers ?? []) await add("triggers", x);
  for (const x of o.hazards ?? []) await add("hazards", x);
  for (const [name, at] of Object.entries(o.creatures ?? {})) await add("placements", { at, name, creature: (await ok(w + "/creatures", gm, { fields: { ...NEW_CREATURE, name, type: "humanoid", health: "5d1" } })).id });
  await ok(w + "/versions", gm, {});
  const campaign = (await ok(w + "/campaigns", gm, { name: "Throwaway campaign" })).id, c = `${w}/campaigns/${campaign}`;
  await ok(c + "/party-start", gm, { fields: { level, a: { x: -200, y: -200 }, b: { x: 200, y: 200 } } });
  await ok(c + "/versions", gm, {});
  const run = (await ok(c + "/runs", gm, { name: "Throwaway run" })).id, r = `${c}/runs/${run}`;
  const who: Record<string, string> = { gm };
  for (const name of [...Object.keys(o.players), ...(o.unplaced ?? [])]) {
    const email = `${name.toLowerCase()}@example.test`, me = (who[name] = await s.t.token("email|" + name, email));
    await ok(c + "/players", gm, { email, name: name + "'s player", run: { id: run, mode: "new" } });
    await ok(`/me/campaigns/${campaign}/join`, me, {});
    await ok(c + "/my-character", me, { name, creature: body, profession: null, description: "", background: "", image: null, tokenOverhead: null, tokenSide: null });
    const user = (await ok(c + "/players", gm)).players.find((p: any) => p.email === email).userId;
    await ok(`${c}/players/${user}/approve`, gm, {});
    await ok(`${c}/my-character/runs/${run}/join`, me, {});
  }
  for (const type of ["open-session", "begin-session"]) await ok(r + "/commands", gm, { idempotencyKey: "throwaway-" + type, command: { type } });
  for (const p of (await ok(r + "/sight", gm)).place?.who ?? []) if (o.players[p.name]) await ok(r + "/sight/place", gm, { character: p.character, at: o.players[p.name] });
  const tokens = async () => Object.fromEntries((await ok(r + "/sight", gm)).tokens.map((t: any) => [t.name, t])) as Record<string, { id: string; at: Pt; walk: { path: Pt[]; feetPerSecond: number } | null }>;
  const self = {
    s, w, c, r, level, campaign, run, who, call, ok, tokens,
    /** Where everyone stands now, to the hundredth of a foot. */
    spots: async () => Object.fromEntries(Object.entries(await tokens()).map(([n, t]) => [n, [Math.round(t.at.x * 100) / 100, Math.round(t.at.y * 100) / 100]])) as Record<string, [number, number]>,
    /** Everyone put back where they started (the GM's drag: no walk). */
    reset: async () => { const now = await tokens(); for (const [n, at] of Object.entries({ ...o.creatures, ...o.players })) await ok(`${r}/sight/tokens/${encodeURIComponent(now[n]!.id)}/put`, gm, { to: at }); },
    /** What's in the world and the campaign now, in the run: the world published, the campaign brought up to it and published, and the run after them. */
    catchUp: async () => {
      const n = (await ok(w + "/versions", gm, {})).number;
      await ok(c + "/rebase", gm, { to: n });
      await ok(r + "/rebase", gm, { to: (await ok(c + "/versions", gm, {})).number });
    },
    sight: (name: string) => ok(r + "/sight", who[name]!),
    declare: (name: string, event: string, given: object, q = "") => call(r + "/sight/declare" + q, who[name]!, { event, given }),
    log: async () => ((await ok(r, gm)).log as { what: any }[]).map((e) => e.what),
  };
  return self;
}
export const lengthOf = (path: Pt[]) => path.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y), 0);
