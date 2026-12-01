"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGm } from "@/lib/auth";
import { getEffectDef, removeEffectDef, rulesToModifiers, saveEffectDef } from "@/lib/db/effects";
import type { Modifier } from "@tew/engine/effects";
import { LIFECYCLE_SENTENCE, checkRule, compileLifecycle, type Filled } from "@/lib/effectGrammar";

const readJson = (text: string, what: string): Filled[] => {
  let v: unknown;
  try { v = JSON.parse(text || "[]"); } catch { throw new Error(`The ${what} couldn't be read`); }
  if (!Array.isArray(v)) throw new Error(`The ${what} couldn't be read`);
  return v as Filled[];
};

/**
 * Creates (id null) or saves a catalog effect from its form: its rules and its lifecycle arrive as the builders'
 * filled blanks (JSON), each checked against the grammar and compiled to what the engine reads. A rule the engine
 * can't run yet isn't saved (the builder says so as it's written). A built-in's rules stay; its lifecycle is the GM's.
 */
export async function submitEffect(id: number | null, formData: FormData) {
  await requireGm();
  const text = (k: string) => String(formData.get(k) ?? "").trim();
  const was = id === null ? undefined : getEffectDef(id);
  let modifiers: Modifier[] = was?.modifiers ?? [];
  if (!was?.builtin) {
    modifiers = rulesToModifiers(readJson(text("rules"), "rules"));
  }
  // How long it lasts: its lifecycle sentences, each checked, then put together (once each).
  const life = readJson(text("lifecycle"), "lifecycle");
  life.forEach((r, i) => { const p = checkRule(r, LIFECYCLE_SENTENCE); if (p) throw new Error(`"How long it lasts" sentence ${i + 1} isn't finished: ${p}`); });
  const { lifecycle, problem } = compileLifecycle(life);
  if (!lifecycle) throw new Error(problem);
  const saved = saveEffectDef(id, { name: text("name"), description: text("description"), modifiers, ...lifecycle });
  revalidatePath("/campaign/effects");
  if (id === null) redirect(`/campaign/effects/${saved}`);
}

export async function deleteEffect(id: number) {
  await requireGm();
  if (getEffectDef(Number(id))?.builtin) throw new Error("Built-in effects can't be deleted");
  removeEffectDef(Number(id));
  revalidatePath("/campaign/effects");
  redirect("/campaign/effects");
}
