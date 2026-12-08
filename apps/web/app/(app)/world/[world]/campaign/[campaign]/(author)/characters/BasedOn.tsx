import type { Creature } from "@/lib/catalog";

/** Which creature a character is an instance of (its template). */
export default function BasedOn({ templates, initial, name = "based_on" }: { templates: Creature[]; initial?: number; name?: string }) {
  return (
    <label className="floating-label block max-w-xs"><span>Based on</span>
      <select name={name} required defaultValue={initial ?? ""} className="select w-full" aria-label="Based on">
        {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
    </label>
  );
}
