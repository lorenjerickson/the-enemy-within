import { db } from "@/lib/db/connection";

/**
 * The GM's library of named scripts (Campaign › Scripts): written once, run by name from any other script with
 * run('name'). Names are unique within a world, case aside.
 */
db.exec(`CREATE TABLE IF NOT EXISTS library_scripts (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL COLLATE NOCASE,
  description TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  world_id INTEGER NOT NULL DEFAULT 1
)`);
// Each world has its own library (P5b-4a): names are unique within a world, not across them. An older table (names unique
// everywhere, no world) is rebuilt once, its scripts World 1's.
if (/name TEXT NOT NULL UNIQUE/.test(db.prepare<[], { sql: string }>("SELECT sql FROM sqlite_master WHERE name = 'library_scripts'").get()!.sql)) {
  db.transaction(() => {
    db.exec(`CREATE TABLE library_scripts_new (id INTEGER PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE, description TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT '', world_id INTEGER NOT NULL DEFAULT 1)`);
    db.exec("INSERT INTO library_scripts_new (id, name, description, source) SELECT id, name, description, source FROM library_scripts");
    db.exec("DROP TABLE library_scripts");
    db.exec("ALTER TABLE library_scripts_new RENAME TO library_scripts");
  })();
}
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS library_scripts_name ON library_scripts (world_id, name COLLATE NOCASE)");


export interface LibraryScript {
  id: number;
  name: string;
  description: string;
  source: string;
}

/** A world's scripts library (outside the World area, World 1's until runs are real). */
export const listLibraryScripts = (worldId = 1): LibraryScript[] =>
  db.prepare<[number], LibraryScript>("SELECT id, name, description, source FROM library_scripts WHERE world_id = ? ORDER BY name COLLATE NOCASE").all(worldId);

export const getLibraryScript = (id: number): LibraryScript | undefined =>
  db.prepare<[number], LibraryScript>("SELECT id, name, description, source FROM library_scripts WHERE id = ?").get(id);

/** By name, case aside (what run('…') looks up). */
export const findLibraryScript = (name: string, worldId = 1): LibraryScript | undefined =>
  db.prepare<[string, number], LibraryScript>("SELECT id, name, description, source FROM library_scripts WHERE name = ? COLLATE NOCASE AND world_id = ?").get(name.trim(), worldId);

/** Adds (id null) or updates a script; returns its id, or an error to show (a name already taken). */
export function saveLibraryScript(id: number | null, s: Omit<LibraryScript, "id">, worldId = 1): { id: number } | { error: string } {
  const name = s.name.trim();
  if (!name) return { error: "Give it a name" };
  const taken = findLibraryScript(name, worldId);
  if (taken && taken.id !== id) return { error: `There's already a script called ${taken.name}` };
  if (id === null) {
    const r = db.prepare<[string, string, string, number]>("INSERT INTO library_scripts (name, description, source, world_id) VALUES (?, ?, ?, ?)").run(name, s.description.trim(), s.source, worldId);
    return { id: Number(r.lastInsertRowid) };
  }
  db.prepare<[string, string, string, number]>("UPDATE library_scripts SET name = ?, description = ?, source = ? WHERE id = ?").run(name, s.description.trim(), s.source, id);
  return { id };
}

export const deleteLibraryScript = (id: number): void => void db.prepare<[number]>("DELETE FROM library_scripts WHERE id = ?").run(id);
