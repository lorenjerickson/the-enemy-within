import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { autoSaver, PAUSE } from "../lib/auto-save.ts";

/** A saver whose saves finish when the test says, and what it did. */
function rig(blocked = () => false) {
  const sent: string[] = [], done: string[] = [], busy: boolean[] = [], ends: ((r: { revision?: number; error?: string }) => void)[] = [];
  const saver = autoSaver<string, { revision?: number; error?: string }>({ blocked, busy: (b) => void busy.push(b), send: (d) => { sent.push(d); return new Promise((ok) => void ends.push(ok)); }, done: (d, r) => void done.push(d + ":" + (r.error ?? r.revision)) });
  const end = async (r: { revision?: number; error?: string }) => { ends.shift()!(r); for (let i = 0; i < 5; i++) await Promise.resolve(); };
  return { saver, sent, done, busy, end };
}
const timed = (name: string, fn: () => Promise<void>) => test(name, async () => { mock.timers.enable({ apis: ["setTimeout"] }); try { await fn(); } finally { mock.timers.reset(); } });

timed("it saves once, a while after the last edit", async () => {
  const { saver, sent } = rig();
  saver.edited("a"); mock.timers.tick(PAUSE - 1); saver.edited("b"); mock.timers.tick(PAUSE - 1);
  assert.deepEqual(sent, []);
  mock.timers.tick(1);
  assert.deepEqual(sent, ["b"]);
});
timed("opening saves nothing, nor does undoing back to what's saved", async () => {
  const { saver, sent } = rig();
  saver.rest("opened"); mock.timers.tick(PAUSE * 5);
  saver.edited("a"); saver.rest("opened"); mock.timers.tick(PAUSE * 5); saver.flush();
  assert.deepEqual(sent, []);
});
timed("an edit during a save goes into the next one: never two at once", async () => {
  const { saver, sent, done, end } = rig();
  saver.edited("a"); mock.timers.tick(PAUSE); saver.edited("b"); mock.timers.tick(PAUSE * 3); saver.edited("c");
  assert.deepEqual(sent, ["a"]);
  await end({ revision: 2 });
  assert.deepEqual([sent, done], [["a"], ["a:2"]]);
  mock.timers.tick(PAUSE);
  assert.deepEqual(sent, ["a", "c"]);
});
timed("a refused save waits for the next edit, or for them to press the button", async () => {
  const { saver, sent, done, busy, end } = rig();
  saver.edited("a"); mock.timers.tick(PAUSE); await end({ error: "It needs a name." });
  saver.edited("a"); mock.timers.tick(PAUSE * 9);
  assert.deepEqual([sent, done, busy], [["a"], ["a:It needs a name."], [true, false]]);
  saver.edited("b"); mock.timers.tick(PAUSE); await end({ error: "Still." });
  void saver.save("b");
  assert.deepEqual(sent, ["a", "b", "b"]);
});
timed("a code refresh stops the wait, and the same edit starts it again", async () => {
  const { saver, sent } = rig();
  saver.edited("a"); saver.stop(); mock.timers.tick(PAUSE * 3);
  assert.deepEqual(sent, []);
  saver.edited("a"); mock.timers.tick(PAUSE);
  assert.deepEqual(sent, ["a"]);
});
timed("not in the middle of a drag, but soon after", async () => {
  let dragging = true;
  const { saver, sent } = rig(() => dragging);
  saver.edited("a"); mock.timers.tick(PAUSE * 3);
  assert.deepEqual(sent, []);
  dragging = false; mock.timers.tick(300);
  assert.deepEqual(sent, ["a"]);
});
timed("leaving saves what waits at once, and only that; pressing the button during a save saves the rest right after it", async () => {
  const { saver, sent, end } = rig();
  saver.edited("a"); saver.flush(); saver.flush();
  assert.deepEqual(sent, ["a"]);
  void saver.save("b"); await end({ revision: 2 });
  assert.deepEqual(sent, ["a", "b"]);
});
