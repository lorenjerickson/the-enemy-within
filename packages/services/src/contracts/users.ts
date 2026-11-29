import { test } from "node:test";
import assert from "node:assert/strict";
import type { UserRepository } from "../users.ts";

/**
 * What every UserRepository must do. Give it a repository with no users in it (a fresh database); each test makes
 * users with names of its own, so they don't depend on each other's.
 */
export function usersContract(name: string, repo: () => UserRepository): void {
  test(`${name}: the admin GM signs in with their password; non-GMs must change theirs first`, () => {
    const r = repo();
    const gm = r.create({ name: "Game Master", username: "gm", contact: null, gm: true, admin: true }, "secret-gm");
    const p = r.create({ name: "Ada", username: "Ada", contact: "ada@example.com", gm: false, admin: false }, "temp-ada");
    assert.equal(gm.mustChangePassword, false);
    assert.equal(p.mustChangePassword, true);
    assert.deepEqual(r.byCredentials("gm", "secret-gm"), gm);
    assert.equal(r.byCredentials("gm", "wrong"), undefined);
    assert.equal(r.byCredentials("nobody", "secret-gm"), undefined);
    r.setPassword(p.id, "mine-ada");
    assert.equal(r.byCredentials("Ada", "temp-ada"), undefined);
    assert.deepEqual(r.byCredentials("Ada", "mine-ada"), { ...p, mustChangePassword: false });
    assert.deepEqual(r.admin(), gm);
  });

  test(`${name}: users are listed by name, found by id, and renaming changes their username`, () => {
    const r = repo();
    const zed = r.create({ name: "Zed", username: "Zed", contact: null, gm: false, admin: false }, "z");
    const bo = r.create({ name: "Bo", username: "Bo", contact: null, gm: false, admin: false }, "b");
    const names = r.users().map((u) => u.name);
    assert.ok(names.indexOf("Bo") < names.indexOf("Zed"));
    assert.deepEqual(r.user(bo.id), bo);
    r.updateUser(zed.id, { name: "Zara", contact: "zara@example.com" });
    assert.deepEqual(r.user(zed.id), { ...zed, name: "Zara", username: "Zara", contact: "zara@example.com" });
  });

  test(`${name}: the admin is never renamed or deleted here`, () => {
    const r = repo();
    const gm = r.admin() ?? r.create({ name: "Game Master", username: "gm", contact: null, gm: true, admin: true }, "secret-gm");
    r.updateUser(gm.id, { name: "Hacked", contact: "" });
    r.deleteUser(gm.id);
    assert.deepEqual(r.admin(), gm);
  });

  test(`${name}: logins: a token signs a user in until it's ended; deleting a user ends theirs`, () => {
    const r = repo();
    const p = r.create({ name: "Cy", username: "Cy", contact: null, gm: false, admin: false }, "c");
    const a = r.startLogin(p.id), b = r.startLogin(p.id);
    assert.notEqual(a, b);
    assert.deepEqual(r.userByLogin(a), p);
    r.endLogin(a);
    assert.equal(r.userByLogin(a), undefined);
    assert.deepEqual(r.userByLogin(b), p);
    r.deleteUser(p.id);
    assert.equal(r.user(p.id), undefined);
    assert.equal(r.userByLogin(b), undefined);
    assert.equal(r.userByLogin("no-such-token"), undefined);
  });
}
