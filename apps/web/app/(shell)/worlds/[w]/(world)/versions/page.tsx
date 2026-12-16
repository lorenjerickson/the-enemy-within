import { api, must } from "../../../../../../lib/api";
import { ActionForm } from "../../../../../../components/ActionForm";
import { publish } from "../../../../../drafts-actions";
import { PublishButton } from "../../../../../../components/PublishButton";

/** A world's versions: Publish, and what's been published. */
export default async function Versions({ params }: { params: Promise<{ w: string }> }) {
  const { w } = await params;
  const versions = await must(await (await api()).world(w).versions());
  const day = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
  return (
    <section>
      <ActionForm action={publish.bind(null, w)} className="inline">
        <input name="note" placeholder="A note for this version (optional)" aria-label="A note for this version (optional)" maxLength={500} />
        <PublishButton />
      </ActionForm>
      {versions.length === 0 ? <p className="muted">Nothing published yet.</p> : (
        <table>
          <tbody>
            {versions.map((v) => <tr key={v.id}><td>Version {v.number}</td><td>{v.note}</td><td className="muted">{day(v.publishedAt)}</td></tr>)}
          </tbody>
        </table>
      )}
    </section>
  );
}
