"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { EventIn, Example, FieldIn, Happen, Happened, Role, RuleView, Sentence, SystemView } from "@wanderlust/contracts";
import { api } from "../lib/api";

/** What a form shows after its action: a message, or the error the API gave (API-3's message is for the screen). */
export type Outcome = { error?: string; done?: string };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const failed = (r: { ok: false; error: { message: string; error: string } }): Outcome =>
  ({ error: r.error.error === "invalid" ? "Please check what you entered." : r.error.message });

export async function setName(_: Outcome, f: FormData): Promise<Outcome> {
  const name = text(f, "name");
  if (!name) return { error: "Please enter a name." };
  const r = await (await api()).setMyName(name);
  if (!r.ok) return failed(r);
  revalidatePath("/");
  return { done: "Saved." };
}

export async function createWorld(_: Outcome, f: FormData): Promise<Outcome> {
  const name = text(f, "name");
  if (!name) return { error: "Please give the world a name." };
  const r = await (await api()).createWorld({ name });
  if (!r.ok) return failed(r);
  revalidatePath("/");
  revalidatePath("/worlds");
  return { done: `${r.value.name} is ready.` };
}

/** W1: New world: a name on a shared system; the GM lands on the new world's home. */
export async function createWorldOnSystem(_: Outcome, f: FormData): Promise<Outcome> {
  const name = text(f, "name"), systemId = text(f, "systemId");
  if (!name) return { error: "Please give the world a name." };
  if (!systemId) return { error: "Please choose the system it's played on." };
  const r = await (await api()).createWorld({ name, systemId });
  if (!r.ok) return failed(r);
  revalidatePath("/");
  redirect(`/worlds/${r.value.id}`);
}

/** V1: New system: from a starting point, or from nothing; opens the new system's view. */
export async function createSystem(_: Outcome, f: FormData): Promise<Outcome> {
  const name = text(f, "name"), from = text(f, "from"), measures = text(f, "measures");
  if (!name) return { error: "Please give the system a name." };
  const scratch = !from || from === "nothing";
  if (scratch && measures !== "metric" && measures !== "imperial") return { error: "Please choose how it measures: metric or imperial." };
  const r = await (await api()).designer.create({ name, ...(scratch ? { measures: measures as "metric" | "imperial" } : { from }) });
  if (!r.ok) return { error: r.error.message };
  revalidatePath("/systems");
  redirect(`/systems/${r.value.id}`);
}

export async function invite(_: Outcome, f: FormData): Promise<Outcome> {
  const roles = f.getAll("roles").map(String) as ("player" | "gm" | "spectator")[];
  const name = text(f, "name"), email = text(f, "email");
  if (!name || !email) return { error: "Please enter a name and an email." };
  if (!roles.length) return { error: "Please choose at least one role." };
  const r = await (await api()).invite({ name, email, roles });
  if (!r.ok) return r.error.error === "conflict" ? { error: `${email} already has an account.` } : failed(r);
  revalidatePath("/invite");
  return r.value.sentAt
    ? { done: `Invitation sent to ${email}.` }
    : { error: `The invitation for ${email} is made, but the email didn't send. Share this link with them: ${process.env.APP_BASE_URL ?? ""}/` };
}

export async function revokeInvitation(_: Outcome, f: FormData): Promise<Outcome> {
  const r = await (await api()).revokeInvitation(text(f, "id"));
  if (!r.ok) return failed(r);
  revalidatePath("/invite");
  return {};
}

export async function changeRole(_: Outcome, f: FormData): Promise<Outcome> {
  const userId = text(f, "userId"), role = text(f, "role") as Role, give = text(f, "give") === "1";
  const client = await api();
  const r = give ? await client.grant(userId, role) : await client.revoke(userId, role);
  if (!r.ok) return failed(r);
  revalidatePath("/users");
  return {};
}

/** V1: a system's attributes, in order, checked whole by the API; the refusal (each problem on its own line) comes back to show. */
export async function setSystemAttributes(systemId: string, attributes: string[], revision: number): Promise<{ view?: SystemView; problems?: string[] }> {
  const r = await (await api()).designer.setAttributes(systemId, attributes, revision);
  if (!r.ok) return { problems: r.error.message.split("\n") };
  revalidatePath(`/systems/${systemId}`, "layout");
  return { view: r.value };
}

// V2: a rule from a sentence, its examples, the sandbox. Each answers the rule's view, or the refusal in words.
type RuleOutcome = { view?: RuleView; problems?: string[] };
const ruleOutcome = (systemId: string, r: { ok: true; value: RuleView } | { ok: false; error: { message: string; error: string } }): RuleOutcome => {
  if (!r.ok) return { problems: r.error.error === "conflict" ? ["This system changed in another tab. Reload to see it."] : r.error.message.split("\n") };
  revalidatePath(`/systems/${systemId}`, "layout");
  return { view: r.value };
};
export async function saveSystemRule(systemId: string, rule: string | null, sentence: Sentence, revision: number): Promise<RuleOutcome> {
  const c = (await api()).designer;
  return ruleOutcome(systemId, rule ? await c.saveRule(systemId, rule, sentence, revision) : await c.newRule(systemId, sentence, revision));
}
export async function saveRuleExample(systemId: string, rule: string, n: number | null, example: Example, revision: number): Promise<RuleOutcome> {
  const c = (await api()).designer;
  return ruleOutcome(systemId, n === null ? await c.addExample(systemId, rule, example, revision) : await c.changeExample(systemId, rule, n, example, revision));
}
export async function makeItHappen(systemId: string, body: Happen): Promise<{ happened?: Happened; problem?: string }> {
  const r = await (await api()).designer.happen(systemId, body);
  return r.ok ? { happened: r.value } : { problem: r.error.message };
}
/** V2: what an event carries, for the sandbox's "What happens" (without leaving the page). */
export async function eventScope(systemId: string, when: string) {
  const r = await (await api()).designer.ruleStart(systemId, when, "target");
  return r.ok ? r.value : null;
}

// V3: a kind of my own, its data, and what can happen to it. Each answers the system's view, or the refusal in words.
type SystemOutcome = { view?: SystemView; problems?: string[] };
const systemOutcome = (systemId: string, r: { ok: true; value: SystemView } | { ok: false; error: { message: string; error: string } }): SystemOutcome => {
  if (!r.ok) return { problems: r.error.error === "conflict" ? ["This system changed in another tab. Reload to see it."] : r.error.message.split("\n") };
  revalidatePath(`/systems/${systemId}`, "layout");
  return { view: r.value };
};
export async function addSystemKind(systemId: string, name: string, revision: number): Promise<SystemOutcome> {
  return systemOutcome(systemId, await (await api()).designer.addKind(systemId, name, revision));
}
export async function setSystemList(systemId: string, list: string, values: string[], revision: number): Promise<SystemOutcome> {
  return systemOutcome(systemId, await (await api()).designer.setList(systemId, list, values, revision));
}
/** V4a: imperial or metric, and one token's space in the system's unit. */
export async function setSystemMeasurement(systemId: string, measures: "imperial" | "metric", revision: number): Promise<SystemOutcome> {
  return systemOutcome(systemId, await (await api()).designer.setMeasurement(systemId, measures, revision));
}
export async function setSystemTokenSpace(systemId: string, value: number, revision: number): Promise<SystemOutcome> {
  return systemOutcome(systemId, await (await api()).designer.setTokenSpace(systemId, value, revision));
}
export async function setKindFields(systemId: string, kind: string, fields: FieldIn[], revision: number): Promise<SystemOutcome> {
  return systemOutcome(systemId, await (await api()).designer.setFields(systemId, kind, fields, revision));
}
export async function addSystemEvent(systemId: string, event: EventIn, revision: number): Promise<SystemOutcome> {
  return systemOutcome(systemId, await (await api()).designer.addEvent(systemId, event, revision));
}
export async function setEventPhrase(systemId: string, event: string, phrase: string, revision: number): Promise<SystemOutcome> {
  return systemOutcome(systemId, await (await api()).designer.setPhrase(systemId, event, phrase, revision));
}
