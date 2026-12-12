/**
 * `pnpm engine:demo` (G5 task 4): the actor's story in the terminal. Ada Marsh is assembled from her sources again
 * after each change to them; the actor is never stored or changed. Sources come from tests/samples.ts (no database).
 */
import { assemble, sourceName } from "../src/assemble.ts";
import type { AssembledActor } from "../src/actor.ts";
import type { ActorSources } from "../src/sources.ts";
import { usingDice } from "../src/dice.ts";
import { ada, BEAT_COP, CURSE, DETECTIVE, DOCK_WORKER, PRIVATE_EYE, WORN_REVOLVER } from "../tests/samples.ts";

const say = (s = "") => console.log(s);
const sheet = (a: AssembledActor) => {
  say(`  ${a.name}: health ${a.hp} of ${a.maxHp}; walks ${a.speeds.walking.value} ft a round; darkvision ${a.senses?.darkvision ?? 0} ft`);
  say(`  attributes: ${Object.entries(a.attributes).map(([k, v]) => `${k} ${v.value}`).join(", ")}`);
  for (const [k, v] of Object.entries(a.attributes).filter(([, v]) => v.from.length)) {
    say(`    ${k} ${v.value}: ${v.from.map((f) => `${f.part} from ${sourceName(f.source)}`).join(", ")}`);
  }
  say(`  actions: ${a.actions.map((x) => `${x.action.name} (${sourceName(x.from)})`).join(", ")}`);
  for (const m of a.modifiers.filter((m) => !m.target.startsWith("attribute:"))) say(`    ${m.value} to ${m.target.replace(/^\w+:/, "")}, from ${sourceName(m.from)}`);
  if (Object.keys(a.resist ?? {}).length) say(`  takes damage: ${Object.entries(a.resist!).map(([t, r]) => `${t} ${r.join("/")}`).join(", ")}`);
  if (a.effects.length) say(`  effects: ${a.effects.map((e) => (e.from.kind === "effect" ? `${e.name} (on her)` : `${e.name} (${sourceName(e.from)})`)).join(", ")}`);
};
const attack = (a: AssembledActor) => usingDice([12], () => { const r = a.attack(); return `${r.total} (${r.text})`; });
let sources: ActorSources = ada();
const step = (what: string, change: Partial<ActorSources>) => {
  sources = { ...sources, ...change };
  say(`\n${what}`);
  const a = assemble(sources);
  sheet(a);
  return a;
};

say("G5, the actor: assembled from its sources each time, never stored.");
step("A Human Beat cop, nothing worn:", {});
step("She rises to Detective (ranks are cumulative):", { ranks: [BEAT_COP, DETECTIVE] });
step("Then Private eye; she keeps what Beat cop and Detective gave:", { ranks: [BEAT_COP, DETECTIVE, PRIVATE_EYE] });
const armed = step("She takes a revolver in her main hand:", { worn: [WORN_REVOLVER] });
say(`  an attack with a d20 of 12: ${attack(armed)}`);
const unarmed = step("She puts it away:", { worn: [] });
say(`  an attack with a d20 of 12: ${attack(unarmed)}`);
step("A curse lands on her (a lasting effect, on the character):", { effects: [{ effect: CURSE, roundsLeft: null, by: null }] });
step("A background, one more source (a placeholder until backgrounds are designed):", { background: DOCK_WORKER });
const inRun1 = assemble(structuredClone(sources)), inRun2 = assemble(structuredClone(sources));
say(`\nThe same character assembled for two runs gives the same actor: ${JSON.stringify(inRun1) === JSON.stringify(inRun2)}`);
