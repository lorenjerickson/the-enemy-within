import { test } from "node:test";
import assert from "node:assert/strict";
import type { UserRepository } from "../users.ts";

/**
 * What every UserRepository must do. Give it a repository with no users in it (a fresh database); each test makes
 * users with names of its own, so they don't depend on each other's.
 */
export function usersContract(name: string, repo: () => UserRepository): void {
  test(`${name}: the GM signs in with their password; players must change theirs first`, () => {
    const r = repo();
    const gm = r.create({ name: "Game Master", username: "gm", contact: null, role: "gm" }, "secret-gm");
    const p = r.create({ name: "Ada", username: "Ada", contact: "ada@example.com", role: "player" }, "temp-ada");
    assert.equal(gm.mustChangePassword, false);
    assert.equal(p.mustChangePassword, true);
    assert.deepEqual(r.byCredentials("gm", "secret-gm"), gm);
    assert.equal(r.byCredentials("gm", "wrong"), undefined);
    assert.equal(r.byCredentials("nobody", "secret-gm"), undefined);
    r.setPassword(p.id, "mine-ada");
    assert.equal(r.byCredentials("Ada", "temp-ada"), undefined);
    assert.deepEqual(r.byCredentials("Ada", "mine-ada"), { ...p, mustChangePassword: false });
    assert.deepEqual(r.gm(), gm);
  });

  test(`${name}: players are listed by name, found by id, and renaming changes their username`, () => {
    const r = repo();
    const zed = r.create({ name: "Zed", username: "Zed", contact: null, role: "player" }, "z");
    const bo = r.create({ name: "Bo", username: "Bo", contact: null, role: "player" }, "b");
    const names = r.players().map((u) => u.name);
    assert.ok(names.indexOf("Bo") < names.indexOf("Zed"));
    assert.ok(r.players().every((u) => u.role === "player"));
    assert.deepEqual(r.player(bo.id), bo);
    r.updatePlayer(zed.id, { name: "Zara", contact: "zara@example.com" });
    assert.deepEqual(r.player(zed.id), { ...zed, name: "Zara", username: "Zara", contact: "zara@example.com" });
  });

  test(`${name}: the GM is never a player: not found, renamed or deleted as one`, () => {
    const r = repo();
    const gm = r.gm() ?? r.create({ name: "Game Master", username: "gm", contact: null, role: "gm" }, "secret-gm");
    assert.equal(r.player(gm.id), undefined);
    r.updatePlayer(gm.id, { name: "Hacked", contact: "" });
    r.deletePlayer(gm.id);
    assert.deepEqual(r.gm(), gm);
  });

  test(`${name}: logins: a token signs a user in until it's ended; deleting a player ends theirs`, () => {
    const r = repo();
    const p = r.create({ name: "Cy", username: "Cy", contact: null, role: "player" }, "c");
    const a = r.startLogin(p.id), b = r.startLogin(p.id);
    assert.notEqual(a, b);
    assert.deepEqual(r.userByLogin(a), p);
    r.endLogin(a);
    assert.equal(r.userByLogin(a), undefined);
    assert.deepEqual(r.userByLogin(b), p);
    r.deletePlayer(p.id);
    assert.equal(r.player(p.id), undefined);
    assert.equal(r.userByLogin(b), undefined);
    assert.equal(r.userByLogin("no-such-token"), undefined);
  });
}
