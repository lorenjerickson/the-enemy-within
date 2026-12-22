/** W3b: a light's flicker over time: the same for everyone, stacked, only ever dimmer. */
import test from "node:test";
import assert from "node:assert/strict";
import { draw, flickers, kelvin, lightNow, sightMoment, SIGHT_STEP_MS, type LightEffect } from "../src/flicker.ts";
import { brightness, brightnessOf, lightAt, lightBase, lightNowAt, litArea } from "../src/structureLines.ts";

const lamp = (effects: LightEffect[]) => ({ id: "01lamp", colour: "#ffd27f", effects });
const times = Array.from({ length: 400 }, (_, i) => i * 37);

test("W3b: a steady light is always on, at full strength, in its own colour", () => {
  for (const ms of times) assert.deepEqual(lightNow(lamp([]), ms), { on: true, strength: 1, colour: "#ffd27f", reach: 1 });
  assert.equal(flickers(lamp([])), false);
});

test("W3b: the same light at the same moment is the same everywhere; another light differs", () => {
  const e: LightEffect[] = [{ kind: "brightness", amount: 0.5, frequency: 5, duration: 0.1 }];
  for (const ms of times) assert.deepEqual(lightNow(lamp(e), ms), lightNow(lamp(e), ms));
  assert.ok(times.some((ms) => lightNow(lamp(e), ms).strength !== lightNow({ ...lamp(e), id: "01other" }, ms).strength));
  for (let i = 0; i < 1000; i++) { const u = draw("x", 0, i); assert.ok(u >= 0 && u < 1); }
});

test("W3b: on/off is on about its bias of the time, and changes about its rate", () => {
  const e: LightEffect[] = [{ kind: "onoff", bias: 0.8, rate: 4 }];
  let on = 0, changes = 0, was = true;
  for (let ms = 0; ms < 600_000; ms += 250) { const n = lightNow(lamp(e), ms); if (n.on) on++; if (n.on !== was) changes++; was = n.on; if (!n.on) assert.equal(n.strength, 0); }
  assert.ok(Math.abs(on / 2400 - 0.8) < 0.04, `on ${on / 2400}`);
  assert.ok(changes > 200 && changes < 1500);
  const never = [{ kind: "onoff", bias: 0, rate: 4 }] as LightEffect[], always = [{ kind: "onoff", bias: 1, rate: 4 }] as LightEffect[];
  for (const ms of times) { assert.equal(lightNow(lamp(never), ms).on, false); assert.equal(lightNow(lamp(always), ms).on, true); }
});

test("W3b: brightness only dims, by up to its amount, and eases over its duration", () => {
  const e: LightEffect[] = [{ kind: "brightness", amount: 0.4, frequency: 2, duration: 0.25 }];
  for (const ms of times) { const n = lightNow(lamp(e), ms); assert.ok(n.strength <= 1 && n.strength >= 0.6 - 1e-9); assert.ok(n.reach <= 1 && n.reach >= Math.cbrt(0.6) - 1e-9); }
  // Eased: no jump bigger than a little within a change.
  for (let ms = 0; ms < 20_000; ms += 5) assert.ok(Math.abs(lightNow(lamp(e), ms + 5).strength - lightNow(lamp(e), ms).strength) < 0.05);
});

test("W3b: effects stack: on/off gates, brightness multiplies, the last temperature wins", () => {
  const dim = { kind: "brightness", amount: 0.5, frequency: 3, duration: 0 } as const;
  const both = lightNow(lamp([dim, dim]), 1234), one = lightNow(lamp([dim]), 1234);
  assert.ok(both.strength <= one.strength);
  const red: LightEffect = { kind: "temperature", colours: ["#ff0000"], frequency: 0.001, duration: 0 }, blue: LightEffect = { kind: "temperature", colours: ["#0000ff"], frequency: 0.001, duration: 0 };
  for (const ms of times) assert.ok(["#ffd27f", "#0000ff"].includes(lightNow(lamp([red, blue]), ms).colour), "the last one's colours");
  const off = { kind: "onoff", bias: 0, rate: 1 } as const;
  assert.deepEqual([lightNow(lamp([off, dim, red]), 500).on, lightNow(lamp([off, dim, red]), 500).strength], [false, 0]);
});

test("W3b: temperature moves between the light's colour and the chosen ones", () => {
  const e: LightEffect[] = [{ kind: "temperature", colours: [kelvin(1900)], frequency: 2, duration: 0 }];
  const seen = new Set(times.map((ms) => lightNow(lamp(e), ms).colour));
  assert.deepEqual([...seen].sort(), ["#ffd27f", kelvin(1900)].sort());
  assert.equal(kelvin(6600), "#ffffff");
});

test("W3b: sight looks at the start of each 250 ms step", () => {
  assert.equal(SIGHT_STEP_MS, 250);
  assert.deepEqual([sightMoment(0), sightMoment(249), sightMoment(250), sightMoment(1001)], [0, 0, 250, 1000]);
});

test("W3b: a flickering light, as it is now, lights less: dimmer and nearer", () => {
  const l = { kind: "point" as const, at: { x: 0, y: 0 }, radius: 20, angle: 0, spread: 360 }, area = litArea(l, []);
  const full = lightAt(l, { x: 10, y: 0 }, area), dim = lightAt({ ...l, strength: 0.5, reach: Math.cbrt(0.5) }, { x: 10, y: 0 }, area);
  assert.ok(dim < full / 2 + 1e-9);
  assert.equal(lightAt({ ...l, reach: 0.4 }, { x: 10, y: 0 }, area), 0, "past its reach now");
  assert.equal(lightAt({ ...l, strength: 2, reach: 2 }, { x: 10, y: 0 }, area), full, "never more than it's set to");
  assert.equal(brightness({ x: 10, y: 0 }, 0, [{ l: { ...l, strength: 0 }, area }]), 0);
});

test("W3b: a cached base gives the same light as working it out each time", () => {
  const cone = { kind: "cone" as const, at: { x: 0, y: 0 }, radius: 20, angle: 30, spread: 70, falloff: 12, strength: 0.7, reach: 0.9 };
  const wall = [{ a: { x: 5, y: -20 }, b: { x: 5, y: -2 } }], area = litArea(cone, wall);
  for (let x = -5; x <= 25; x += 1.5) for (let y = -15; y <= 25; y += 1.5) {
    const p = { x, y };
    assert.ok(Math.abs(lightNowAt(cone, lightBase(cone, p, area)) - lightAt(cone, p, area)) < 1e-12);
    assert.ok(Math.abs(brightnessOf(0.2, [lightAt(cone, p, area)]) - brightness(p, 0.2, [{ l: cone, area }])) < 1e-12);
  }
});
