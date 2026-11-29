import type { User, UserId } from "@tew/domain";
import type { UserRepository } from "../src/users.ts";

/** Users in memory, for the service's tests (it keeps the contract like any other repository). */
export function memoryUsers(): UserRepository {
  const users = new Map<number, User>(), passwords = new Map<number, string>(), logins = new Map<string, number>();
  let next = 1, tokens = 0;
  const isAdmin = (id: UserId) => !!users.get(id)?.roles.includes("admin");
  return {
    create(u, password) {
      const user: User = { id: next++ as UserId, ...u, roles: [...u.roles], mustChangePassword: !u.roles.includes("gm") };
      users.set(user.id, user); passwords.set(user.id, password);
      return { ...user };
    },
    byCredentials(username, password) {
      const u = [...users.values()].find((x) => x.username === username);
      return u && passwords.get(u.id) === password ? { ...u } : undefined;
    },
    setPassword(id, password) { const u = users.get(id); if (u) { passwords.set(id, password); u.mustChangePassword = false; } },
    admin: () => { const u = [...users.values()].find((x) => x.roles.includes("admin")); return u && { ...u }; },
    user: (id) => { const u = users.get(id); return u && { ...u }; },
    users: () => [...users.values()].sort((a, b) => a.name.localeCompare(b.name)).map((u) => ({ ...u })),
    updateUser(id, { name, contact }) { const u = users.get(id); if (u && !isAdmin(id)) Object.assign(u, { name, username: name, contact }); },
    deleteUser(id) {
      if (!users.has(id) || isAdmin(id)) return;
      users.delete(id);
      for (const [t, uid] of logins) if (uid === id) logins.delete(t);
    },
    startLogin(id) { const t = `t${++tokens}`; logins.set(t, id); return t; },
    userByLogin: (t) => { const id = logins.get(t); const u = id === undefined ? undefined : users.get(id); return u && { ...u }; },
    endLogin: (t) => void logins.delete(t),
  };
}
