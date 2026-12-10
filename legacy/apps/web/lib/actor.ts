import { db } from "@/lib/db/connection";
import type { User } from "@tew/domain";
import { has } from "@tew/services/access";
import { currentScope, services } from "@/lib/services";

/**
 * Who the GM is acting as in the running session (the "act as" cookie): a token ("t12") or a player ("p3"). A token
 * of a player's character means that player; any other token (a creature) is the GM's own to play.
 */
export type ActAs = { token: number } | { player: number };

/**
 * Who the app is for right now: a signed-in user, or, while the GM acts as someone, the player they play or watch
 * (playedBy, watching) or the GM playing a creature token (actingToken).
 */
export type Viewer = User & {
  playedBy?: number; // set when the GM is playing this (absent) player: the GM's user id
  watching?: boolean; // the GM only watching this (present) player: they see what the player sees, and can't do anything
  actingToken?: number; // the GM playing one of their own tokens (a creature): its token
};

export const parseActAs = (v: string | undefined): ActAs | null => {
  const m = /^([tp])(\d+)$/.exec(v ?? "");
  return !m ? null : m[1] === "t" ? { token: Number(m[2]) } : { player: Number(m[2]) };
};
export const formatActAs = (a: ActAs): string => ("token" in a ? `t${a.token}` : `p${a.player}`);

/**
 * Who the app is for while the GM acts as someone: an absent player they play (playedBy), a present player they only
 * watch (playedBy + watching: everything that player could do is refused), or the GM themselves playing a creature
 * token (actingToken). Anything that doesn't fit (no session under way, a player left out, a token gone): the GM.
 */
export function resolveActor(gm: Viewer, act: ActAs | null): Viewer {
  const session = services.gameSessions.open(currentScope());
  if (!act || !session?.beganAt) return gm;
  let playerId: number | null;
  if ("token" in act) {
    const t = db.prepare<[number], { character_id: number | null }>("SELECT character_id FROM run_tokens WHERE id = ?").get(act.token);
    if (!t) return gm;
    playerId = t.character_id === null ? null : db.prepare<[number], { player_id: number | null }>("SELECT player_id FROM run_characters WHERE id = ?").get(t.character_id)?.player_id ?? null;
    if (playerId === null) return { ...gm, actingToken: act.token }; // a creature (or a character nobody plays): the GM plays it
  } else playerId = act.player;
  const found = services.users.find(playerId as User["id"]), player = found && has(found, "player") ? found : undefined;
  if (!player || services.gameSessions.isRemoved(currentScope(), session.id, player.id)) return gm;
  return services.gameSessions.playedByGm(currentScope(), session.id).includes(player.id) ? { ...player, playedBy: gm.id } : { ...player, playedBy: gm.id, watching: true };
}
