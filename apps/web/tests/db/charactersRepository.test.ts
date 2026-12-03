import type { CreatureId, RankId, UserId } from "@tew/domain";
import { charactersContract } from "@tew/services/contracts/characters";
import { SINGLE } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { sqliteCharacters } from "@/lib/db/charactersRepository";
import { creature } from "./seed";

let n = 0;
const player = () => Number(db.prepare("INSERT INTO users (name, username, password_hash) VALUES (?, ?, 'x')").run(`P${++n}`, `p${n}-${Date.now()}`).lastInsertRowid) as UserId;
const rank = () => Number(db.prepare("INSERT INTO ranks (name) VALUES ('Detective')").run().lastInsertRowid) as RankId;
charactersContract("SQLite characters", () => sqliteCharacters, SINGLE, () => { const name = `Human ${++n}`; return { id: creature(name) as CreatureId, name }; }, player, rank);
