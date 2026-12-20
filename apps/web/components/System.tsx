"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { SystemSummary } from "@wanderlust/contracts";

/** SYS2: the game system the API runs (its attributes and skills), read once by the shell and given to the editors. */
const SystemContext = createContext<SystemSummary | null>(null);

export function SystemProvider({ system, children }: { system: SystemSummary; children: ReactNode }) {
  return <SystemContext.Provider value={system}>{children}</SystemContext.Provider>;
}

/** The system's lists, for an editor inside the shell. */
export function useSystem(): SystemSummary {
  const s = useContext(SystemContext);
  if (!s) throw new Error("useSystem is used outside the shell's SystemProvider.");
  return s;
}
