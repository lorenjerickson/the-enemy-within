import { cache } from "react"; // read once per render (P4-2): React keeps the answer for one server render only
import crypto from "node:crypto";
import { Role, type User, type UserId } from "@tew/domain";
import type { UserRepository } from "@tew/services/users";
import { db } from "@/lib/db/connection";
import { hashPassword, verifyPassword } from "@/lib/db/users";

/** Users in SQLite: the users table, their roles (user_roles) and their logins. */
const USER_COLUMNS = "id, name, username, contact, must_change_password";
type Row = { id: number; name: string; username: string; contact: string | null; must_change_password: number };

const rolesOf = cache((id: number): Role[] =>
  db.prepare<[number], { role: string }>("SELECT role FROM user_roles WHERE user_id = ? ORDER BY rowid").all(id).map((r) => Role.parse(r.role))); // read once per render
const toUser = (r: Row): User => ({
  id: r.id as UserId, name: r.name, username: r.username, contact: r.contact, roles: rolesOf(r.id), mustChangePassword: r.must_change_password === 1,
});
const byId = cache((id: number) => db.prepare<[number], Row>(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`).get(id)); // read once per render
const isAdmin = (id: number) => !!db.prepare<[number], { n: number }>("SELECT 1 AS n FROM user_roles WHERE user_id = ? AND role = 'admin'").get(id);

export const sqliteUsers: UserRepository = {
  create(u, password) {
    return db.transaction(() => {
      const id = Number(db.prepare<[string, string, string | null, string, number]>(
        "INSERT INTO users (name, username, contact, password_hash, must_change_password) VALUES (?, ?, ?, ?, ?)"
      ).run(u.name, u.username, u.contact, hashPassword(password), u.roles.includes("gm") ? 0 : 1).lastInsertRowid);
      const grant = db.prepare<[number, string]>("INSERT OR IGNORE INTO user_roles (user_id, role) VALUES (?, ?)");
      for (const role of u.roles) grant.run(id, role);
      return toUser(byId(id)!);
    })();
  },
  byCredentials(username, password) {
    const row = db.prepare<[string], Row & { password_hash: string }>(`SELECT ${USER_COLUMNS}, password_hash FROM users WHERE username = ?`).get(username);
    return row && verifyPassword(password, row.password_hash) ? toUser(row) : undefined;
  },
  setPassword(id, password) {
    db.prepare<[string, number]>("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?").run(hashPassword(password), id);
  },
  admin() {
    const r = db.prepare<[], Row>(`SELECT ${USER_COLUMNS} FROM users WHERE id IN (SELECT user_id FROM user_roles WHERE role = 'admin') ORDER BY id`).get();
    return r && toUser(r);
  },
  user(id) { const r = byId(id); return r && toUser(r); },
  users: () => db.prepare<[], Row>(`SELECT ${USER_COLUMNS} FROM users ORDER BY name`).all().map(toUser),
  updateUser(id, { name, contact }) {
    if (isAdmin(id)) return;
    db.prepare<[string, string, string, number]>("UPDATE users SET name = ?, username = ?, contact = ? WHERE id = ?").run(name, name, contact, id);
  },
  deleteUser(id) {
    db.transaction(() => {
      if (!byId(id) || isAdmin(id)) return;
      db.prepare<[number]>("DELETE FROM logins WHERE user_id = ?").run(id);
      db.prepare<[number]>("DELETE FROM session_presence WHERE user_id = ?").run(id);
      db.prepare<[number]>("UPDATE run_characters SET player_id = NULL WHERE player_id = ?").run(id);
      db.prepare<[number]>("DELETE FROM user_roles WHERE user_id = ?").run(id);
      db.prepare<[number]>("DELETE FROM users WHERE id = ?").run(id);
    })();
  },
  startLogin(id) {
    const token = crypto.randomBytes(32).toString("hex");
    db.prepare<[string, number]>("INSERT INTO logins (token, user_id) VALUES (?, ?)").run(token, id);
    return token;
  },
  userByLogin(token) {
    const r = db.prepare<[string], Row>(`SELECT ${USER_COLUMNS} FROM users WHERE id = (SELECT user_id FROM logins WHERE token = ?)`).get(token);
    return r && toUser(r);
  },
  endLogin(token) { db.prepare<[string]>("DELETE FROM logins WHERE token = ?").run(token); },
};
