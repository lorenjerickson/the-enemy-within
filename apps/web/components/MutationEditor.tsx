import { fieldLabel } from "../lib/field-labels";
import { heldWays, isEntityField, lineage, writeTarget } from "@wanderlust/contracts/diagram";
import type { Diagram } from "@wanderlust/contracts";
import type { Card } from "../lib/diagram";

const HELD = { becomes: "becomes the connected value", nothing: "becomes nothing", gain: "gains the connected one", lose: "loses the connected one" };

export function MutationEditor({ card, doc, edit }: {
  card: Card; doc: Diagram; edit: (fn: (c: Card) => void) => void;
}) {
  const owner = writeTarget(doc, card);
  const fields = owner && lineage(doc.cards, owner).flatMap((of) => of.rows.filter((r) => isEntityField(r) && (["Boolean", "Number"].includes(r.type) || heldWays(r).length > 0)).map((r) => ({ ...r, of })));
  const m = card.mutation;
  const wired = doc.wires.some((w) => w.target === card.id && w.targetHandle === card.rows.find((r) => r.name === "value")?.id);
  return (
    <section className="sg-library">
      <p>Connect a trigger to when and an entity to target. Connect the new value or the amount to value, or give a fixed one here. Connect a condition to “if” to change it only when it’s yes.</p>
      {!doc.wires.some((w) => w.target === card.id && w.targetHandle === card.rows[1].id) && <p>Trigger unconnected</p>}
      {owner && <label>Writable field on {owner.name}
        <select value={m?.field ?? ""} onChange={(e) => {
          const f = fields?.find((r) => r.id === e.target.value);
          edit((c) => {
            if (!f) delete c.mutation;
            else if (heldWays(f).length) c.mutation = { owner: f.of.id, field: f.id, type: f.type, held: true, way: heldWays(f)[0]! };
            else c.mutation = f.type === "Boolean"
              ? { owner: f.of.id, field: f.id, type: "Boolean", way: "becomes", value: true }
              : { owner: f.of.id, field: f.id, type: "Number", way: "becomes", value: 0 };
          });
        }}>
          <option value="">Choose a field</option>
          {fields?.map((f) => <option key={f.id} value={f.id}>{fieldLabel(f.of, f)} · {f.type}</option>)}
        </select>
      </label>}
      {m && "held" in m && <>
        <select aria-label="How it changes" value={m.way} onChange={(e) => edit((c) => { c.mutation = { ...m, way: e.target.value as typeof m.way }; })}>
          {(fields?.find((f) => f.id === m.field) ? heldWays(fields.find((f) => f.id === m.field)!) : [m.way]).map((w) => <option key={w} value={w}>{HELD[w]}</option>)}
        </select>
        {m.type.startsWith("Map of ") && <p>Connect the key it goes under to “for”.</p>}
      </>}
      {m && !("held" in m) && m.type === "Boolean" && !wired && <label>Becomes
        <select value={String(m.value)} onChange={(e) => edit((c) => { c.mutation = { ...m, value: e.target.value === "true" }; })}>
          <option>true</option><option>false</option>
        </select>
      </label>}
      {m && !("held" in m) && m.type === "Number" && <>
        <select aria-label="Operation" value={m.way} onChange={(e) => edit((c) => {
          c.mutation = { ...m, way: e.target.value as typeof m.way, value: Math.abs(m.value) };
        })}>
          <option>becomes</option><option>gain</option><option>lose</option>
        </select>
        {!wired && <input type="number" key={m.field + m.way} aria-label="Number value" step="any" defaultValue={m.value}
          min={m.way === "becomes" ? undefined : 0} onChange={(e) => {
            const value = e.target.valueAsNumber;
            if (Number.isFinite(value) && e.target.validity.valid) edit((c) => { c.mutation = { ...m, value }; });
          }} onBlur={(e) => { e.target.value = String(m.value); }} />}
      </>}
    </section>
  );
}
