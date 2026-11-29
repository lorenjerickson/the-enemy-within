import crypto from "node:crypto";
import type { Role, User, UserId } from "@tew/domain";
import type { UserRepository } from "@tew/services/users";
import { db } from "@/lib/db/connection";
import { hashPassword, verifyPassword, USER_COLUMNS } from "@/lib/db/users";

/**
 * Users in SQLite. Today's `role` column holds one of two sets of roles: "gm" is the admin GM (["admin", "gm"]),
 * "player" a player (["player"]); other sets (a second GM, a GM who plays) wait for the roles table (Phase 5b).
 * Logins are the `sessions` table (the database keeps its name).
 */
type Row = { id: number; name: string; username: string; contact: string | null; role: string; must_change_password: number };

const roles = (role: string): Role[] => (role === "gm" ? ["admin", "gm"] : ["player"]);
const toUser = (r: Row): User => ({
  id: r.id as UserId, name: r.name, username: r.username, contact: r.contact, roles: roles(r.role), mustChangePassword: r.must_change_password === 1,
});
function column(rs: Role[]): "gm" | "player" {
  const set = [...rs].sort().join(",");
  if (set === "admin,gm") return "gm";
  if (set === "player") return "player";
  throw new Error(`Roles ${JSON.stringify(rs)} can't be stored until the roles table (Phase 5b)`);
}
const byId = (id: number) => db.prepare<[number], Row>(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`).get(id);

export const sqliteUsers: UserRepository = {
  create(u, password) {
    const role = column(u.roles);
    const id = Number(db.prepare<[string, string, string | null, string, string, number]>(
      "INSERT INTO users (name, username, contact, password_hash, role, must_change_password) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(u.name, u.username, u.contact, hashPassword(password), role, role === "gm" ? 0 : 1).lastInsertRowid);
    return toUser(byId(id)!);
  },
  byCredentials(username, password) {
    const row = db.prepare<[string], Row & { password_hash: string }>(`SELECT ${USER_COLUMNS}, password_hash FROM users WHERE username = ?`).get(username);
    return row && verifyPassword(password, row.password_hash) ? toUser(row) : undefined;
  },
  setPassword(id, password) {
    db.prepare<[string, number]>("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?").run(hashPassword(password), id);
  },
  admin() { const r = db.prepare<[], Row>(`SELECT ${USER_COLUMNS} FROM users WHERE role = 'gm' ORDER BY id`).get(); return r && toUser(r); },
  user(id) { const r = byId(id); return r && toUser(r); },
  users: () => db.prepare<[], Row>(`SELECT ${USER_COLUMNS} FROM users ORDER BY name`).all().map(toUser),
  updateUser(id, { name, contact }) {
    db.prepare<[string, string, string, number]>("UPDATE users SET name = ?, username = ?, contact = ? WHERE id = ? AND role <> 'gm'").run(name, name, contact, id);
  },
  deleteUser(id) {
    db.transaction(() => {
      if (!db.prepare<[number], { id: number }>("SELECT id FROM users WHERE id = ? AND role <> 'gm'").get(id)) return;
      db.prepare<[number]>("DELETE FROM sessions WHERE user_id = ?").run(id);
      db.prepare<[number]>("DELETE FROM session_presence WHERE user_id = ?").run(id);
      db.prepare<[number]>("UPDATE characters SET player_id = NULL WHERE player_id = ?").run(id);
      db.prepare<[number]>("DELETE FROM users WHERE id = ?").run(id);
    })();
  },
  startLogin(id) {
    const token = crypto.randomBytes(32).toString("hex");
    db.prepare<[string, number]>("INSERT INTO sessions (token, user_id) VALUES (?, ?)").run(token, id);
    return token;
  },
  userByLogin(token) {
    const r = db.prepare<[string], Row>(`SELECT ${USER_COLUMNS} FROM users WHERE id = (SELECT user_id FROM sessions WHERE token = ?)`).get(token);
    return r && toUser(r);
  },
  endLogin(token) { db.prepare<[string]>("DELETE FROM sessions WHERE token = ?").run(token); },
};
