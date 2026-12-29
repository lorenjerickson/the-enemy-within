import { alphabetical } from "@wanderlust/contracts";
import Link from "next/link";
import { redirect } from "next/navigation";
import { api, must } from "../../../../lib/api";
import { auth0 } from "../../../../lib/auth0";

/**
 * The Tavern (F3c2b): the player's characters across worlds. F6a1a: each is theirs in its world, in the Tavern unless
 * it's taking part in a run (shown).
 */
export default async function Tavern() {
  if (!(await auth0.getSession())) redirect(`/auth/login?returnTo=${encodeURIComponent("/tavern")}`);
  const client = await api();
  const [{ campaigns }, tavern] = await Promise.all([must(await client.myCampaigns()), must(await client.myTavern())]);
  const inRun = new Map(tavern.characters.map((t) => [t.id, t.run]));
  const joined = campaigns.filter((m) => m.status === "joined");
  const rows = await Promise.all(joined.map(async (m) => {
    const here = client.world(m.worldId).campaign(m.campaignId).myCharacter;
    const [mine, options] = await Promise.all([here.get().then(must), here.options().then(must)]);
    const picture = mine.character?.sheet.image ? options.images.find((i) => i.id === mine.character!.sheet.image)?.url ?? null : null;
    return { m, mine, picture };
  }));
  const made = alphabetical(rows.filter((r) => r.mine.character), (r) => r.mine.character!.fields.name);
  const toMake = rows.filter((r) => !r.mine.character);
  return (
    <main>
      <p><Link href="/">← Home</Link></p>
      <h1>Tavern</h1>
      <p className="muted">Your characters, resting between adventures.</p>
      {made.length > 0 ? (
        <ul className="cards">
          {made.map(({ m, mine, picture }) => {
            const c = mine.character!;
            return (
              <li key={m.campaignId}>
                <Link href={`/tavern/${m.campaignId}`} className="card">
                  {picture ? <img src={picture} alt="" className="picture" /> : <span className="picture placeholder">{c.creatureName}</span>}
                  <span className="card-body">
                    <strong>{c.fields.name}</strong>
                    <span className="muted">{c.rank ? `${c.rank.name}, ${c.creatureName}` : c.creatureName}</span>
                    <span>{m.campaignName} <span className="muted">in {m.worldName}</span></span>
                    {mine.health && <span className="muted">Health {mine.health.total}</span>}
                    <span className="muted">{inRun.get(c.id) ? `In ${inRun.get(c.id)!.name}` : "In the Tavern"}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p>You have no characters yet. When a GM invites you to a campaign, you make your character when you join it.</p>}
      {toMake.length > 0 && (
        <section>
          <h2>Still to make</h2>
          <ul className="worlds">
            {toMake.map(({ m }) => (
              <li key={m.campaignId}><Link href={`/join/${m.campaignId}`}><strong>{m.campaignName}</strong></Link> <span className="muted">in {m.worldName}: make your character</span></li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
