import type { CharacterId, CreatureId, LevelId } from "@tew/domain";
import { tokensContract } from "@tew/services/contracts/tokens";
import { SINGLE } from "@tew/services/scope";
import { sqliteTokens } from "@/lib/db/tokensRepository";
import { character, creature, level } from "./seed";

let n = 0;
tokensContract("SQLite tokens", () => sqliteTokens, SINGLE, () => level(`L${++n}`) as LevelId,
  () => { const name = `Rat ${++n}`; return { id: creature(name) as CreatureId, name }; },
  () => { const name = `Annis ${++n}`; return { id: character(name) as CharacterId, name }; });
