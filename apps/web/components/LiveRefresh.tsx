"use client";
import { useRouter } from "next/navigation";
import type { ScopeRef } from "@wanderlust/contracts";
import { useLive } from "./useLive";

/** Refreshes a list page when anything in its scope's drafts changes (another tab, another device). */
export function LiveRefresh({ url, scope }: { url: string; scope: ScopeRef }) {
  const router = useRouter();
  useLive(url, scope, () => router.refresh());
  return null;
}
