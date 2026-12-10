import type { Uuid } from "@wanderlust/domain";

/**
 * A new identity: a UUIDv7, made by the server (G0d D2, EV5). 48 bits of milliseconds since 1970, then the version,
 * then random bits (RFC 9562). Never reused; order is never read from it (check 6 S7).
 */
export function newId<T extends Uuid = Uuid>(now: number = Date.now()): T {
  const b = new Uint8Array(16);
  globalThis.crypto.getRandomValues(b);
  let ms = now;
  for (let i = 5; i >= 0; i--) {
    b[i] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  b[6] = 0x70 | (b[6]! & 0x0f);
  b[8] = 0x80 | (b[8]! & 0x3f);
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}` as T;
}
