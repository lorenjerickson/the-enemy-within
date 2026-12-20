"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { possession, type GearRules } from "@wanderlust/engine/gear";
import { equipmentRules } from "@wanderlust/engine/system/equipment";
import { loadSystem, type Bundle } from "@wanderlust/engine/system/interpreter";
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

/** SYS2b: the system's equipment rules, run here so the gear panel answers at once (the API checks the same rules). */
export function useGearRules(): GearRules {
  const { bundle } = useSystem();
  return useMemo(() => equipmentRules(loadSystem(bundle as unknown as Bundle, { modifiers: () => [], worn: () => [], sees: () => true, ...possession })), [bundle]);
}
