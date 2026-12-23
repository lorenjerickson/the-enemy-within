import Link from "next/link";
import { api, must } from "../../../../../../../../lib/api";
import { ActionForm } from "../../../../../../../../components/ActionForm";
import { invitePlayer, withdrawPlayer } from "../../../../../../../players-actions";

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" }) : "");
const STATUS = { waiting: "Invited", joined: "Joined", withdrawn: "Withdrawn" } as const;

/**
 * A campaign's players (F3c1): the GM invites someone by email (an account is made for them if they have none) and the
 * email links to the campaign's Join page; each invitation shows as invited, joined or withdrawn.
 */
export default async function Players({ params }: { params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  const camp = (await api()).world(w).campaign(c);
  const [{ players }, runs] = await Promise.all([must(await camp.players.list()), must(await camp.runs())]);
  const open = runs.filter((r) => r.state.status !== "ended");
  return (
    <section>
      <ActionForm action={invitePlayer.bind(null, w, c)} className="inline">
        <input name="email" type="email" placeholder="Their email" aria-label="Their email" required maxLength={320} />
        <input name="name" placeholder="Their name (if they're new)" aria-label="Their name" maxLength={120} />
        {open.length > 0 && (
          <>
            <select name="run" aria-label="Run to play in" defaultValue="">
              <option value="">No run yet</option>
              {open.map((r) => <option key={r.id} value={r.id}>To play in {r.name}</option>)}
              {open.map((r) => <option key={`watch-${r.id}`} value={`watch:${r.id}`}>To watch {r.name}</option>)}
            </select>
            <select name="mode" aria-label="Their character" defaultValue="either">
              <option value="either">With a character they have or a new one</option>
              <option value="existing">With a character they have</option>
              <option value="new">With a new character</option>
            </select>
          </>
        )}
        <button type="submit">Invite to this campaign</button>
      </ActionForm>
      {players.length === 0 && <p className="muted">No players yet. Invite someone by email: the email links to this campaign&apos;s Join page.</p>}
      {players.length > 0 && (
        <table className="players">
          <tbody>
            {players.map((p) => (
              <tr key={p.userId} className={p.status === "withdrawn" ? "muted" : undefined}>
                <td><strong>{p.name ?? p.email}</strong>{p.name && <span className="muted"> {p.email}</span>}</td>
                <td>{STATUS[p.status]} {day(p.status === "joined" ? p.joinedAt : p.invitedAt)}{p.status === "joined" && (p.characterName ? <> · plays <strong>{p.characterName}</strong>{!p.approved && <> · <Link href={`/worlds/${w}/campaigns/${c}/characters`} className="text-warning">waiting for your approval</Link></>}</> : " · making their character")}</td>
                <td>
                  {p.status === "waiting" && (
                    <>
                      <input className="link" readOnly value={p.link} aria-label={`Join link for ${p.name ?? p.email}`} />{" "}
                      <ActionForm action={withdrawPlayer.bind(null, w, c)} className="chip-form">
                        <input type="hidden" name="userId" value={p.userId} />
                        <button type="submit" className="chip" title={`Withdraw the invitation to ${p.name ?? p.email}`}>Withdraw</button>
                      </ActionForm>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
