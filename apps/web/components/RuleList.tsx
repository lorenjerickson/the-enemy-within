import { byName } from "@wanderlust/contracts";
import { useState, type ReactNode } from "react";
import type { Card } from "../lib/diagram";
import { findRules, type ListedRule } from "../lib/rule-list";

/** The system's rules, each by its name and the entity event that triggers it, found by either; and a new one. */
export function RuleList({ rules, entities, open, create, more }: {
  rules: ListedRule[]; entities: Card[]; open: (id: string) => void;
  create: (name: string, source: string, event: string, target: string) => void;
  /** What else is listed under the rules, for the same search. */
  more?: (query: string) => ReactNode;
}) {
  const [query, search] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState("");
  const [handler, setHandler] = useState("");
  const found = findRules(rules, query);
  const publishers = entities.map((c) => ({ c, events: byName(c.rows.filter((r) => r.group === "Publishes")) })).filter((p) => p.events.length);
  const source = publishers.find((p) => p.events.some((e) => e.id === trigger))?.c;
  function close() {
    setAdding(false);
    setName("");
    setTrigger("");
    setHandler("");
  }
  return <>
    <section className="sg-library">
      <input aria-label="Search rules" placeholder="Search rules, conditions, filters…" value={query} onChange={(e) => search(e.target.value)} />
      {!adding ? <button onClick={() => setAdding(true)}>＋ New rule</button> : (
        <form className="sg-new-rule" onSubmit={(e) => {
          e.preventDefault();
          if (!source || !name.trim()) return;
          create(name.trim(), source.id, trigger, handler || source.id);
          close();
        }}>
          <label>Name<input autoFocus required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>Triggered by
            <select required value={trigger} onChange={(e) => setTrigger(e.target.value)}>
              <option value="" disabled>Choose an event…</option>
              {publishers.map(({ c, events }) => (
                <optgroup key={c.id} label={c.name}>
                  {events.map((e) => <option key={e.id} value={e.id}>{c.name} · {e.name}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          {source && <label>Handled by
            <select value={handler || source.id} onChange={(e) => setHandler(e.target.value)}>
              {entities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>}
          <button className="sg-primary" type="submit" disabled={!source || !name.trim()}>Create rule</button>
          <button type="button" onClick={close}>Cancel</button>
          {!publishers.length && <p>No entity publishes an event yet. Add one in the Domain model.</p>}
        </form>
      )}
      {found.map((r) => {
        const row = <>{r.name}{r.when.map((w) => <span key={w} className="sg-muted">ϟ {w}</span>)}</>;
        return r.href ? <a key={r.id} href={r.href}>{row}</a>
          : <button key={r.id} onClick={() => open(r.id)}>{row}</button>;
      })}
      {!found.length && <p>{query ? "No matches." : "No rules yet."}</p>}
    </section>
    {more?.(query)}
  </>;
}
