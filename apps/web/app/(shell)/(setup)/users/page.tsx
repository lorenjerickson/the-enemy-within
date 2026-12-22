import Link from "next/link";
import { api, must } from "../../../../lib/api";
import { ActionForm } from "../../../../components/ActionForm";
import { changeRole } from "../../../actions";

const ROLES = [["player", "Player"], ["gm", "GM"], ["spectator", "Spectator"], ["designer", "System designer"], ["admin", "Admin"]] as const;

/** Users (G2; A4): everyone and their roles; a chip grants or takes a role, as the rules allow (the API decides). */
export default async function Users() {
  const client = await api();
  await must(await client.me());
  const r = await client.users();
  return (
    <main>
      <p><Link href="/">← Home</Link></p>
      <h1>Users</h1>
      {!r.ok ? <p className="error">{r.error.message}</p> : (
        <>
          {r.value.suggestSecondAdmin && <p className="note">You&apos;re the only admin. Name a second so the server is never locked out.</p>}
          <table>
            <tbody>
              {r.value.users.map((u) => (
                <tr key={u.id} className={u.removed ? "muted" : ""}>
                  <td>{u.name ?? u.email}{u.name && <span className="muted"> {u.email}</span>}</td>
                  <td className="chips">
                    {ROLES.map(([role, label]) => {
                      const held = u.roles.includes(role);
                      return (
                        <ActionForm key={role} action={changeRole} className="chip-form">
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="role" value={role} />
                          <input type="hidden" name="give" value={held ? "0" : "1"} />
                          <button type="submit" className={held ? "chip on" : "chip"} aria-pressed={held} title={held ? `Take ${label}` : `Grant ${label}`}>{label}</button>
                        </ActionForm>
                      );
                    })}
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
