import Link from "next/link";
import { api, must } from "../../../../lib/api";
import { ActionForm } from "../../../../components/ActionForm";
import { invite, revokeInvitation } from "../../../actions";

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" }) : "");

/** Invite a player (G2; A3, M2): the GM makes the invitation on the server; the app emails the link. */
export default async function Invite() {
  const client = await api();
  const me = await must(await client.me());
  const list = await client.invitations();
  const isAdmin = me.roles.includes("admin");
  return (
    <main className="narrow">
      <p><Link href="/">← Home</Link></p>
      <h1>Invite a player</h1>
      {!list.ok ? <p className="error">{list.error.message}</p> : (
        <>
          <ActionForm action={invite}>
            <label>Name <input name="name" required maxLength={80} /></label>
            <label>Email <input name="email" type="email" required maxLength={254} /></label>
            <p className="checks">
              <label><input type="checkbox" name="roles" value="player" defaultChecked /> Player</label>
              {me.roles.includes("gm") || me.roles.includes("admin") ? <label><input type="checkbox" name="roles" value="gm" /> GM</label> : null}
              {me.roles.includes("gm") || me.roles.includes("admin") ? <label><input type="checkbox" name="roles" value="spectator" /> Spectator</label> : null}
            </p>
            <button type="submit">Send invitation</button>
          </ActionForm>
          <h2>Invitations</h2>
          {list.value.length === 0 && <p className="muted">None yet.</p>}
          <table>
            <tbody>
              {list.value.map((i) => (
                <tr key={i.id}>
                  <td>{i.email}</td>
                  <td>{i.roles.join(", ")}</td>
                  <td>{i.acceptedAt ? `Accepted ${day(i.acceptedAt)}` : i.sentAt ? `Sent ${day(i.sentAt)}` : "Not sent"}</td>
                  <td>
                    {isAdmin && !i.acceptedAt && (
                      <ActionForm action={revokeInvitation} className="chip-form">
                        <input type="hidden" name="id" value={i.id} />
                        <button type="submit" className="chip" title={`Revoke the invitation to ${i.email}`}>Revoke</button>
                      </ActionForm>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </main>
  );
}
