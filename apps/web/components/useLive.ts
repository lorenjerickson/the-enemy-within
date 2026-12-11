"use client";
import { useEffect, useRef } from "react";
import { getAccessToken } from "@auth0/nextjs-auth0";
import { live } from "@wanderlust/client";
import type { DraftsChanged, ScopeRef } from "@wanderlust/contracts";

/** Hears a scope's committed draft changes while the page is open (G3); the token comes from the app's session. */
export function useLive(url: string, scope: ScopeRef, onChange: (c: DraftsChanged) => void) {
  const handler = useRef(onChange);
  handler.current = onChange;
  useEffect(() => {
    const conn = live({ baseUrl: url, token: () => getAccessToken() });
    const stop = conn.watch(scope, (c) => handler.current(c));
    return () => {
      stop();
      conn.close();
    };
  }, [url, scope.worldId, scope.campaignId]);
}
