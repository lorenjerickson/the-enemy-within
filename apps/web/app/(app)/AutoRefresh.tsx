"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";

/**
 * Re-renders the page every few seconds (e.g. a lobby filling up), checking in first when given checkIn. With `live`
 * (play), it listens to the live-play API instead: it refreshes when told something changed (and every 30 s, to be
 * safe), checking in on its own timer; while the API can't be reached, it refreshes every few seconds as before.
 */
export default function AutoRefresh({ seconds = 3, checkIn, live }: { seconds?: number; checkIn?: () => Promise<void>; live?: { url: string; campaign: number } }) {
  const router = useRouter();
  const connected = useRef(false);
  useEffect(() => {
    let last = Date.now();
    const refresh = () => { last = Date.now(); router.refresh(); };
    const tick = async () => {
      if (checkIn) await checkIn().catch(() => {});
      if (!connected.current || Date.now() - last >= 30_000) refresh();
    };
    const timer = setInterval(tick, seconds * 1000);
    let soon: ReturnType<typeof setTimeout> | undefined;
    const socket = live ? io(live.url, { query: { campaign: live.campaign }, transports: ["websocket"], reconnectionDelayMax: 30_000 }) : null;
    socket?.on("connect", () => { connected.current = true; });
    socket?.on("disconnect", () => { connected.current = false; });
    socket?.on("changed", () => { clearTimeout(soon); soon = setTimeout(refresh, 50); }); // several changes at once: one refresh
    return () => { clearInterval(timer); clearTimeout(soon); socket?.close(); connected.current = false; };
  }, [router, seconds, checkIn, live?.url, live?.campaign]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
