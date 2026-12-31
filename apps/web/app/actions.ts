"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Role } from "@wanderlust/contracts";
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
