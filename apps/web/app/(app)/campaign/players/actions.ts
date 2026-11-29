"use server";

import type { UserId } from "@tew/domain";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { requireGm } from "@/lib/auth";
import { sendMail } from "@/lib/mail";
import { services } from "@/lib/services";

/** Invites a player: creates their account with a temporary password and emails them how to log in. */
export async function invitePlayer(formData: FormData) {
  const gm = await requireGm();
  const field = (k: string) => String(formData.get(k) ?? "").trim();
  const name = field("name");
  const email = field("contact");
  const password = field("password");
  services.users.invite(gm, { name, contact: email }, password); // they sign in with their name

  const h = await headers();
  const base = process.env.APP_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  await sendMail(
    email,
    "You've been invited to The Enemy Within",
    `Hi ${name},\n\nYou've been added to the game.\n\nLog in at: ${base}/login\nUsername: ${name}\nTemporary password: ${password}\n`
  );
  revalidatePath("/campaign/players");
}

export async function savePlayer(id: number, formData: FormData) {
  const gm = await requireGm();
  services.users.updateUser(gm, Number(id) as UserId, { name: String(formData.get("name") ?? "").trim(), contact: String(formData.get("contact") ?? "").trim() });
  redirect("/campaign/players");
}

/** Removes a player's account; characters they played are kept, with no player. */
export async function removePlayer(id: number) {
  const gm = await requireGm();
  services.users.deleteUser(gm, Number(id) as UserId);
  redirect("/campaign/players");
}
