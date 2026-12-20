/** F6P4: the old play map's words and zoom (the GM's line as Loren approved, 2026-12-20 (a)). */
export const GM_NO_MAP = "No current map: mark the party start area on a level in the campaign's Maps, publish a version and update the run to it.";
export const PLAYER_NO_MAP = "The session has begun. The GM is placing you on the map…";

/** The old map's zoom limits: 25% to 800%. */
export const clampZoom = (z: number) => Math.min(8, Math.max(0.25, z));
export const zoomLabel = (z: number) => `${Math.round(z * 100)}%`;
/** The old bottom bar's hint: a player drags to pan; the GM, whose left button acts on the map, right-drags. */
export const panHint = (gm: boolean) => `Scroll to zoom · ${gm ? "right-drag" : "drag"} to pan`;
