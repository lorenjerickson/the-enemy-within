"use client";
import { useState, useTransition } from "react";
import type { HealthRoll, MakeOptions, MyCharacter } from "@wanderlust/contracts";
import { makeCharacter, rollHealth } from "../app/players-actions";

/**
 * F3c2a: a joined player makes their character. They choose a creature from those the GM marked, press Roll for its
 * health dice (rolled on the server when pressed, kept: no reroll), pick a profession (its first rank, and what that
 * rank starts with), write a description and background, and choose a portrait and tokens from the world's images.
 */
export function MakeCharacter({ w, c, options, mine }: { w: string; c: string; options: MakeOptions; mine: MyCharacter }) {
  const [name, setName] = useState("");
  const [creature, setCreature] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthRoll | null>(mine.health);
  const [profession, setProfession] = useState<string>("");
  const [description, setDescription] = useState("");
  const [background, setBackground] = useState("");
  const [art, setArt] = useState<{ image: string; tokenOverhead: string; tokenSide: string }>({ image: "", tokenOverhead: "", tokenSide: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const chosen = options.creatures.find((x) => x.id === creature) ?? null;
  const prof = options.professions.find((p) => p.id === profession) ?? null;

  const roll = () => start(async () => {
    if (!chosen) return;
    setError(null);
    const r = await rollHealth(w, c, chosen.id);
    if (r.ok) setHealth(r.value.health); else setError(r.message);
  });
  const make = () => start(async () => {
    setError(null);
    const r = await makeCharacter(w, c, {
      name: name.trim(), creature: creature ?? "", profession: profession || null, description, background,
      image: art.image || null, tokenOverhead: art.tokenOverhead || null, tokenSide: art.tokenSide || null,
    });
    if (!r.ok) setError(r.message);
  });

  if (options.creatures.length === 0) {
    return <p>Your GM hasn&apos;t chosen any creatures players can start as yet. Ask them to mark one with &ldquo;Players can start as this&rdquo;.</p>;
  }
  return (
    <form className="make-character" onSubmit={(e) => { e.preventDefault(); make(); }} aria-busy={busy}>
      <label>Name <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} /></label>

      <fieldset>
        <legend>What you are</legend>
        <ul className="cards">
          {options.creatures.map((x) => {
            const why = health && health.dice !== x.health ? `You rolled health for ${health.dice}.` : null;
            return (
              <li key={x.id} className={`card${creature === x.id ? " chosen" : ""}`}>
                <label className="card-body">
                  <span><input type="radio" name="creature" checked={creature === x.id} disabled={!!why} onChange={() => setCreature(x.id)} /> <strong>{x.name}</strong></span>
                  <span className="muted">{x.card}</span>
                  {x.description && <span>{x.description}</span>}
                  {why && <span className="muted">{why}</span>}
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      {options.rollsHealth && <fieldset>
        <legend>Health</legend>
        {health ? (
          <p className="health-roll">
            You rolled {health.dice}:{" "}
            {health.rolls.map((v, i) => <span key={i} className="die" aria-label={`a ${v}`}>{v}</span>)}
            {" "}= <strong>{health.total} health</strong>. It&apos;s kept.
          </p>
        ) : (
          <p>
            <button type="button" onClick={roll} disabled={!chosen || busy}>{chosen ? `Roll ${chosen.health}` : "Roll"}</button>{" "}
            <span className="muted">{chosen ? "You roll once, and keep what you roll." : "Choose what you are first."}</span>
          </p>
        )}
      </fieldset>}

      <label>Profession
        <select value={profession} onChange={(e) => setProfession(e.target.value)}>
          <option value="">None</option>
          {options.professions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      {prof && (
        <p className="muted">
          You start as {prof.firstRank ? <strong>{prof.firstRank.name}</strong> : "its first rank"}
          {prof.firstRank?.startsWith.length ? `, with ${prof.firstRank.startsWith.join(", ")}` : ""}.
          {prof.description && <> {prof.description}</>}
        </p>
      )}

      <label>Description <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} placeholder={chosen?.description || "What they look like"} /></label>
      <label>Background <textarea rows={3} value={background} onChange={(e) => setBackground(e.target.value)} maxLength={4000} placeholder="Where they come from" /></label>

      <fieldset>
        <legend>Artwork</legend>
        {options.images.length === 0 && <p className="muted">The world has no images yet, so your character uses its creature&apos;s.</p>}
        {options.images.length > 0 && (["image", "tokenOverhead", "tokenSide"] as const).map((k) => (
          <label key={k}>{k === "image" ? "Portrait" : k === "tokenOverhead" ? "Overhead token" : "Side-on token"}
            <select value={art[k]} onChange={(e) => setArt({ ...art, [k]: e.target.value })}>
              <option value="">{chosen ? `${chosen.name}'s` : "The creature's"}</option>
              {options.images.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            {art[k] && options.images.find((m) => m.id === art[k])?.url && <img className="thumb" src={options.images.find((m) => m.id === art[k])!.url!} alt="" />}
          </label>
        ))}
      </fieldset>

      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" disabled={busy || !name.trim() || !chosen || (options.rollsHealth && !health)}>Make my character</button>
      {options.rollsHealth && !health && <span className="muted"> Roll your health first.</span>}
    </form>
  );
}
