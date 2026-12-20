"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { MySession } from "@wanderlust/contracts";
import { mySessions } from "../app/players-actions";
import { lobbyHref, promptText, promptTitle } from "../lib/sessionWords";
import { useConfirm } from "./Confirm";

const DISMISSED = "dismissedSession:";
const dismissed = (s: MySession) => { try { return sessionStorage.getItem(DISMISSED + s.runId) === String(s.session); } catch { return false; } };
const dismiss = (s: MySession) => { try { sessionStorage.setItem(DISMISSED + s.runId, String(s.session)); } catch { /* private mode */ } };

/**
 * F6P1, as the old app's lobby/JoinPrompt.tsx: for players, when a session is open or under way in a run one of their
 * characters is in, asks them to join it, checked every 10 seconds. "Not now" hides that run's session until the tab
 * closes; the home page still offers Join. Not on the lobby, nor while making a character; not to someone already
 * present, or kept out. One run at a time, the earliest opened first.
 */
export function JoinPrompt() {
  const confirm = useConfirm();
  const router = useRouter();
  const path = usePathname();
  const asking = useRef(false);
  useEffect(() => {
    let gone = false;
    const look = async () => {
      if (asking.current || gone || path.startsWith("/lobby/") || path.startsWith("/join/")) return;
      const s = (await mySessions().catch(() => [])).find((x) => !x.present && !x.keptOut && !dismissed(x));
      if (!s || gone) return;
      asking.current = true;
      const join = await confirm({ title: promptTitle(s), message: promptText(s), confirm: "Join", cancel: "Not now" });
      asking.current = false;
      if (join) router.push(lobbyHref(s));
      else dismiss(s);
    };
    void look();
    const timer = setInterval(() => void look(), 10_000);
    return () => { gone = true; clearInterval(timer); };
  }, [path, confirm, router]);
  return null;
}
