"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAccessToken } from "@auth0/nextjs-auth0";
import { live } from "@wanderlust/client";
import type { WatchInvite } from "@wanderlust/contracts";

/**
 * When a GM lets this account watch a run, a banner asks at once (Loren, 2026-12-11): Watch now goes to the run;
 * Later closes it, and the run stays on the home page. Nothing moves the person without asking.
 */
export function WatchInvites({ liveUrl }: { liveUrl: string }) {
  const [invites, setInvites] = useState<WatchInvite[]>([]);
  const router = useRouter();
  useEffect(() => {
    const conn = live({ baseUrl: liveUrl, token: () => getAccessToken().catch(() => null) });
    const stop = conn.onInvited((i) => setInvites((xs) => [...xs.filter((x) => x.runId !== i.runId), i]));
    return () => {
      stop();
      conn.close();
    };
  }, [liveUrl]);
  const drop = (runId: string) => setInvites((xs) => xs.filter((x) => x.runId !== runId));
  if (!invites.length) return null;
  return (
    <div className="invites" role="status">
      {invites.map((i) => (
        <p key={i.runId} className="invite">
          <span>{i.by} let you watch <strong>{i.runName}</strong>.</span>
          <button type="button" onClick={() => (drop(i.runId), router.push(`/play/${i.worldId}/${i.campaignId}/${i.runId}`))}>Watch now</button>
          <button type="button" className="secondary" onClick={() => (drop(i.runId), router.refresh())}>Later</button>
        </p>
      ))}
    </div>
  );
}
