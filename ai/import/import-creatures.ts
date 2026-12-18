/**
 * Imports the 78 generated creatures (ai/generated: night-shift, the-unclaimed, before-the-fall) through the app's
 * API, so each goes through the same checks as the app's own screens. Batches 1 and 2 become the world's creatures.
 * Batch 3 are distinct individuals (Loren, 2026-12-13), so they become characters of one campaign: each an instance
 * of a plain "Londoner" creature in the world, with everything else (stats, description, actions, art) its own.
 *
 *   node --env-file-if-exists=.env.local --experimental-transform-types --no-warnings ai/import/import-creatures.ts \
 *     --world <id> [--campaign <id>] [--api http://localhost:3001] [--batch 1|2|3] [--only a,b,c] [--dry-run]
 *
 * Without --campaign, batch 3 is skipped (characters exist only in a campaign).
 *
 * Sign-in: TEW_TOKEN holds an Auth0 access token for the world's GM (copy it from a signed-in browser session).
 * Run it again at any time: a creature (or character) whose name is already there is updated, not duplicated; an image whose
 * name is already in the media library is reused; a missing image is skipped (re-run once it exists).
 * --dry-run checks everything against the contracts without signing in and writes ai/import/out/preview.json.
 *
 * The numbers (health, attributes, featured speed) and the art come from each bestiary.json; everything rewritten
 * (names, descriptions, action wording and mechanics) is in ./curated, joined by the catalogue's letter.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { wanderlustClient, type Result } from "../../packages/client/src/index.ts";
import { CreatureFields, ItemAction, OwnFields, type ActionFields, type Character, type Creature, type EffectFields, type MediaUse } from "../../packages/contracts/src/index.ts";
import { NEW_ACTION } from "../../packages/engine/src/actionCard.ts";
import { NO_SAVE_DC } from "../../packages/engine/src/aoe.ts";
import { isDiceFormula } from "../../packages/engine/src/itemTypes.ts";
import { BEFORE_THE_FALL } from "./curated/before-the-fall.ts";
import { NIGHT_SHIFT } from "./curated/night-shift.ts";
import { THE_UNCLAIMED } from "./curated/the-unclaimed.ts";
import type { Act, Curated, Move } from "./curated/types.ts";

const here = import.meta.dirname;
const generated = resolve(here, "../generated");
const BATCHES = [
  { n: 1, folder: "night-shift", curated: NIGHT_SHIFT, as: "creature" },
  { n: 2, folder: "the-unclaimed", curated: THE_UNCLAIMED, as: "creature" },
  { n: 3, folder: "before-the-fall", curated: BEFORE_THE_FALL, as: "character" },
] as const;

/** The world creature batch 3's characters are instances of. Each character holds its own values over it. */
const still = { value: 0, dist: "ft", per: "s" } as const;
const LONDONER: CreatureFields = {
  name: "Londoner", type: "humanoid", height: 1.7, health: "1d8",
  description: "An ordinary man or woman of London, 1890 to 1920. The campaign's named people are each a Londoner, with their own looks, numbers and ways of handling trouble.",
  attributes: { might: 10, intellect: 10, wisdom: 10, charisma: 10, fortitude: 10, sanity: 10, agility: 10 },
  movement: { walking: { value: 5, dist: "ft", per: "s" }, running: { value: 10, dist: "ft", per: "s" }, swimming: { value: 2, dist: "ft", per: "s" }, climbing: { value: 2, dist: "ft", per: "s" }, crawling: { value: 2, dist: "ft", per: "s" }, jumping: still, flying: still },
  image: null, tokenOverhead: null, tokenSide: null, equipment: {}, effects: [], actions: [],
};

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
const flag = (name: string) => process.argv.includes(`--${name}`);

type Source = {
  id: string; name: string; health: string; attributes: CreatureFields["attributes"];
  movement: { mode: string; feetPerSecond: number }; art: { portrait: string; overhead: string; side: string };
};

const SOURCE_MOVES: Record<string, Move> = { walk: "walking", run: "running", swim: "swimming", fly: "flying", climb: "climbing", crawl: "crawling", jump: "jumping" };
const MOVES: Move[] = ["walking", "running", "swimming", "climbing", "crawling", "jumping", "flying"];
const PICTURES = [
  { field: "image", art: "portrait", use: "portrait" },
  { field: "tokenOverhead", art: "overhead", use: "token" },
  { field: "tokenSide", art: "side", use: "token" },
] as const satisfies readonly { field: keyof CreatureFields; art: keyof Source["art"]; use: MediaUse }[];

/** One curated action as the app keeps it: an action copy (from no library action) with copies of its effects. */
function actionOf(a: Act, effects: Map<string, EffectFields> | null): ItemAction {
  const kind = a.combat ? (a.kind ?? "action") : "free";
  const area = a.burst ? { areaShape: "circle" as const, areaFt: a.burst, areaAt: a.range ? "" as const : "self" as const }
    : a.line ? { areaShape: "line" as const, areaFt: a.line, areaAt: "" as const }
    : a.cone ? { areaShape: "cone" as const, areaFt: a.cone, areaAt: "" as const }
    : { areaShape: "" as const, areaFt: 0, areaAt: "" as const };
  const named = [...(a.fx ? [{ name: a.fx, on: "target" as const }] : []), ...(a.selfFx ? [{ name: a.selfFx, on: "self" as const }] : [])];
  const action: ActionFields = {
    ...NEW_ACTION,
    name: a.name,
    description: a.text,
    kind,
    seconds: kind === "action" ? 2 : kind === "bonus" ? 1 : 0,
    damage: a.dmg?.[0] ?? null,
    damageType: a.dmg?.[1] ?? "",
    saveDc: a.save?.[1] ?? NO_SAVE_DC,
    saveAttr: a.save?.[0] ?? "agility",
    saveHalf: false,
    durationAmount: a.lasts?.[0] ?? 0,
    durationUnit: a.lasts?.[1] ?? "",
    rangeFt: a.range ?? (area.areaShape && area.areaAt === "self" ? 0 : 5),
    ...area,
    targets: a.self ? "self" : "",
    effects: named,
  };
  return {
    from: "",
    action,
    // In a dry run there's no world to copy the starter effects from; the copies get filled in for real.
    effects: named.map((e) => ({ from: e.name, effect: effects?.get(e.name) ?? placeholderEffect(e.name) })),
  };
}

const placeholderEffect = (name: string): EffectFields => ({
  name, description: "", rules: [], duration: "permanent", applySaveAttr: "", applySaveDc: 0, applySaveOutcome: "negates",
  saveAttr: "", saveDc: 0, saveWhen: "end", saveAction: false, endsOnDamage: false, endsOnAttack: false, endsOnTrigger: false,
  concentration: false, reapply: "refresh", stackLimit: 0,
});

/** The creature's fields, its pictures left out (they're linked once uploaded). */
function fieldsOf(c: Curated, s: Source, effects: Map<string, EffectFields> | null): CreatureFields {
  const featured = c.featured ?? SOURCE_MOVES[s.movement.mode];
  if (!featured) throw new Error(`${c.name}: the source's movement "${s.movement.mode}" needs a 'featured' mode in the curated file`);
  const speed = (v: number) => ({ value: v, dist: "ft" as const, per: "s" as const });
  const movement = Object.fromEntries(MOVES.map((m) => [m, speed(0)])) as CreatureFields["movement"];
  for (const [m, v] of Object.entries(c.moves ?? {})) movement[m as Move] = speed(v);
  movement[featured] = speed(s.movement.feetPerSecond);
  return {
    name: c.name, type: c.type, description: c.description, height: c.height, health: s.health, attributes: s.attributes,
    movement, image: null, tokenOverhead: null, tokenSide: null, equipment: {}, effects: [],
    actions: c.actions.map((a) => actionOf(a, effects)),
  };
}

/** What the API would refuse that the contracts don't catch (its dice checks). */
function problems(f: CreatureFields): string[] {
  const out: string[] = [];
  if (!isDiceFormula(f.health)) out.push(`health "${f.health}" isn't dice`);
  for (const { action: a } of f.actions) {
    if (a.damage && !isDiceFormula(a.damage)) out.push(`${a.name}: damage "${a.damage}" isn't dice`);
    if (a.description.length > 4000) out.push(`${a.name}: description too long`);
  }
  if (f.description.length > 4000) out.push("description too long");
  return out;
}

async function main() {
  const dry = flag("dry-run");
  const worldId = arg("world");
  if (!dry && !worldId) throw new Error("Name the world: --world <id> (or --dry-run).");
  const campaignId = arg("campaign");
  const batch = arg("batch") ? Number(arg("batch")) : null;
  const only = arg("only")?.split(",").map((s) => s.trim().toLowerCase()) ?? null;
  const token = process.env.TEW_TOKEN?.trim();
  if (!dry && !token) throw new Error("Set TEW_TOKEN to your Auth0 access token (see the README).");
  const api = arg("api") ?? process.env.API_URL ?? "http://localhost:3001";

  const client = wanderlustClient({ baseUrl: api, token: () => token });
  const world = worldId ? client.world(worldId) : null;
  const must = <T>(r: Result<T>, what: string): T => { if (!r.ok) throw new Error(`${what}: ${r.error.message}`); return r.value; };

  // The world's own copies of the starter effects, the creatures already there, and its media by name.
  const effects = world ? new Map(must(await world.effects.list(), "listing effects").map((e) => [e.fields.name, e.fields])) : null;
  const existing = world ? new Map(must(await world.creatures.list(), "listing creatures").map((c) => [c.fields.name, c])) : new Map<string, Creature>();
  const campaign = world && campaignId ? world.campaign(campaignId) : null;
  const characters = campaign ? new Map(must(await campaign.characters.list(), "listing characters").map((c) => [c.fields.name, c])) : new Map<string, Character>();
  const media = world ? new Map(must(await world.media.list({ kind: "image" }), "listing media").assets.map((m) => [m.name, m.id])) : new Map<string, string>();

  const report: { batch: string; id: string; name: string; result: string; missingArt: string[]; problems: string[] }[] = [];
  const preview: CreatureFields[] = [];

  for (const b of BATCHES) {
    if (batch && b.n !== batch) continue;
    if (b.as === "character" && !dry && !campaign) { console.log(`skipped   ${b.folder}: characters need --campaign <id>`); continue; }
    // Its characters' creature: made (or brought up to date) in the world first.
    let londoner: string | null = null;
    if (b.as === "character" && !dry) {
      const had = existing.get(LONDONER.name);
      const r = had ? await world!.creatures.save(had, LONDONER) : await world!.creatures.add(LONDONER);
      londoner = must(r, "saving the Londoner creature").id;
    }
    const source = JSON.parse(await readFile(join(generated, b.folder, "bestiary.json"), "utf8")) as { entries: Source[] };
    const byId = new Map(source.entries.map((e) => [e.id, e]));
    for (const c of b.curated) {
      if (only && !only.includes(c.id)) continue;
      const s = byId.get(c.id);
      if (!s) throw new Error(`${b.folder}: no source entry "${c.id}" for ${c.name}`);
      const fields = fieldsOf(c, s, effects);
      const row = { batch: b.folder, id: c.id, name: c.name, result: "", missingArt: [] as string[], problems: [] as string[] };
      for (const e of fields.actions.flatMap((a) => a.effects)) if (effects && !effects.has(e.from)) row.problems.push(`the world has no "${e.from}" effect`);

      for (const p of PICTURES) {
        const file = join(generated, b.folder, s.art[p.art]);
        if (!existsSync(file)) { row.missingArt.push(s.art[p.art]); continue; }
        const name = `${b.folder}/${s.art[p.art]}`;
        if (!world) continue;
        let assetId = media.get(name);
        if (!assetId) {
          const bytes = await readFile(file);
          const up = await world.media.upload({ name, type: "image/png", size: (await stat(file)).size, blob: new Blob([bytes], { type: "image/png" }) }, p.use);
          if (!up.ok) { row.problems.push(`uploading ${name}: ${up.error.message}`); continue; }
          assetId = up.value.id;
          media.set(name, assetId);
        }
        (fields as Record<string, unknown>)[p.field] = assetId;
      }

      const parsed = CreatureFields.safeParse(fields);
      if (!parsed.success) row.problems.push(...parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
      row.problems.push(...problems(fields));
      preview.push(fields);

      // A character's own values: everything but its name and its creature's equipment.
      const { name: _n, equipment: _e, ...own } = fields;
      if (b.as === "character") {
        const o = OwnFields.safeParse(own);
        if (!o.success) row.problems.push(...o.error.issues.map((i) => `own.${i.path.join(".")}: ${i.message}`));
      }

      if (dry || row.problems.length) { row.result = row.problems.length ? "refused" : b.as === "character" ? "ok (char)" : "ok"; report.push(row); continue; }
      if (b.as === "character") {
        const had = characters.get(c.name);
        const r = had
          ? await campaign!.characters.save(had, { creature: londoner!, own })
          : await campaign!.characters.add({ name: c.name, creature: londoner!, rank: null, own });
        row.result = r.ok ? (had ? "updated" : "created") : `failed: ${r.error.message}`;
        if (r.ok) characters.set(c.name, r.value);
        report.push(row);
        continue;
      }
      const had = existing.get(c.name);
      if (had) {
        const r = await world!.creatures.save(had, fields);
        row.result = r.ok ? "updated" : `failed: ${r.error.message}`;
      } else {
        const r = await world!.creatures.add(fields);
        row.result = r.ok ? "created" : `failed: ${r.error.message}`;
        if (r.ok) existing.set(c.name, r.value);
      }
      report.push(row);
    }
  }

  const out = join(here, "out");
  await mkdir(out, { recursive: true });
  if (dry) await writeFile(join(out, "preview.json"), JSON.stringify(preview, null, 2));
  await writeFile(join(out, dry ? "dry-run-report.json" : "import-report.json"), JSON.stringify(report, null, 2));
  for (const r of report) console.log(`${r.result.padEnd(9)} ${r.batch}/${r.id} ${r.name}${r.missingArt.length ? `  (no art yet: ${r.missingArt.join(", ")})` : ""}${r.problems.length ? `\n          ${r.problems.join("\n          ")}` : ""}`);
  const count = (k: string) => report.filter((r) => r.result.startsWith(k)).length;
  console.log(`\n${report.length} imported (${report.filter((r) => r.batch === "before-the-fall").length} as characters): ${dry ? `${count("ok")} ok` : `${count("created")} created, ${count("updated")} updated`}, ${count("refused") + count("failed")} with problems, ${report.filter((r) => r.missingArt.length).length} missing some art.`);
  if (count("refused") + count("failed")) process.exitCode = 1;
}

await main();
