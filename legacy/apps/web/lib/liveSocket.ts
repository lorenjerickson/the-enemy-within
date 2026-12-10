/**
 * The page's one connection to the live-play API (productization Phase 3), shared by whatever listens: auto-refresh
 * (something changed) and the map (walks, pings, effects recorded). Browser code only.
 */
import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;
let connected = false;
const handlers = new Map<string, Set<(...args: unknown[]) => void>>();

/** Connects once per page (later calls change nothing). */
export function connectLive(url: string, campaign: number): void {
  if (socket) return;
  socket = io(url, { query: { campaign }, transports: ["websocket"], reconnectionDelayMax: 30_000 });
  socket.on("connect", () => { connected = true; });
  socket.on("disconnect", () => { connected = false; });
  socket.onAny((event: string, ...args: unknown[]) => handlers.get(event)?.forEach((h) => h(...args)));
}

/** Listens for an event from the API; returns the way to stop. */
export function onLive(event: string, handler: (...args: unknown[]) => void): () => void {
  if (!handlers.has(event)) handlers.set(event, new Set());
  handlers.get(event)!.add(handler);
  return () => void handlers.get(event)?.delete(handler);
}

/** Whether the API is reachable now: while it isn't, pages poll as before. */
export const liveConnected = () => connected;
