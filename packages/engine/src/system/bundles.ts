/**
 * The systems the platform ships with, as their bundles (data, not code). Today there is one: Turn of the Century.
 * A host loads one with `loadSystem` and the platform side it provides.
 */
import { readFileSync } from "node:fs";
import type { Bundle } from "./interpreter.ts";

export const turnOfTheCentury = JSON.parse(readFileSync(new URL("./turn-of-the-century-v1.json", import.meta.url), "utf8")) as Bundle;
