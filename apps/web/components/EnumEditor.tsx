import type { SystemView } from "@wanderlust/contracts";
import { type Card, row } from "../lib/diagram";
import { valueProblem } from "../lib/field-types";

export function EnumEditor({ card, list, base, edit }: {
  card: Card;
  /** The system list it draws, or nothing for an enum not saved yet. */
  list?: SystemView["enums"][number];
  base: string;
  edit: (fn: (c: Card) => void) => void;
}) {
  if (list && !list.editable) return (
    <section className="sg-enum">
      <small>Values</small>
      <ul>{card.rows.map((r) => <li key={r.id}>{r.name}</li>)}</ul>
      {list.id === "attribute"
        ? <p>Locked here. Change attributes on the <a href={base + "/kinds/character"}>character page</a>.</p>
        : <p>Locked. You can&apos;t change this list yet.</p>}
    </section>
  );
  const problem = valueProblem(card);
  function move(i: number, by: number) {
    edit((c) => { [c.rows[i], c.rows[i + by]] = [c.rows[i + by], c.rows[i]]; });
  }
  return (
    <section className="sg-enum">
      {(!list || list.mine) && <label>Name
        <input value={card.name} maxLength={30} onChange={(e) => edit((c) => { c.name = e.target.value; })} />
      </label>}
      <small>Values</small>
      {card.rows.map((r, i) => {
        const users = list?.values.find((v) => v.value === r.name)?.users ?? [];
        const name = r.name || "new value";
        return (
          <div key={r.id} className="sg-value">
            <input aria-label={"Value " + (i + 1)} value={r.name} maxLength={30} readOnly={users.length > 0}
              autoFocus={!r.name} onChange={(e) => edit((c) => { c.rows[i].name = e.target.value.toLowerCase(); })} />
            <button aria-label={"Move " + name + " up"} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button aria-label={"Move " + name + " down"} disabled={i === card.rows.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button aria-label={"Remove " + name} disabled={users.length > 0}
              onClick={() => edit((c) => { c.rows = c.rows.filter((v) => v.id !== r.id); })}>×</button>
            {users.length > 0 && <p>Used by {users.join(" and ")}, so it can&apos;t be renamed or removed.</p>}
          </div>
        );
      })}
      {problem && <p role="alert">{problem}</p>}
      <button disabled={card.rows.some((r) => !r.name.trim())} onClick={() => edit((c) => { c.rows.push(row("Values", "")); })}>＋ Add value</button>
      <p>This is the system&apos;s own list. Save diagram changes it everywhere, including on Lists.</p>
    </section>
  );
}
