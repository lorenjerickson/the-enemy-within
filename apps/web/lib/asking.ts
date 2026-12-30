import "server-only";
import type { HeldBlank, HeldList } from "@wanderlust/contracts";
import type { Asking } from "../components/ConditionField";
import { api, must } from "./api";
import { givesFor } from "./held";

/** What a field that holds a condition is filled in with, when there is one: the system's conditions, what they can be given, and what a new one is drawn from. */
export async function asking(w: string, blanks: HeldBlank[], lists: HeldList[]): Promise<Asking | null> {
  if (!blanks.some((b) => b.type === "condition")) return null;
  const client = await api(), world = (await must(await client.me())).worlds.find((x) => x.id === w)!;
  const [asks, system] = await Promise.all([client.world(w).holds.asks().then(must), client.designer.system(world.systemId)]);
  return { asks, gives: givesFor(lists, asks), system: system.ok ? system.value : null };
}
